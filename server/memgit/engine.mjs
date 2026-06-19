// MemGit engine — consensus layer semantics + AI pipeline + background worker.
// Locked semantics (from the MemGit spec):
//  - ONE store of nodes+edges; personal views are queries, never copies.
//  - witnessed-or-confirmed: `aligned` is NEVER inferred. Witnessing or an explicit click only.
//  - supersede flips ALL non-witness edges to `outdated`.
//  - The AI resolves ignorance, scaffolds disagreement, adjudicates nothing.
import { callStructured, llmInfo } from './llm.mjs';
import { runOp } from './runOp.mjs';
import { OPS, withModels } from './ops.mjs';

// Per-op model routing (all optional; undefined → backend default). Lets you point the
// cheap fast-loop ops at a small model and extraction at a strong one, e.g. on SiliconFlow:
//   LLM_MODEL_EXTRACT=Qwen/Qwen2.5-72B-Instruct   LLM_MODEL_FAST=Qwen/Qwen2.5-7B-Instruct
const BOUND = withModels(OPS, {
  extract: process.env.LLM_MODEL_EXTRACT,
  route: process.env.LLM_MODEL_ROUTE,
  surface: process.env.LLM_MODEL_FAST,
  compose: process.env.LLM_MODEL_FAST,
});
import { getPrompt } from './prompts.mjs';

const HOURS_48 = 48 * 3600 * 1000;

// ---------------------------------------------------------------- schemas (forced tool output)
const OP1_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['create', 'update'] },
          updates_root_id: { type: ['string', 'null'] },
          project_id: { type: ['string', 'null'] },
          parent_root_id: { type: ['string', 'null'] },
          statement: { type: 'string' },
          type: { type: 'string', enum: ['decision', 'constraint', 'task', 'fact', 'question'] },
          source_message_ids: { type: 'array', items: { type: 'string' } },
          witness_user_ids: { type: 'array', items: { type: 'string' } },
          confidence: { type: 'number' },
        },
        required: ['action', 'statement', 'type', 'witness_user_ids', 'confidence'],
      },
    },
    referenced_root_ids: { type: 'array', items: { type: 'string' } },
  },
  required: ['items', 'referenced_root_ids'],
};

const OP2_SCHEMA = {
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

const OP3_SCHEMA = {
  type: 'object',
  properties: { brief: { type: 'string' }, diff_summary: { type: ['string', 'null'] } },
  required: ['brief'],
};

const OP4_SCHEMA = { type: 'object', properties: { brief: { type: 'string' } }, required: ['brief'] };
const OPTIONS_SCHEMA = {
  type: 'object',
  properties: { options: { type: 'array', items: { type: 'string' } } },
  required: ['options'],
};
const DEBATE_SCHEMA = { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] };

// ============================================================ engine factory
// ctx: { getDb, save, broadcast, postMessage, newId, getUser, getChannel }
export function createEngine(ctx) {
  const { getDb, save, broadcast, postMessage, newId, getUser, getChannel } = ctx;

  const status = { lastTickAt: null, lastError: null, ticking: false };

  // ---------------------------------------------------------------- db access
  function mg() {
    const db = getDb();
    db.memgit ??= {
      botUserId: null,
      projects: [],
      nodes: [],
      edges: [],
      propagations: [],
      aiRuns: [],
      userActions: [],
      checkpoints: {},
    };
    return db.memgit;
  }
  const botId = () => mg().botUserId;
  const project = (id) => mg().projects.find((p) => p.id === id);
  const userName = (id) => {
    const u = getUser(id);
    return u ? u.displayName || u.realName : 'unknown';
  };

  /** latest version row of a lineage */
  function latestNode(rootId) {
    let best = null;
    for (const n of mg().nodes) {
      if (n.rootId === rootId && (!best || n.version > best.version)) best = n;
    }
    return best;
  }

  /** latest version per root for a project, excluding archived lineages */
  function latestNodes({ projectId, includeArchived = false } = {}) {
    const byRoot = new Map();
    for (const n of mg().nodes) {
      const cur = byRoot.get(n.rootId);
      if (!cur || n.version > cur.version) byRoot.set(n.rootId, n);
    }
    let out = [...byRoot.values()];
    if (projectId !== undefined) out = out.filter((n) => n.projectId === projectId);
    if (!includeArchived) out = out.filter((n) => n.status !== 'archived');
    return out;
  }

  const edgeOf = (rootId, userId) => mg().edges.find((e) => e.nodeRootId === rootId && e.userId === userId);
  const edgesOf = (rootId) => mg().edges.filter((e) => e.nodeRootId === rootId);

  function setEdge(rootId, userId, patch) {
    let e = edgeOf(rootId, userId);
    if (!e) {
      e = { id: newId('E'), nodeRootId: rootId, userId, role: 'informed', state: 'unaware', rationale: null, stateChangedAt: Date.now(), createdAt: Date.now() };
      mg().edges.push(e);
    }
    if (patch.state && patch.state !== e.state) e.stateChangedAt = Date.now();
    Object.assign(e, patch);
    return e;
  }

  function logAction(userId, action, entityType, entityId, payload = null) {
    mg().userActions.push({ id: newId('UA'), userId, action, entityType, entityId, payload, createdAt: Date.now() });
    save();
  }

  function logAiRun(run) {
    mg().aiRuns.push({ id: newId('AR'), createdAt: Date.now(), error: null, ...run });
    if (mg().aiRuns.length > 500) mg().aiRuns.splice(0, mg().aiRuns.length - 500);
    save();
  }

  function notify() {
    save();
    broadcast({ type: 'memgit.updated' });
  }

  // ---------------------------------------------------------------- provenance & templates
  function fmtWhen(ts) {
    const d = new Date(ts);
    const days = (Date.now() - ts) / 86400000;
    const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
    const part = d.getHours() < 12 ? 'morning' : d.getHours() < 18 ? 'afternoon' : 'evening';
    if (days < 7) return `${weekday} ${part}`;
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  }

  function provenanceOf(channelId, witnessIds, ts) {
    const names = (witnessIds || []).map(userName);
    if (!channelId) return `recorded directly by ${names.join(', ') || 'a teammate'}, ${fmtWhen(ts)}`;
    const ch = getChannel(channelId);
    if (!ch) return `a conversation, ${fmtWhen(ts)}`;
    if (ch.kind === 'channel') return `#${ch.name}, ${fmtWhen(ts)}${names.length ? ` (${names.join(', ')})` : ''}`;
    const members = ch.memberIds.map(userName);
    const kind = ch.kind === 'dm' ? 'a DM' : 'a group DM';
    return `${kind} between ${members.join(' and ')}, ${fmtWhen(ts)}`;
  }

  /** deterministic related set: parent, children, same-parent siblings (latest, active) */
  function relatedSet(node) {
    const out = [];
    const seen = new Set([node.rootId]);
    const push = (n, relation) => {
      if (n && !seen.has(n.rootId) && n.status !== 'archived') {
        seen.add(n.rootId);
        out.push({ relation, root_id: n.rootId, statement: n.statement, type: n.type });
      }
    };
    const all = latestNodes({ projectId: node.projectId });
    if (node.parentRootId) push(all.find((n) => n.rootId === node.parentRootId), 'parent');
    for (const n of all) if (n.parentRootId === node.rootId) push(n, 'child');
    for (const n of all) if (node.parentRootId && n.parentRootId === node.parentRootId) push(n, 'sibling');
    return out;
  }

  function templateBrief(node, prevStatement) {
    let brief = node.statement;
    if (prevStatement) brief += ` (Updated — previously: "${prevStatement}")`;
    brief += ` — from ${node.provenance}.`;
    const diff = prevStatement ? `Changed from: ${prevStatement.slice(0, 100)}` : null;
    return { brief, diff_summary: diff };
  }

  function templateDisagreement(node, row, related) {
    const kindLabel = { correction: 'statement correction', goal_disagreement: 'goal', method_disagreement: 'method' }[row.responseKind] || 'dispute';
    const authors = edgesOf(node.rootId).filter((e) => e.role === 'author').map((e) => userName(e.userId));
    const parts = [
      `Contested consensus: "${node.statement}"`,
      `${userName(row.userId)} disputes it (${kindLabel})${row.responseComment ? `: "${row.responseComment}"` : '.'}`,
      related.length
        ? `Shared ground: ${related.map((r) => `"${r.statement}"`).join(' · ')}`
        : 'Shared ground: no related consensus bears on this directly.',
      `Involved: ${[...authors, userName(row.userId)].join(', ')}. Resolution pending — discuss in ${node.sourceChannelId && getChannel(node.sourceChannelId) ? (getChannel(node.sourceChannelId).kind === 'channel' ? '#' + getChannel(node.sourceChannelId).name : 'the source DM') : 'the project channel'}.`,
    ];
    return parts.join('\n');
  }

  function templateDebate(node, related) {
    const bullets = related.map((r) => `• ${r.statement}`).join('\n');
    return `Open question: ${node.statement}\nRelated context from this project:\n${bullets}\nTracked as an open question — affected teammates will be informed. Settling it here will close it.`;
  }

  // ---------------------------------------------------------------- bot delivery
  function ensureBotDm(userId) {
    const db = getDb();
    const pair = [botId(), userId].sort();
    let ch = db.channels.find((c) => c.kind !== 'channel' && [...c.memberIds].sort().join(',') === pair.join(','));
    if (!ch) {
      ch = {
        id: newId('D'), kind: 'dm', name: '', isPrivate: true, topic: '', description: '',
        memberIds: pair, createdBy: botId(), createdAt: Date.now(), isArchived: false, isGeneral: false, bookmarks: [],
      };
      db.channels.push(ch);
      save();
      broadcast({ type: 'channel.created', channel: ch });
    }
    return ch;
  }

  function postBotDm(userId, text, cardPayload) {
    const ch = ensureBotDm(userId);
    return postMessage({ channelId: ch.id, userId: botId(), text, kind: 'bot_card', cardPayload });
  }

  function postSystemCard(channelId, text, cardPayload) {
    return postMessage({ channelId, userId: botId(), text, kind: 'system_card', cardPayload });
  }

  /** fixed reply when a human chats at the bot (Section 8: the bot never chats) */
  function maybeBotReply(channel, msg) {
    if (!botId() || !msg || channel.kind === 'channel' || !channel.memberIds.includes(botId())) return;
    if (msg.userId === botId() || (msg.kind && msg.kind !== 'user')) return;
    const db = getDb();
    const lastBot = [...db.messages].reverse().find((m) => m.channelId === channel.id && m.userId === botId());
    // throttle: don't repeat the fixed line if we just said it
    if (lastBot && (!lastBot.kind || lastBot.kind === 'user') && Date.now() - lastBot.ts < 5 * 60_000) return;
    postMessage({
      channelId: channel.id, userId: botId(), kind: 'user',
      text: "I don't chat — I deliver alignment briefs. Everything waiting on you is in *MemGit → Alignment inbox* in the sidebar.",
    });
  }

  // ---------------------------------------------------------------- propagation
  function findPropagation(rootId, version, userId, trigger) {
    return mg().propagations.find(
      (p) => p.nodeRootId === rootId && p.nodeVersion === version && p.userId === userId && p.trigger === trigger
    );
  }

  function anyRecentPropagation(rootId, userId) {
    return mg().propagations.some(
      (p) => p.nodeRootId === rootId && p.userId === userId && Date.now() - p.sentAt < HOURS_48
    );
  }

  function composeBrief(node, userId) {
    const e = edgeOf(node.rootId, userId);
    return e?.rationale ? `${node.brief}\n\nWhy you: ${e.rationale}` : node.brief;
  }

  /**
   * Fire one propagation per recipient for a node version.
   * trigger: node_created | node_updated | reference_detected | debate_context
   * Delivery per project intervention level; reference_detected is ALWAYS private (spec 7.1).
   */
  function firePropagations(node, userIds, trigger, { privateOnly = false, briefOverride = null } = {}) {
    const proj = project(node.projectId);
    if (!proj) return [];
    const level = proj.interventionLevel || 'nudge';
    if (level === 'silent') return []; // system-level passive only: edge + inbox

    const rows = [];
    for (const userId of userIds) {
      if (userId === botId()) continue;
      if (findPropagation(node.rootId, node.version, userId, trigger)) continue;
      const row = {
        id: newId('P'),
        nodeRootId: node.rootId, nodeVersion: node.version, userId, trigger, level,
        brief: briefOverride ?? composeBrief(node, userId),
        diffSummary: node.diffSummary ?? null,
        sentAt: Date.now(), respondedAt: null, response: null,
        responseKind: null, responseComment: null, disputeWithdrawnAt: null,
        disagreementBrief: null, resolutionOptions: null,
      };
      mg().propagations.push(row);
      rows.push(row);
    }

    const publicEligible = level === 'interject' && !privateOnly && proj.primaryChannelId && getChannel(proj.primaryChannelId);
    if (trigger === 'debate_context' && level === 'interject' && getChannel(node.sourceChannelId)) {
      // one card into the space where the debate happened
      if (rows.length) {
        postSystemCardlessDebate(node, rows);
      }
    } else {
      for (const row of rows) {
        postBotDm(row.userId, row.brief, { card: trigger === 'debate_context' ? 'debate_context' : 'propagation', propagationId: row.id });
      }
      if (publicEligible && rows.length && trigger !== 'reference_detected' && trigger !== 'debate_context') {
        const mentions = rows.map((r) => `<@${r.userId}>`).join(' ');
        postMessage({
          channelId: proj.primaryChannelId, userId: botId(), kind: 'bot_card',
          text: `${mentions} — alignment brief: ${node.brief}`,
          cardPayload: { card: 'propagation_public', nodeRootId: node.rootId, version: node.version, behindUserIds: rows.map((r) => r.userId) },
        });
      }
    }
    return rows;
  }

  function postSystemCardlessDebate(node, rows) {
    postMessage({
      channelId: node.sourceChannelId, userId: botId(), kind: 'bot_card',
      text: rows[0].brief,
      cardPayload: { card: 'debate_context_public', nodeRootId: node.rootId, version: node.version },
    });
  }

  // ---------------------------------------------------------------- LLM ops (with fallbacks)
  async function op2AffectedJudgment(node, members) {
    // `members` is already the non-witness set; runOp handles structured-out + validate
    // (ids must exist) + the assume-ignorance fallback + logging, uniformly.
    const { value } = await runOp(
      BOUND.route,
      {
        traceId: `route:${node.rootId}:v${node.version}`,
        prompt: getPrompt('affected_judgment'),
        node: { statement: node.statement, type: node.type },
        project: { name: project(node.projectId)?.name, description: project(node.projectId)?.description },
        members: members.map((m) => ({ user_id: m.userId, name: userName(m.userId), responsibility: m.responsibility || '' })),
        witnessIds: new Set(),
      },
      {
        callStructured,
        log: (r) => logAiRun({ kind: 'affected_judgment', nodeRootId: node.rootId, model: r.model, input: r.input, output: r.output, latencyMs: r.latencyMs, error: r.error }),
      }
    );
    // fill defaults so every member gets a role (preserves prior behavior)
    const byId = new Map((value.assignments || []).map((a) => [a.user_id, a]));
    return members.map((m) => byId.get(m.userId) ?? { user_id: m.userId, role: 'affected', rationale: m.responsibility ? `Your area (${m.responsibility}) may depend on this.` : 'Your work may depend on this.' });
  }

  async function op3Brief(node, prevStatement) {
    const input = {
      statement: node.statement,
      previous_statement: prevStatement ?? null,
      provenance: node.provenance,
      project_name: project(node.projectId)?.name ?? null,
      related_nodes: relatedSet(node).map((r) => ({ relation: r.relation, statement: r.statement })),
    };
    try {
      const { object, latencyMs, model } = await callStructured({
        kind: 'brief_generation', system: getPrompt('brief_generation'), input, toolName: 'write_brief', schema: OP3_SCHEMA,
      });
      logAiRun({ kind: 'brief_generation', nodeRootId: node.rootId, model, input, output: object, latencyMs });
      return { brief: object.brief, diff_summary: object.diff_summary ?? null };
    } catch (e) {
      if (String(e.message) !== 'llm_unavailable') {
        logAiRun({ kind: 'brief_generation', nodeRootId: node.rootId, model: llmInfo().model, input, output: null, latencyMs: 0, error: String(e.message) });
      }
      return templateBrief(node, prevStatement);
    }
  }

  // ---------------------------------------------------------------- node lifecycle
  /**
   * Create a node + edges + system card + propagations.
   * witnesses: userIds visibly active in the source conversation (or the manual creator).
   */
  async function createNode({ projectId, statement, type, parentRootId, sourceChannelId, sourceMessageIds, witnessUserIds, createdByAi, aiConfidence, sourceTs }) {
    const id = newId('N');
    const node = {
      id, rootId: id, projectId: projectId ?? null,
      statement: statement.slice(0, 300), type,
      version: 1, supersedesId: null,
      parentRootId: parentRootId ?? null,
      status: 'active',
      sourceChannelId: sourceChannelId ?? null,
      sourceMessageIds: sourceMessageIds ?? [],
      witnessUserIds: witnessUserIds ?? [],
      createdByAi: !!createdByAi, aiConfidence: aiConfidence ?? null,
      brief: '', diffSummary: null,
      provenance: provenanceOf(sourceChannelId, witnessUserIds, sourceTs ?? Date.now()),
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    // validate parent: must exist and live in the same project
    if (node.parentRootId) {
      const parent = latestNode(node.parentRootId);
      if (!parent || parent.projectId !== node.projectId || parent.status === 'archived') node.parentRootId = null;
    }
    mg().nodes.push(node);

    if (sourceChannelId) {
      postSystemCard(sourceChannelId, `📌 Consensus recorded: ${node.statement}`, { card: 'node_extracted', nodeRootId: node.rootId, version: 1 });
    }

    if (node.projectId) await wireProjectEdges(node);
    notify();
    return node;
  }

  /** edges + Op2 + Op3 + create-time propagation, for a node that has a project */
  async function wireProjectEdges(node) {
    const proj = project(node.projectId);
    if (!proj) return;
    const memberIds = proj.members.map((m) => m.userId);
    const witnesses = node.witnessUserIds.filter((w) => memberIds.includes(w));
    for (const w of witnesses) setEdge(node.rootId, w, { role: 'author', state: 'aligned' });

    const others = proj.members.filter((m) => !witnesses.includes(m.userId) && m.userId !== botId());
    if (others.length) {
      const assignments = await op2AffectedJudgment(node, others);
      for (const a of assignments) setEdge(node.rootId, a.user_id, { role: a.role === 'informed' ? 'informed' : 'affected', state: 'unaware', rationale: a.rationale || null });
    }
    const gen = await op3Brief(node, null);
    node.brief = gen.brief;
    node.diffSummary = null;

    const recipients = edgesOf(node.rootId).filter((e) => e.role === 'affected' && e.state !== 'aligned').map((e) => e.userId);
    firePropagations(node, recipients, 'node_created');
  }

  /**
   * Supersede: new version, witnesses aligned, ALL other edges -> outdated, re-propagate with diff.
   */
  async function updateNode(prevLatest, { statement, type, sourceChannelId, sourceMessageIds, witnessUserIds, createdByAi, aiConfidence, sourceTs }) {
    const next = {
      ...prevLatest,
      id: newId('N'),
      statement: statement.slice(0, 300),
      type: type ?? prevLatest.type,
      version: prevLatest.version + 1,
      supersedesId: prevLatest.id,
      status: 'active',
      sourceChannelId: sourceChannelId ?? null,
      sourceMessageIds: sourceMessageIds ?? [],
      witnessUserIds: witnessUserIds ?? [],
      createdByAi: !!createdByAi, aiConfidence: aiConfidence ?? null,
      brief: '', diffSummary: null,
      provenance: provenanceOf(sourceChannelId, witnessUserIds, sourceTs ?? Date.now()),
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    prevLatest.status = 'superseded';
    mg().nodes.push(next);

    if (sourceChannelId) {
      postSystemCard(sourceChannelId, `📌 Consensus updated (v${next.version}): ${next.statement}`, { card: 'node_extracted', nodeRootId: next.rootId, version: next.version });
    }

    if (next.projectId) {
      const proj = project(next.projectId);
      const memberIds = proj ? proj.members.map((m) => m.userId) : [];
      const witnesses = next.witnessUserIds.filter((w) => memberIds.includes(w));
      for (const w of witnesses) setEdge(next.rootId, w, { role: 'author', state: 'aligned' });
      for (const e of edgesOf(next.rootId)) {
        if (!witnesses.includes(e.userId)) setEdge(next.rootId, e.userId, { state: 'outdated' });
      }
      const gen = await op3Brief(next, prevLatest.statement);
      next.brief = gen.brief;
      next.diffSummary = gen.diff_summary;

      const recipients = edgesOf(next.rootId).filter((e) => e.role === 'affected' && e.state !== 'aligned').map((e) => e.userId);
      firePropagations(next, recipients, 'node_updated');
    }
    notify();
    return next;
  }

  // ---------------------------------------------------------------- Op1: the participation judgment
  function eligibleChannels() {
    const db = getDb();
    return db.channels.filter((c) => {
      if (c.isArchived) return false;
      if (c.kind !== 'channel' && c.memberIds.includes(botId())) return false; // bot DMs
      return true;
    });
  }

  function unprocessedOf(channel) {
    const db = getDb();
    const after = mg().checkpoints[channel.id] ?? 0;
    return db.messages
      .filter((m) => m.channelId === channel.id && m.ts > after && (m.kind === 'user' || !m.kind) && !m.subtype)
      .filter((m) => !getUser(m.userId)?.isBot)
      .sort((a, b) => a.ts - b.ts);
  }

  async function processChannel(channel, { force = false } = {}) {
    const unprocessed = unprocessedOf(channel);
    if (!unprocessed.length) return false;
    const lullS = Number(process.env.BATCH_LULL_S || 90);
    const maxMsgs = Number(process.env.BATCH_MAX_MSGS || 8);
    const newest = unprocessed[unprocessed.length - 1];
    const lull = Date.now() - newest.ts > lullS * 1000;
    if (!force && !lull && unprocessed.length < maxMsgs) return false;

    const db = getDb();
    const after = mg().checkpoints[channel.id] ?? 0;
    const context = db.messages
      .filter((m) => m.channelId === channel.id && m.ts <= after && (m.kind === 'user' || !m.kind) && !m.subtype)
      .sort((a, b) => a.ts - b.ts)
      .slice(-30);

    const input = {
      space: {
        id: channel.id,
        type: channel.kind,
        name: channel.kind === 'channel' ? `#${channel.name}` : channel.memberIds.map(userName).join(' / '),
        member_names: channel.memberIds.filter((id) => id !== botId()).map(userName),
      },
      messages: [...context, ...unprocessed].map((m) => ({
        id: m.id,
        author_id: m.userId,
        author: userName(m.userId),
        at: new Date(m.ts).toISOString(),
        content: (m.threadRootId ? '[in thread] ' : '') + m.text,
        unprocessed: m.ts > after,
      })),
      projects: mg().projects.map((p) => ({
        id: p.id, name: p.name, description: p.description,
        members: p.members.map((m) => ({ user_id: m.userId, name: userName(m.userId), responsibility: m.responsibility || '' })),
        active_nodes: latestNodes({ projectId: p.id }).map((n) => ({ root_id: n.rootId, statement: n.statement, type: n.type, version: n.version })),
      })),
    };

    let output;
    try {
      const res = await callStructured({ kind: 'extract_route', system: getPrompt('extract_route'), input, toolName: 'record_extraction', schema: OP1_SCHEMA });
      output = res.object;
      logAiRun({ kind: 'extract_route', channelId: channel.id, model: res.model, input, output, latencyMs: res.latencyMs });
    } catch (e) {
      if (String(e.message) === 'llm_unavailable') return false; // keep messages for when a backend appears
      logAiRun({ kind: 'extract_route', channelId: channel.id, model: llmInfo().model, input, output: null, latencyMs: 0, error: String(e.message) });
      mg().checkpoints[channel.id] = newest.ts; // logged failure -> skip, don't retry forever
      save();
      return true;
    }

    // -------- code-side guards
    const batchIds = new Set(unprocessed.map((m) => m.id));
    const batchAuthors = new Set(unprocessed.map((m) => m.userId));
    const minConf = Number(process.env.EXTRACTION_MIN_CONFIDENCE || 0.5);
    const items = (output.items || [])
      .filter((it) => typeof it.statement === 'string' && it.statement.trim())
      .filter((it) => (it.confidence ?? 0) >= minConf)
      .slice(0, 3);

    const questionNodes = [];
    for (const it of items) {
      const witnesses = (it.witness_user_ids || []).filter((w) => batchAuthors.has(w)); // drop, never add
      const srcIds = (it.source_message_ids || []).filter((id) => batchIds.has(id));
      const common = {
        statement: it.statement.trim(),
        type: it.type,
        sourceChannelId: channel.id,
        sourceMessageIds: srcIds.length ? srcIds : [newest.id],
        witnessUserIds: witnesses,
        createdByAi: true,
        aiConfidence: it.confidence ?? null,
        sourceTs: newest.ts,
      };
      if (it.action === 'update' && it.updates_root_id) {
        const prev = latestNode(it.updates_root_id);
        if (prev && prev.status !== 'archived') {
          await updateNode(prev, common);
          continue;
        }
      }
      const projectId = it.project_id && project(it.project_id) ? it.project_id : null;
      const node = await createNode({ ...common, projectId, parentRootId: it.parent_root_id ?? null });
      if (node.type === 'question' && node.projectId) questionNodes.push(node);
    }

    // -------- reference-triggered surfacing (7.1): private, cooled-down, never to the speaker's face
    const participants = new Set(batchAuthors);
    if (channel.kind !== 'channel') for (const id of channel.memberIds) participants.add(id);
    participants.delete(botId());
    const referenced = [...new Set(output.referenced_root_ids || [])];
    for (const rootId of referenced) {
      const node = latestNode(rootId);
      if (!node || node.status === 'archived' || !node.projectId || !node.brief) continue;
      const behind = [...participants].filter((uid) => {
        const e = edgeOf(rootId, uid);
        return e && (e.state === 'unaware' || e.state === 'outdated') && !anyRecentPropagation(rootId, uid);
      });
      if (behind.length) firePropagations(node, behind, 'reference_detected', { privateOnly: true });
    }

    // -------- live disagreement participation (7.6)
    for (const qNode of questionNodes) {
      await deliverDebateContext(qNode, referenced);
    }

    mg().checkpoints[channel.id] = newest.ts;
    notify();
    return true;
  }

  async function deliverDebateContext(qNode, referencedRootIds) {
    const related = relatedSet(qNode);
    for (const rid of referencedRootIds || []) {
      if (rid !== qNode.rootId && !related.some((r) => r.root_id === rid)) {
        const n = latestNode(rid);
        if (n && n.status !== 'archived' && n.projectId === qNode.projectId) {
          related.push({ relation: 'referenced', root_id: n.rootId, statement: n.statement, type: n.type });
        }
      }
    }
    if (!related.length) return; // empty-handed rule: the teammate stays silent

    let note;
    const input = { question_statement: qNode.statement, related_nodes: related.map((r) => ({ statement: r.statement, type: r.type })) };
    try {
      const { object, latencyMs, model } = await callStructured({ kind: 'debate_context', system: getPrompt('debate_context'), input, toolName: 'write_note', schema: DEBATE_SCHEMA });
      note = `${object.note}\nTracked as an open question — affected teammates will be informed. Settling it here will close it.`;
      logAiRun({ kind: 'debate_context', nodeRootId: qNode.rootId, model, input, output: object, latencyMs });
    } catch (e) {
      if (String(e.message) !== 'llm_unavailable') {
        logAiRun({ kind: 'debate_context', nodeRootId: qNode.rootId, model: llmInfo().model, input, output: null, latencyMs: 0, error: String(e.message) });
      }
      note = templateDebate(qNode, related);
    }
    const debaters = qNode.witnessUserIds.filter((w) => edgeOf(qNode.rootId, w));
    firePropagations(qNode, debaters, 'debate_context', { briefOverride: note });
    notify();
  }

  // ---------------------------------------------------------------- worker
  async function tick({ force = false, channelId = null } = {}) {
    if (status.ticking) return { skipped: true };
    status.ticking = true;
    status.lastTickAt = Date.now();
    let processed = 0;
    try {
      const channels = eligibleChannels().filter((c) => !channelId || c.id === channelId);
      const budgetEnd = Date.now() + 50_000;
      for (const ch of channels) {
        if (Date.now() > budgetEnd) break;
        try {
          if (await processChannel(ch, { force })) processed++;
        } catch (e) {
          status.lastError = `${ch.id}: ${e.message}`;
          console.error('[memgit] processChannel failed', ch.id, e);
        }
      }
      if (processed) status.lastError = null;
    } finally {
      status.ticking = false;
    }
    return { processed };
  }

  function startWorker() {
    const tickS = Number(process.env.MEMGIT_TICK_S || 15);
    setInterval(() => {
      tick().catch((e) => {
        status.lastError = String(e.message);
        console.error('[memgit] tick failed', e);
      });
    }, tickS * 1000);
    console.log(`[memgit] worker started (every ${tickS}s, lull ${process.env.BATCH_LULL_S || 90}s, backend: ${llmInfo().backend})`);
  }

  // ---------------------------------------------------------------- human actions
  function respondToPropagation(propagationId, userId, { response, responseKind, comment }) {
    const row = mg().propagations.find((p) => p.id === propagationId);
    if (!row) throw httpErr(404, 'unknown propagation');
    if (row.userId !== userId) throw httpErr(403, 'not yours');
    if (row.respondedAt) throw httpErr(400, 'already responded');
    const node = latestNode(row.nodeRootId);
    if (!node) throw httpErr(404, 'unknown node');

    if (response === 'confirmed') {
      row.respondedAt = Date.now();
      row.response = 'confirmed';
      setEdge(row.nodeRootId, userId, { state: 'aligned' });
      logAction(userId, 'propagation_confirm', 'propagation', row.id, { nodeRootId: row.nodeRootId });
      notify();
      return { row };
    }
    // dispute — validate before mutating anything
    if (row.trigger === 'debate_context') throw httpErr(400, 'the node IS the dispute — settle it in chat');
    if (!['correction', 'goal_disagreement', 'method_disagreement'].includes(responseKind)) throw httpErr(400, 'dispute kind required');
    row.respondedAt = Date.now();
    row.response = 'disputed';
    row.responseKind = responseKind;
    row.responseComment = comment || null;
    node.status = 'contested';
    logAction(userId, 'propagation_dispute', 'propagation', row.id, { nodeRootId: row.nodeRootId, responseKind });
    notify();
    void deliverDisagreementBrief(node, row); // async; cards render live state when it lands
    return { row };
  }

  async function deliverDisagreementBrief(node, row) {
    const related = relatedSet(node);
    const versions = mg().nodes.filter((n) => n.rootId === node.rootId).sort((a, b) => a.version - b.version);
    const input = {
      contested_statement: node.statement,
      version_history: versions.map((v) => ({ version: v.version, statement: v.statement })),
      dispute: { disputer: userName(row.userId), kind: row.responseKind, comment: row.responseComment },
      related_nodes: related.map((r) => ({ statement: r.statement, type: r.type })),
      authors: edgesOf(node.rootId).filter((e) => e.role === 'author').map((e) => userName(e.userId)),
      discuss_in: node.provenance,
    };
    try {
      const { object, latencyMs, model } = await callStructured({ kind: 'disagreement_brief', system: getPrompt('disagreement_brief'), input, toolName: 'write_brief', schema: OP4_SCHEMA });
      row.disagreementBrief = object.brief;
      logAiRun({ kind: 'disagreement_brief', nodeRootId: node.rootId, model, input, output: object, latencyMs });
    } catch (e) {
      if (String(e.message) !== 'llm_unavailable') {
        logAiRun({ kind: 'disagreement_brief', nodeRootId: node.rootId, model: llmInfo().model, input, output: null, latencyMs: 0, error: String(e.message) });
      }
      row.disagreementBrief = templateDisagreement(node, row, related);
    }
    // symmetric delivery: identical card to authors AND disputer
    const authorIds = edgesOf(node.rootId).filter((e) => e.role === 'author').map((e) => e.userId);
    const recipients = [...new Set([...authorIds, row.userId])].filter((id) => id !== botId());
    for (const uid of recipients) {
      postBotDm(uid, row.disagreementBrief, { card: 'disagreement_brief', disputePropagationId: row.id });
    }
    notify();
  }

  async function requestOptions(propagationId, userId) {
    const row = mg().propagations.find((p) => p.id === propagationId);
    if (!row || row.response !== 'disputed') throw httpErr(404, 'no open dispute here');
    if (row.disputeWithdrawnAt) throw httpErr(400, 'dispute withdrawn');
    const node = latestNode(row.nodeRootId);
    const authorIds = edgesOf(node.rootId).filter((e) => e.role === 'author').map((e) => e.userId);
    if (userId !== row.userId && !authorIds.includes(userId)) throw httpErr(403, 'participants only');
    logAction(userId, 'options_requested', 'propagation', row.id, null);

    const input = {
      contested_statement: node.statement,
      dispute: { disputer: userName(row.userId), kind: row.responseKind, comment: row.responseComment },
      related_nodes: relatedSet(node).map((r) => ({ statement: r.statement, type: r.type })),
    };
    let object, latencyMs, model;
    try {
      ({ object, latencyMs, model } = await callStructured({
        kind: 'resolution_options', system: getPrompt('resolution_options'), input, toolName: 'draft_options', schema: OPTIONS_SCHEMA,
      }));
    } catch (e) {
      // option drafting is the one delivery with no deterministic fallback — choosing
      // paths needs the model; surface that honestly instead of inventing options
      if (String(e.message) === 'llm_unavailable') throw httpErr(503, 'llm_offline');
      logAiRun({ kind: 'resolution_options', nodeRootId: node.rootId, model: llmInfo().model, input, output: null, latencyMs: 0, error: String(e.message) });
      throw httpErr(503, 'llm_failed');
    }
    logAiRun({ kind: 'resolution_options', nodeRootId: node.rootId, model, input, output: object, latencyMs });
    row.resolutionOptions = (object.options || []).slice(0, 3);
    const recipients = [...new Set([...authorIds, row.userId])].filter((id) => id !== botId());
    for (const uid of recipients) {
      postBotDm(uid, `Resolution options (drafts, unranked):\n${row.resolutionOptions.map((o, i) => `${i + 1}. ${o}`).join('\n')}`, { card: 'resolution_options', disputePropagationId: row.id });
    }
    notify();
    return row.resolutionOptions;
  }

  function withdrawDispute(propagationId, userId) {
    const row = mg().propagations.find((p) => p.id === propagationId);
    if (!row || row.response !== 'disputed') throw httpErr(404, 'no dispute');
    if (row.userId !== userId) throw httpErr(403, 'only the disputer can withdraw');
    if (row.disputeWithdrawnAt) return row;
    row.disputeWithdrawnAt = Date.now();
    // they have read the canonical statement and now accept it — confirmed, not inferred
    setEdge(row.nodeRootId, userId, { state: 'aligned' });
    const node = latestNode(row.nodeRootId);
    const open = mg().propagations.some((p) => p.nodeRootId === row.nodeRootId && p.response === 'disputed' && !p.disputeWithdrawnAt);
    if (node && node.status === 'contested' && !open) node.status = 'active';
    logAction(userId, 'dispute_withdraw', 'propagation', row.id, null);
    notify();
    return row;
  }

  function selfConfirm(rootId, userId) {
    const e = edgeOf(rootId, userId);
    if (!e) throw httpErr(404, 'no edge');
    setEdge(rootId, userId, { state: 'aligned' });
    const latest = latestNode(rootId);
    for (const p of mg().propagations) {
      if (p.nodeRootId === rootId && p.userId === userId && !p.respondedAt && p.nodeVersion === latest.version) {
        p.respondedAt = Date.now();
        p.response = 'confirmed';
      }
    }
    logAction(userId, 'edge_self_confirm', 'node', rootId, null);
    notify();
    return e;
  }

  async function recordConsensus({ userId, projectId, statement, type, parentRootId }) {
    if (!project(projectId)) throw httpErr(404, 'unknown project');
    if (!statement?.trim()) throw httpErr(400, 'statement required');
    const node = await createNode({
      projectId, statement: statement.trim(), type: type || 'fact', parentRootId: parentRootId || null,
      sourceChannelId: null, sourceMessageIds: [], witnessUserIds: [userId], createdByAi: false, aiConfidence: null,
    });
    logAction(userId, 'node_create_manual', 'node', node.rootId, null);
    return node;
  }

  async function editNode(rootId, userId, statement) {
    const prev = latestNode(rootId);
    if (!prev || prev.status === 'archived') throw httpErr(404, 'unknown node');
    if (!statement?.trim()) throw httpErr(400, 'statement required');
    const next = await updateNode(prev, {
      statement: statement.trim(), type: prev.type, sourceChannelId: null, sourceMessageIds: [],
      witnessUserIds: [userId], createdByAi: false, aiConfidence: null,
    });
    // a human edit also resolves contested status (the edit path)
    if (next.status === 'contested') next.status = 'active';
    logAction(userId, 'node_edit', 'node', rootId, { version: next.version });
    notify();
    return next;
  }

  function archiveNode(rootId, userId) {
    const n = latestNode(rootId);
    if (!n) throw httpErr(404, 'unknown node');
    n.status = 'archived';
    logAction(userId, 'node_delete', 'node', rootId, null);
    notify();
    return n;
  }

  function reparentNode(rootId, userId, parentRootId) {
    const n = latestNode(rootId);
    if (!n) throw httpErr(404, 'unknown node');
    if (parentRootId) {
      const parent = latestNode(parentRootId);
      if (!parent || parent.projectId !== n.projectId) throw httpErr(400, 'invalid parent');
      // cycle guard
      let cur = parent;
      while (cur) {
        if (cur.rootId === rootId) throw httpErr(400, 'cycle');
        cur = cur.parentRootId ? latestNode(cur.parentRootId) : null;
      }
    }
    n.parentRootId = parentRootId || null;
    logAction(userId, 'node_reparent', 'node', rootId, { parentRootId });
    notify();
    return n;
  }

  async function assignProject(rootId, userId, projectId) {
    const n = latestNode(rootId);
    if (!n) throw httpErr(404, 'unknown node');
    if (n.projectId) throw httpErr(400, 'already assigned');
    if (!project(projectId)) throw httpErr(404, 'unknown project');
    for (const row of mg().nodes) if (row.rootId === rootId) row.projectId = projectId;
    await wireProjectEdges(n);
    logAction(userId, 'node_assign_project', 'node', rootId, { projectId });
    notify();
    return n;
  }

  // ---------------------------------------------------------------- queries (views)
  function pendingPropagations(userId) {
    return mg().propagations.filter((p) => {
      if (p.userId !== userId || p.respondedAt) return false;
      const latest = latestNode(p.nodeRootId);
      return latest && latest.status !== 'archived' && p.nodeVersion === latest.version;
    });
  }

  function nodeSummary(rootId, userId) {
    const n = latestNode(rootId);
    if (!n) return null;
    const proj = n.projectId ? project(n.projectId) : null;
    const ch = n.sourceChannelId ? getChannel(n.sourceChannelId) : null;
    return {
      node: publicNode(n),
      projectName: proj?.name ?? null,
      myEdge: edgeOf(rootId, userId) ?? null,
      sourceVisible: !!(ch && ch.memberIds && (ch.kind === 'channel' && !ch.isPrivate ? true : ch.memberIds.includes(userId))),
    };
  }

  function publicNode(n) {
    // strip nothing today, but keep one place to shape the wire format
    return { ...n };
  }

  function inboxPayload(userId) {
    const pending = pendingPropagations(userId)
      .sort((a, b) => b.sentAt - a.sentAt)
      .map((p) => ({ propagation: p, ...nodeSummary(p.nodeRootId, userId) }))
      .filter((x) => x.node);

    const pendingRoots = new Set(pending.map((x) => x.propagation.nodeRootId));
    const myEdges = mg().edges.filter((e) => e.userId === userId);

    const outdated = [];
    const informed = [];
    const recentlyAligned = [];
    for (const e of myEdges) {
      const latest = latestNode(e.nodeRootId);
      if (!latest || latest.status === 'archived' || !latest.projectId) continue;
      const summary = nodeSummary(e.nodeRootId, userId);
      if (e.state === 'outdated' && !pendingRoots.has(e.nodeRootId)) outdated.push(summary);
      else if (e.state === 'unaware' && e.role === 'informed' && !pendingRoots.has(e.nodeRootId)) informed.push(summary);
      else if (e.state === 'aligned') recentlyAligned.push(summary);
    }
    recentlyAligned.sort((a, b) => (b.myEdge?.stateChangedAt ?? 0) - (a.myEdge?.stateChangedAt ?? 0));

    const myDisputes = mg().propagations
      .filter((p) => p.response === 'disputed' && !p.disputeWithdrawnAt)
      .filter((p) => {
        if (p.userId === userId) return true;
        const e = edgeOf(p.nodeRootId, userId);
        return e?.role === 'author';
      })
      .map((p) => ({ propagation: p, ...nodeSummary(p.nodeRootId, userId) }))
      .filter((x) => x.node && x.node.status === 'contested');

    const triage = latestNodes({ projectId: null }).filter(
      (n) => n.witnessUserIds?.includes(userId) || getUser(userId)?.isAdmin
    ).map((n) => publicNode(n));

    return {
      pending,
      outdated,
      informed,
      recentlyAligned: recentlyAligned.slice(0, 12),
      disputes: myDisputes,
      triage,
      pendingCount: pending.length + outdated.length,
    };
  }

  function projectPayload(projectId, userId) {
    const proj = project(projectId);
    if (!proj) throw httpErr(404, 'unknown project');
    const nodes = latestNodes({ projectId })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((n) => ({
        node: publicNode(n),
        edges: edgesOf(n.rootId).map((e) => ({ userId: e.userId, role: e.role, state: e.state })),
        myEdge: edgeOf(n.rootId, userId) ?? null,
        sourceVisible: nodeSummary(n.rootId, userId)?.sourceVisible ?? false,
        history: mg().nodes
          .filter((v) => v.rootId === n.rootId)
          .sort((a, b) => b.version - a.version)
          .map((v) => ({ version: v.version, statement: v.statement, createdAt: v.createdAt, createdByAi: v.createdByAi, provenance: v.provenance })),
        openDisputes: mg().propagations.filter((p) => p.nodeRootId === n.rootId && p.response === 'disputed' && !p.disputeWithdrawnAt).length,
      }));
    return { project: proj, nodes };
  }

  function hydrate(userId, { propagationIds = [], nodeRootIds = [] }) {
    const propagations = {};
    const roots = new Set(nodeRootIds);
    for (const id of propagationIds) {
      const p = mg().propagations.find((x) => x.id === id);
      if (p) {
        propagations[id] = p;
        roots.add(p.nodeRootId);
      }
    }
    const nodes = {};
    for (const rootId of roots) {
      const s = nodeSummary(rootId, userId);
      if (s) {
        nodes[rootId] = {
          ...s,
          myPending: pendingPropagations(userId).filter((p) => p.nodeRootId === rootId).map((p) => p.id),
        };
      }
    }
    return { propagations, nodes };
  }

  function memgitBootstrap(userId) {
    const inbox = inboxPayload(userId);
    return {
      botUserId: botId(),
      llm: llmInfo(),
      projects: mg().projects,
      pendingCount: inbox.pendingCount,
    };
  }

  // ----------------------------------------------------------------
  return {
    mg, status, llmInfo,
    startWorker, tick,
    maybeBotReply,
    createNode, updateNode,
    respondToPropagation, withdrawDispute, requestOptions, selfConfirm,
    recordConsensus, editNode, archiveNode, reparentNode, assignProject,
    inboxPayload, projectPayload, hydrate, memgitBootstrap,
    logAction,
    latestNode, latestNodes, edgesOf, project,
  };
}

export function httpErr(code, msg) {
  const e = new Error(msg);
  e.statusCode = code;
  return e;
}
