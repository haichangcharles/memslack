# MemSlack

A high-fidelity local Slack clone — React 18 + TypeScript + Zustand frontend, Express +
WebSocket backend with JSON-file persistence. No external services; everything runs on
your machine.

## Run

```bash
npm install
npm run dev          # starts API server (:3190) + Vite dev server (:5173)
```

Open http://localhost:5173.

## Local-dev affordances

- **Switch identity**: avatar (bottom of the left rail) → "Switch test user", or open
  `http://localhost:5173/?u=U_ALICE`. Open two browser windows as two different users to
  see realtime messaging, typing indicators, presence and unread badges work end-to-end.
- **Reset demo data**: `npm run seed:reset` (then restart). Deletes `server/db.json` and
  re-materializes the seed narrative from `server/seedData.mjs`.

## Architecture

```
server/index.mjs     Express REST + ws WebSocket + db.json persistence (the API an
                     AI agent can later talk to: bootstrap, messages, channels, search…)
server/seedData.mjs  Declarative seed narrative (users, channels, scripted conversations)
src/types.ts         Shared data contracts
src/store.ts         Zustand store — all client state + actions
src/lib/             api client, ws client, mrkdwn renderer, time fmt, emoji data
src/components/      UI, one region per file (sidebar, messages, composer, thread…)
spec/                Region-by-region UI specs the implementation follows
CONTRACTS.md         Code-structure contracts between modules
```

## Notes

- REST endpoints under `/api/*`, realtime events over `/ws` — both proxied through Vite
  in dev. See `src/types.ts` (`ServerEvent`) for the event vocabulary.
- The UI replicates Slack's post-2023 layout with the default Aubergine theme.
