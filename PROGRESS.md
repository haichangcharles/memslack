# MemGit layer — progress & decisions

_MemSlack v0.2, June 12 2026. This file tracks the MemGit consensus layer built on top
of the local MemSlack clone, against the MemGit v1 spec._

## Done (verified end-to-end)

- **One background trigger** (`server/memgit/engine.mjs`): in-process worker, 15s tick,
  processes a space on a 90s conversation lull or ≥8 queued messages; checkpoints per
  space; DMs processed identically to channels; bot/system messages never trigger.
- **Op1 participation judgment** — extraction + update detection + routing + reference
  detection + unresolved-disagreement (`question`) capture, one call per batch, normative
  prompt verbatim. Code guards: confidence floor, ≤3 items/batch, witness validation
  (drop-never-add), 300-char statements.
- **Op2 affected judgment** with per-member rationale, delivered as the "Why you" line.
  Fallback when no model: everyone affected (spec: assume ignorance, never knowledge).
- **Op3 briefs** — hybrid composition (shared core + per-recipient Why-you). Deterministic
  template fallback so the loop never blocks on the model.
- **Op4 disputes** — dispute requires a human-declared kind (correction / goal / method);
  node flips `contested`; symmetric disagreement brief to authors + disputer; withdraw
  flips the disputer aligned and clears contested; "Ask MemGit for options" is
  human-invoked only, unranked, honestly 503s when no model is configured.
- **Version & edge semantics 🔒** — supersede flips ALL non-witness edges to `outdated`
  (verified: a human edit out-dated three previously-aligned authors); witnesses-or-
  confirmed is the only path to `aligned`; edges live on lineages (`rootId`).
- **Reference surfacing 🔒** — `referenced_root_ids` joined against the participants'
  edges; behind participants get the existing brief privately; 48h cooldown; never
  tells the speaker.
- **Debate context cards 🔒** — related set = parent/children/siblings + same-batch
  references; empty-handed rule (silent when nothing to add); fixed closing line;
  delivery follows intervention level.
- **Intervention levels** — silent / nudge (default) / interject (public channel card
  @-mentioning behind members), switchable per project in the project header.
- **Two AI surfaces 🔒** — `system_card` (substrate: muted inline consensus notices) vs
  `bot_card` (MemGit persona: DM briefs, debate cards, dispute cards). Cards carry IDs
  only and render from live hydrated state, so they never go stale. Bot never chats
  (fixed pointer-to-inbox reply, 5-min throttle).
- **UI** — Alignment inbox (ordered: triage → pending → outdated → disputes → informed →
  recently aligned), Project view (Timeline with awareness rings, risk fractions,
  version history, edit/archive, "+ Record consensus"; Members matrix), sidebar section
  with red pending badge, design tokens (`--mg-*`) per spec 9.7.
- **Research logging** — `ai_runs` (full input/output per call), `user_actions`
  (confirm/dispute/withdraw/options/edits/opens), `/api/memgit/export` JSON dump,
  `/api/memgit/airuns` viewer endpoint. Auto-refreshes don't pollute `inbox_open`.
- **Deterministic demo seed** — zero LLM calls: MemGit bot, 2 projects (never a
  single-project world), 6 lineages incl. a v1→v2 update that leaves Haichang & Dave
  outdated from a Bob–Alice DM they can't read, pre-delivered bot DM cards, checkpoints
  set past all seeded history. Idempotent: layers onto an existing db.json (migration)
  or a fresh seed identically.
- **LLM plumbing** — `server/memgit/llm.mjs`, three backends: `anthropic` (direct
  Messages API, forced tool-use structured output, 2 retries), `claude-cli` (headless
  `claude -p`, zero-config via Claude Code login), `mock` (marker-driven offline
  extractor for demos/tests). Auto-detect: key → CLI → none.

## Deviations from the MemGit spec (deliberate, for the local context)

- **Stack**: MemSlack stays on its local Express + db.json + Vite stack — no
  Supabase/Vercel/Drizzle. The spec's hosting section targets the deployed research
  prototype; this is the phase-1 local workbench. Semantics (Sections 2, 5, 6, 7) are
  implemented as specced; identifiers are camelCase to match the codebase.
- **Worker**: in-process `setInterval` instead of Supabase Cron — the server is a
  long-lived process here, not serverless.
- **LLM client**: plain `fetch` + forced tool use instead of the Vercel AI SDK (keeps
  the server zero-dependency); the provider-swap seam is `llm.mjs`, same as `lib/llm.ts`
  in the spec. `claude-cli` and `mock` backends are local-only additions.
- **Auth**: MemSlack's switch-user dev model (no Supabase Auth); authorization mirrors
  the openness rule — consensus layer readable by all, raw messages only via space
  membership (`sourceVisible` gates "View source").

## Not built yet (next)

- Map tab (React Flow + dagre tree) and Me ego graph — spec M4. Tokens and the
  per-node `parentRootId` tree are in place; this is pure view work.
- "Memory from this space" right panel in chat (spec 9.2).
- Admin CRUD page (projects are seeded; intervention level is editable in the project
  header; node triage lives in the inbox).
- Derived CSVs in the export (extraction/propagation/dispute outcomes) — the raw tables
  are exported; the derivations are a small script away.
- Update-time re-run of Op2 when the AI flags a scope change (roles are currently kept
  on update, per the default branch of the spec rule).

## Demo script (2 minutes)

1. `npm run dev`, open as Haichang → red badge on **Alignment inbox**: confirm the
   freeze-moved v2 card (born in a Bob–Alice DM you cannot read — only the distilled
   brief crossed).
2. Open **Nordwind Pilot** → timeline: awareness rings, `2/3 aligned` risk on the open
   SSO question; edit any node → v2, watch everyone else flip outdated.
3. `?u=U_BOB` → dispute the Nordwind-requirements card (pick "I disagree with the
   goal") → check Haichang's MemGit DM: identical disagreement brief, symmetric.
4. With a model configured (or `LLM_BACKEND=mock`): argue in #design and leave it
   unresolved (mock: end with a `QUESTION: Unresolved: …` message) → both debaters get
   the debate context card; reference a node a present member doesn't know
   (mock: `ref:<nodeId>`) → it surfaces to them privately.
