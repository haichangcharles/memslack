// runOp — the universal op runner. EVERY LLM touch in MemGit goes through here, so the
// whole "harness discipline" lives in one place instead of being scattered per call site:
//   structured output (forced tool-use)  ·  per-op model routing  ·  validate (drop-never-
//   invent / enum / confidence floor)  ·  repair-retry  ·  deterministic fallback (the loop
//   NEVER blocks on the model)  ·  uniform observability (one ai_runs row per call, trace-linked).
//
// An op is a plain contract (see ops.mjs):
//   { name, kind, toolName, schema, model?, maxRetries?,
//     buildInput(ctx) -> { system, input },          // system = STABLE prefix (cached); input = volatile
//     validate(object, ctx) -> { ok, value } | { ok:false, error },
//     fallback(ctx, error) -> value }                // deterministic; used when the model is down/invalid
//
// deps is injected so this file imports nothing from the engine closure:
//   { callStructured, log }   // log(record) -> appends an ai_runs row

export async function runOp(op, ctx, deps) {
  const { callStructured, log } = deps;
  const traceId = ctx.traceId ?? null;
  const { system, input } = op.buildInput(ctx);
  const maxRetries = op.maxRetries ?? 2;
  let lastErr = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await callStructured({
        kind: op.kind,
        system,
        input,
        toolName: op.toolName,
        schema: op.schema,
        model: op.model, // honored by llm.mjs; undefined = default model
      });
      const checked = op.validate ? op.validate(res.object, ctx) : { ok: true, value: res.object };
      if (checked.ok) {
        log?.({
          op: op.name, kind: op.kind, model: res.model,
          input, output: res.object, latencyMs: res.latencyMs,
          attempt, fallback: false, traceId,
        });
        return { value: checked.value, fellBack: false, model: res.model };
      }
      // validation failed → feed the reason back and let the model repair itself
      lastErr = checked.error || 'validation_failed';
      input.repair_hint = String(lastErr);
    } catch (e) {
      const msg = String(e?.message || e);
      lastErr = msg;
      if (msg === 'llm_unavailable') break; // no backend → go straight to the deterministic fallback
    }
  }

  // ---- deterministic fallback: the loop never dies because a model did ----
  const value = op.fallback ? op.fallback(ctx, lastErr) : null;
  log?.({
    op: op.name, kind: op.kind, model: 'fallback',
    input, output: value, latencyMs: 0,
    fallback: true, error: lastErr, traceId,
  });
  return { value, fellBack: true, error: lastErr };
}
