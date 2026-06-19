// ops.mjs — the four MemGit ops as plain contracts run by runOp().
// Each op is the SOURCE OF TRUTH for its schema + how to build its input + how to validate
// + what to do when the model is unavailable. They are pure: buildInput/validate/fallback
// read only from `ctx` (the engine fills ctx with plain data + the resolved system prompt),
// so this file never reaches into the engine closure.
//
// Model tiers (resolved by the engine from env; see ctx.models):
//   extract  → strong   (the deep reflective call, runs on a lull)
//   route    → mid
//   surface  → cheap    (the fast just-in-time call, may run per message)
//   compose  → cheap    (has a template fallback anyway)

// ----------------------------------------------------------------- schemas
const ITEM = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['create', 'update'] },
    updates_root_id: { type: ['string', 'null'] },
    project_id: { type: ['string', 'null'] },
    parent_root_id: { type: ['string', 'null'] },
    statement: { type: 'string' },
    type: { type: 'string', enum: ['decision', 'fact', 'task', 'constraint', 'question'] },
    source_message_ids: { type: 'array', items: { type: 'string' } },
    witness_user_ids: { type: 'array', items: { type: 'string' } },
    confidence: { type: 'number' },
  },
  required: ['action', 'statement', 'type', 'source_message_ids', 'witness_user_ids', 'confidence'],
};

export const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    items: { type: 'array', items: ITEM },
    referenced_root_ids: { type: 'array', items: { type: 'string' } },
  },
  required: ['items', 'referenced_root_ids'],
};

export const ROUTE_SCHEMA = {
  type: 'object',
  properties: {
    assignments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          user_id: { type: 'string' },
          role: { type: 'string', enum: ['affected', 'informed'] },
          rationale: { type: 'string' },
        },
        required: ['user_id', 'role', 'rationale'],
      },
    },
  },
  required: ['assignments'],
};

export const SURFACE_SCHEMA = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['none', 'silent', 'nudge', 'interject'] },
    reason: { type: 'string' },
  },
  required: ['action', 'reason'],
};

export const COMPOSE_SCHEMA = {
  type: 'object',
  properties: { brief: { type: 'string' } },
  required: ['brief'],
};

// ----------------------------------------------------------------- ops

/**
 * extract — conversation segment → claims (create/update) + references.
 * ctx: { prompt, space, messages, projects, batchIds:Set, batchAuthors:Set, minConf, fallbackMsgId, models }
 */
export const extract = {
  name: 'extract',
  kind: 'extract_route',
  toolName: 'record_extraction',
  schema: EXTRACT_SCHEMA,
  model: undefined, // bound per-op by withModels()
  buildInput(ctx) {
    return {
      system: ctx.prompt,
      input: { space: ctx.space, messages: ctx.messages, projects: ctx.projects },
    };
  },
  validate(out, ctx) {
    if (!out || !Array.isArray(out.items)) return { ok: false, error: 'missing items[]' };
    const items = out.items
      .filter((it) => typeof it.statement === 'string' && it.statement.trim())
      .filter((it) => (it.confidence ?? 0) >= ctx.minConf)
      .slice(0, 3)
      .map((it) => ({
        ...it,
        statement: it.statement.trim().slice(0, 300),
        // drop-never-invent: witnesses must be actual batch authors; sources must be in this batch
        witness_user_ids: (it.witness_user_ids || []).filter((w) => ctx.batchAuthors.has(w)),
        source_message_ids: ((it.source_message_ids || []).filter((id) => ctx.batchIds.has(id)) || [])
          .length
          ? (it.source_message_ids || []).filter((id) => ctx.batchIds.has(id))
          : [ctx.fallbackMsgId],
      }));
    const referenced = Array.isArray(out.referenced_root_ids) ? out.referenced_root_ids : [];
    return { ok: true, value: { items, referenced_root_ids: referenced } };
  },
  fallback() {
    return { items: [], referenced_root_ids: [] }; // model down → extract nothing, keep messages for later
  },
};

/**
 * route — one claim + project members → who is affected/informed and why.
 * ctx: { prompt, node, members:[{user_id,name,responsibility}], witnessIds:Set, models }
 */
export const route = {
  name: 'route',
  kind: 'affected_judgment',
  toolName: 'assign_roles',
  schema: ROUTE_SCHEMA,
  model: undefined,
  buildInput(ctx) {
    return {
      system: ctx.prompt,
      input: {
        node: { statement: ctx.node.statement, type: ctx.node.type },
        project: ctx.project ?? null,
        members: ctx.members.filter((m) => !ctx.witnessIds.has(m.user_id)),
      },
    };
  },
  validate(out, ctx) {
    if (!out || !Array.isArray(out.assignments)) return { ok: false, error: 'missing assignments[]' };
    const valid = new Set(ctx.members.map((m) => m.user_id));
    const assignments = out.assignments
      .filter((a) => valid.has(a.user_id) && !ctx.witnessIds.has(a.user_id)) // ids must exist, never witnesses
      .map((a) => ({ user_id: a.user_id, role: a.role === 'informed' ? 'informed' : 'affected', rationale: String(a.rationale || '').slice(0, 240) }));
    return { ok: true, value: { assignments } };
  },
  fallback(ctx) {
    // assume ignorance, never knowledge: everyone non-witness is affected
    return {
      assignments: ctx.members
        .filter((m) => !ctx.witnessIds.has(m.user_id))
        .map((m) => ({
          user_id: m.user_id,
          role: 'affected',
          rationale: m.responsibility ? `Your area (${m.responsibility}) may depend on this.` : 'Your work may depend on this.',
        })),
    };
  },
};

/**
 * surface — the broker decision: this person has debt on a claim that was just referenced —
 * surface it now? how loud? This is the NEW fast-loop op (today's engine does this rule-based).
 * ctx: { prompt, recipientName, node, trigger, isActiveNow, interventionLevel, models }
 */
export const surface = {
  name: 'surface',
  kind: 'surface_decision',
  toolName: 'decide',
  schema: SURFACE_SCHEMA,
  model: undefined,
  buildInput(ctx) {
    return {
      system: ctx.prompt,
      input: {
        recipient: ctx.recipientName,
        claim: ctx.node.statement,
        type: ctx.node.type,
        trigger: ctx.trigger, // node_created | node_updated | reference_detected
        recipient_active_now: !!ctx.isActiveNow,
        project_intervention_level: ctx.interventionLevel,
      },
    };
  },
  validate(out, ctx) {
    const allowed = ['none', 'silent', 'nudge', 'interject'];
    if (!out || !allowed.includes(out.action)) return { ok: false, error: 'action must be one of ' + allowed.join('/') };
    // never escalate past the project's ceiling
    let action = out.action;
    if (ctx.interventionLevel === 'silent') action = action === 'none' ? 'none' : 'silent';
    else if (ctx.interventionLevel === 'nudge' && action === 'interject') action = 'nudge';
    return { ok: true, value: { action, reason: String(out.reason || '').slice(0, 240) } };
  },
  fallback(ctx) {
    // reference at a moment the recipient is behind → default to a private nudge
    return { action: ctx.interventionLevel === 'silent' ? 'silent' : 'nudge', reason: 'fallback: recipient is behind on a referenced claim' };
  },
};

/**
 * compose — claim + this recipient's specific gap → the brief text.
 * ctx: { prompt, recipientName, node, diffSummary, whyYou, models }
 */
export const compose = {
  name: 'compose',
  kind: 'brief_generation',
  toolName: 'write_brief',
  schema: COMPOSE_SCHEMA,
  model: undefined,
  buildInput(ctx) {
    return {
      system: ctx.prompt,
      input: {
        recipient: ctx.recipientName,
        claim: ctx.node.statement,
        type: ctx.node.type,
        diff: ctx.diffSummary || null,
        why_you: ctx.whyYou || null,
      },
    };
  },
  validate(out) {
    if (!out || typeof out.brief !== 'string' || !out.brief.trim()) return { ok: false, error: 'empty brief' };
    return { ok: true, value: { brief: out.brief.trim() } };
  },
  fallback(ctx) {
    // deterministic template (mirrors the engine's composeBrief)
    const head = ctx.diffSummary ? `Updated: ${ctx.node.statement}` : ctx.node.statement;
    const why = ctx.whyYou ? `\n${ctx.whyYou}` : '';
    return { brief: `${head}${why}` };
  },
};

export const OPS = { extract, route, surface, compose };

/** Bind per-op model tiers from the engine's resolved config: withModels(OPS, { extract:'…', surface:'…' }). */
export function withModels(ops, models = {}) {
  const bound = {};
  for (const [k, op] of Object.entries(ops)) {
    bound[k] = Object.assign(Object.create(Object.getPrototypeOf(op)), op, { model: models[k] });
  }
  return bound;
}
