# MemSlack

A high-fidelity local Slack clone — React 18 + TypeScript + Zustand frontend, Express +
WebSocket backend with JSON-file persistence. No external services required; everything
runs on your machine.

**v0.2 adds the MemGit consensus layer**: a background AI teammate that watches every
conversation (channels AND DMs), versions the team's working consensus as **context
nodes**, tracks **who knows what** with awareness edges, and steps in exactly when
someone is behind — a brief when consensus forms or changes without you, a surfaced
node the moment a conversation references something you don't know, and a context card
when a disagreement is left unresolved. Humans keep confirmation authority: nobody is
ever marked aligned except by witnessing or by clicking Confirm.

## Run

```bash
npm install
npm run dev          # starts API server (:3190) + Vite dev server (:5173)
```

Open http://localhost:5173.

## Enable the AI (MemGit)

The consensus layer ships working out of the box — the demo seed is fully deterministic
and the propagation/dispute loops never need a model. **Live extraction** from new
messages needs an LLM backend, auto-detected in this order:

1. `ANTHROPIC_API_KEY` set (in your shell or `server/.env`) → direct Anthropic API
   (default model `claude-sonnet-4-5`). Recommended.
2. `claude` CLI on PATH → headless `claude -p` using your Claude Code login. Zero
   config, slower per call.
3. Neither → extraction pauses (the inbox shows "AI paused"); everything else still works.

Copy `server/.env.example` to `server/.env` to pin a backend, model, or the batching
knobs. `LLM_BACKEND=mock` gives a deterministic offline extractor for demos: type
`DECISION:`/`FACT:`/`TASK:`/`CONSTRAINT:`/`QUESTION:` prefixed messages,
`UPDATE <nodeId>: ...` for new versions, `ref:<nodeId>` to trigger reference surfacing.

### How the loop works

1. A conversation lull (90s, or 8 piled-up messages) triggers one **participation
   judgment** per space: what settled, what changed, what was referenced or
   contradicted, what was left unresolved. DMs are processed exactly like channels —
   cross-silo extraction is the point.
2. New consensus becomes a versioned **context node** in a **project** (never in the
   chat space). Witnesses are aligned; the AI judges everyone else affected/informed.
3. Affected members who weren't there get a **brief** from the MemGit bot
   (Confirm / Dispute). Updates flip everyone else to **outdated** and re-brief with
   the diff. Informed members get a quiet inbox entry only.
4. If a conversation references or contradicts a node a participant doesn't know, that
   node is surfaced to them privately at that moment (48h cooldown, never exposed
   publicly).
5. A text-evident unresolved disagreement becomes a `question` node and the debaters
   get a **debate context card** — only if MemGit holds related context they may lack
   (it never shows up empty-handed). Disputes produce a symmetric **disagreement
   brief**; MemGit structures, humans adjudicate, and "Ask MemGit for options" drafts
   unranked options only when a human asks.

Where to look: **Alignment inbox** (sidebar) for everything waiting on you;
**Projects** for the team's consensus timeline, awareness rings, and the members
matrix; the **MemGit DM** for delivered cards; `/api/memgit/export` for the full
research log (nodes, edges, propagations, AI runs, user actions).

## Local-dev affordances

- **Switch identity**: avatar (bottom of the left rail) → "Switch test user", or open
  `http://localhost:5173/?u=U_ALICE`. Open two browser windows as two different users to
  see realtime messaging, typing indicators, presence and unread badges work end-to-end.
- **Reset demo data**: `npm run seed:reset` (then restart). Deletes `server/db.json` and
  re-materializes the seed narrative from `server/seedData.mjs`.

## Architecture

```
server/index.mjs        Express REST + ws WebSocket + db.json persistence
server/seedData.mjs     Declarative seed narrative (users, channels, scripted conversations)
server/memgit/engine.mjs   Consensus semantics: nodes/edges/supersede, Op1–Op4 pipeline,
                           propagation + reference surfacing + debate cards, worker tick
server/memgit/llm.mjs      LLM client (anthropic / claude-cli / mock backends + retries)
server/memgit/prompts.mjs  Normative system prompts (hot-overridable via MEMGIT_PROMPT_DIR)
server/memgit/routes.mjs   /api/memgit/* surface (inbox, projects, respond, export…)
server/memgit/seed.mjs     Deterministic demo layer: 2 projects, 6 node lineages, zero LLM calls
src/types.ts            Shared data contracts (incl. ContextNode/AwarenessEdge/Propagation)
src/store.ts            Zustand store — all client state + actions (incl. memgit slice)
src/lib/                api client, ws client, mrkdwn renderer, time fmt, emoji data
src/components/         UI, one region per file (sidebar, messages, composer, thread…)
src/components/memgit/  Cards, Alignment inbox, Project view, awareness encoding
spec/                   Region-by-region UI specs the implementation follows
CONTRACTS.md            Code-structure contracts between modules
PROGRESS.md             MemGit layer: what's done, deviations from the MemGit spec, next
```

## Notes

- REST endpoints under `/api/*`, realtime events over `/ws` — both proxied through Vite
  in dev. See `src/types.ts` (`ServerEvent`) for the event vocabulary.
- The UI replicates Slack's post-2023 layout with the default Aubergine theme.
