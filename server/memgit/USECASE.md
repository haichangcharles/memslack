# MemGit agent — the canonical use case (and the harness acceptance spec)

One scenario that exercises every stage of the agent. It doubles as the spec the harness
must satisfy: each step names which part runs it — an **op** (LLM, at the edge) or the
**core** (deterministic, the model never gates it).

Cast (3-person team): **Haichang** (CEO, owns the release), **Alice** & **Bob** (eng).
The distinctive value to showcase: a decision **born in a DM Haichang can't see**, that
later becomes **relevant to something he's about to do** — caught just in time.

---

## T0 — a decision forms in a silo Haichang isn't in

In the **Alice↔Bob DM**:
- Bob: "let's move the prod freeze to **Wednesday** — the vector-store migration needs the extra day"
- Alice: "agreed, Wed it is"

Haichang is not in this DM. In today's Slack, this decision is now invisible to him.

## T0 + 90s — slow tick (the reflective loop)

1. **controller** (slow tick): the DM space has a 90s lull → select it, run extraction.
2. **op: extract** — `buildInput(ctx)` assembles `{ space: DM, messages: [...], projects, active_nodes }`.
   LLM returns:
   ```json
   { "items": [{
       "action": "create", "type": "decision",
       "statement": "Prod freeze moved from Thursday to Wednesday to give the vector-store migration an extra day",
       "project_id": "infra", "witness_user_ids": ["U_ALICE","U_BOB"],
       "source_message_ids": ["m1","m2"], "confidence": 0.92
   }], "referenced_root_ids": [] }
   ```
   `validate(ctx)`: witnesses ∈ batch authors ✓, confidence ≥ 0.5 ✓, type ∈ enum ✓ → **ok**.
3. **core.claims**: create lineage **L1 v1** → it is **HEAD**.
4. **core.refs** (deterministic): Alice, Bob refs → `v1 / witnessed` → **aligned**.
5. **op: route** (for L1) — infra project members = [Haichang(owns release), Alice, Bob].
   Alice/Bob are witnesses → skip. Haichang → `affected`, rationale: *"You own the release;
   the freeze date gates your deploy."* `validate`: user_id ∈ members ✓.
6. **core.refs**: Haichang ref(L1) = **unaware** → he now carries **awareness debt** on L1.
7. **op: surface** (Haichang, trigger=node_created, he's not currently active) → decision: `nudge`
   (push at formation; project intervention = nudge).
8. **op: compose** → brief:
   > Heads up — Alice & Bob moved the prod freeze to **Wednesday** (was Thursday) so the
   > migration gets an extra day. Decided in a DM. **[Confirm] [Dispute]**
9. **deliver**: MemGit bot DMs Haichang the card. His **Alignment inbox: 1 pending**.

## T1 — the just-in-time save (the headline)

Hours later Haichang still hasn't opened the brief. In **#engineering** he types:
> "let's land the SSO branch **Thursday morning before the freeze** so it ships this cycle"

1. **controller** (fast tick, per message, cheap): embed the message → vector near-neighbor
   over claim embeddings → **hits L1** above threshold. Haichang is **present** AND his
   ref(L1) = unaware < HEAD → candidate. (No big-model call yet — just embeddings.)
2. **op: surface** (one cheap call): the message **references L1**, Haichang is **behind**, and
   it's **consequential** — his Thursday plan contradicts the Wednesday freeze → he'd act on a
   stale date. Decision: `nudge` **now**, private to Haichang.
3. **op: compose** →
   > Before you plan around Thursday: the freeze was moved to **Wednesday** (Alice & Bob, in a
   > DM). Your "Thursday before the freeze" window may already be closed. **[Confirm] [Dispute]**
4. **deliver**: private nudge **at that moment** → prevents the contradiction / rework.

This is the whole thesis in one beat: **cross-silo (DM→channel), just-in-time, consequential.**

## T2 — human collapses the AI's uncertainty

Haichang clicks **Confirm**.
- **core.refs** (deterministic, no LLM): Haichang ref(L1) → `v1 / confirmed` → **aligned**.
  Debt cleared, inbox → 0.
- *(Dispute path instead: "we promised the client Thursday" → core marks L1 `contested`, fires a
  symmetric disagreement brief to Alice & Bob. MemGit structures; humans adjudicate.)*

## T3 — the decision changes; awareness invalidates itself

Next day Bob: "migration finished early — freeze is **back to Thursday**."
- **op: extract** → `action: update` on L1 → **core.claims**: **L1 v2**, HEAD advances.
- **core.refs** (deterministic, the git mechanic — **no LLM**): everyone whose ref sat at v1
  (Alice witnessed v1, Haichang confirmed v1) is now `< HEAD` → flips to **outdated**. Bob
  (witness of v2) → aligned.
- **op: route/compose** → re-brief the outdated members **with the diff**: *"Freeze moved back
  to Thursday (was Wednesday). [Confirm]."*

---

## What this use case proves about the harness

| Stage in the story | Runs in | Notes |
|---|---|---|
| pick space, fast vs slow | **controller** | two clocks: per-message (cheap) vs per-lull (deep) |
| extract / route / surface / compose | **ops** (LLM) | each = one `runOp` call: structured-out + validate + fallback |
| lineage, HEAD, refs, debt, confirm, **version→outdated** | **core** | deterministic; the model never gates it |
| witnesses, ids, confidence guards | **validate** (in the op) | drop-never-invent |
| model down? brief still sent | **fallback** | template; the loop never blocks |

Acceptance: the harness is "done enough" when this scenario runs end-to-end on the **mock**
backend (markers) and on a **live** backend, producing the same ref transitions.
