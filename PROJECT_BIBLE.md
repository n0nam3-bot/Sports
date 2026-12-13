# NEONSLIP — Project Bible

> Comprehensive product, architecture, engine, data model, API, testing, operations, known-issues, roadmap and historical reference.
> The operating entrypoint is [`HANDOFF.md`](HANDOFF.md); permanent agent rules are in [`AGENTS.md`](AGENTS.md); the current file map is [`PROJECT_MAP.md`](PROJECT_MAP.md). [`docs/operations/LAST_DELIVERY.json`](docs/operations/LAST_DELIVERY.json) identifies the latest package for the next chat to verify, with its process documented in [`docs/operations/SESSION_RECORDS.md`](docs/operations/SESSION_RECORDS.md). Code wins when documentation and implementation disagree, then reconcile the documentation.

| | |
|---|---|
| **Project** | NEONSLIP — an agent-cluster sports-betting intelligence app (Next.js 16 · React 19 · Tailwind 4 · PostgreSQL + Drizzle · TypeScript) |
| **Repo** | https://github.com/n0nam3-bot/Sports (public, single branch `main`) |
| **Release** | v5.10.7 candidate — Automatic Scroll to Selected Ledger Date (application marker in `src/lib/release.ts`; engine v6 · playbook v6 · prompt v6 unchanged). |
| **Project Bible updated** | 2026-12-12 |
| **Source baseline for this package** | `3a5322a` (7-character prefix from the owner-provided v5.10.0 Vercel log; full 40-character SHA and current remote `main` could not be independently resolved because GitHub transport is unavailable and the public raw handoff was stale). The working tree was reconstructed from the saved base archive and ordered v5.10.0–v5.10.6 package chain. The prior v5.10.6 ZIP was verified at 28 exact paths, ZIP CRC pass and 27/27 recorded non-self-referential hashes. The ZIP manifest records `3a5322a` as a partial prefix, not a full SHA. |
| **Last owner-confirmed deployment** | v5.9.1 Pregame Forecast Quote Integrity passed Vercel (owner-confirmed). v5.10.0 later reached Next compilation but failed TypeScript on the Drizzle Shadow Lab insert type; v5.10.1 packaged the Date-only insert / narrow aggregate type fix. v5.10.2 and v5.10.3 were packaged with carried-row cleanup, daily W–L / NET units and Strict shadow replay, but no later extraction / Vercel result is recorded in this session. v5.10.4 added the collapsible War Room summary; v5.10.5 added the per-run collapsible summary inside each date-grouped Prediction Ledger panel; v5.10.6 restyled it to neutral gray; v5.10.7 adds automatic scroll-to-header when switching the open date. No v5.10.0–v5.10.7 Vercel pass is owner-confirmed in this snapshot. |
| **Current infrastructure status** | The deletion-capable upload workflow and `NEONSLIP_GITHUB_TOKEN` secret are active; the 23 obsolete root scripts were removed. The short `scripts/vercel-ignore-build.sh` Vercel filter is installed, and the owner confirmed its corrected configuration deployment passed. Actual docs/upload-only skip and application-change build outcomes remain unverified. |

**Source verification — do this first.** Resolve the current full `main` SHA before every task. Prefer Git transport (`git ls-remote` / clone). If sandbox Git transport fails, use a cache-busted GitHub `commit/main.patch` to identify the full SHA, then read complete SHA-pinned files through `raw.githubusercontent.com` / the public GitHub repository. Compare the current source with this baseline and the latest Bible changelog. Never ask the owner to upload the repository archive or a previously delivered update ZIP. If public source retrieval itself is unavailable, stop and explain the access limitation rather than guessing or asking for a full repository upload.

The upload inbox accepts **update packages only**. The owner uploads one delivered ZIP into `uploads/` through GitHub on a phone; GitHub Actions validates and extracts complete files and reviewed deletions. Workflow files are protected and must be installed or updated separately through the GitHub UI. Never request a repository archive or a previously delivered ZIP.
---

## Kickoff text — current project instructions

```text
When I mention NEONSLIP, continue from https://github.com/n0nam3-bot/Sports (main). Resolve the current main SHA; read HANDOFF.md, AGENTS.md, PROJECT_MAP.md, docs/README.md, docs/architecture/INVARIANTS.md, docs/architecture/SOURCE_INVENTORY.md, docs/operations/SESSION_RECORDS.md, docs/operations/LAST_DELIVERY.json and the relevant PROJECT_BIBLE.md sections. If Git clone/transport fails, use the public GitHub commit patch and SHA-pinned raw files; never ask me for the repository ZIP or a previous update ZIP. I work from my phone using GitHub's web UI only. Before new work, verify the last-delivery manifest and expected files on main. Deliver complete changed files at their repo paths in one delta ZIP with updated project records; I upload that ZIP into uploads/ and GitHub Actions extracts it. Use NEONSLIP_DELETE.txt inside a ZIP for explicit deletions. Keep workflow files out of ordinary update ZIPs. Run and report applicable checks, and give phone-friendly steps only for actions I must perform.
```

The concise operating state is in `HANDOFF.md`; permanent working rules are in `AGENTS.md`; `PROJECT_BIBLE.md` preserves this detailed historical and technical reference. `docs/operations/SESSION_RECORDS.md` defines the per-delivery update and next-chat verification protocol, while `docs/operations/LAST_DELIVERY.json` identifies the exact latest package.
---

## Contents

0. [The 10 rules](#0-the-10-rules)
1. [Session protocol](#1-session-protocol)
2. [Owner & context — what is and isn't known](#2-owner--context--what-is-and-isnt-known)
3. [What the product does](#3-what-the-product-does)
4. [Architecture at a glance](#4-architecture-at-a-glance)
5. [The engine (v5): how a pick is made](#5-the-engine-v5-how-a-pick-is-made)
6. [Selection, staking and leans](#6-selection-staking-and-leans)
7. [Track-record gating, agents and ratings](#7-track-record-gating-agents-and-ratings)
8. [MMA (UFC / DWCS / PFL)](#8-mma-ufc--dwcs--pfl)
9. [Re-runs: the ledger-aware behaviour (latest feature)](#9-re-runs-the-ledger-aware-behaviour-latest-feature)
10. [Grading, forecasts and the Scoreboard](#10-grading-forecasts-and-the-scoreboard)
11. [Data model](#11-data-model)
12. [API surface](#12-api-surface)
13. [Identity, privacy and security model](#13-identity-privacy-and-security-model)
14. [Frontend map and conventions](#14-frontend-map-and-conventions)
15. [Testing](#15-testing)
16. [Deploy and operations](#16-deploy-and-operations)
17. [Where we left off](#17-where-we-left-off)
18. [Known issues and tech debt](#18-known-issues-and-tech-debt)
19. [Roadmap](#19-roadmap)
20. [Removed on purpose — do not re-add](#20-removed-on-purpose--do-not-re-add)
21. [Glossary](#21-glossary)
22. [Changelog and project history](#22-changelog-and-project-history)

---

## 0. The 10 rules

These are the rules that, if broken, cause real damage. Everything else in this file is detail.

1. **Read first, verify second.** Read this file, then confirm what you rely on against the code. Code wins; then fix the doc.
2. **Passing is a valid result — and a forecast for every game is not a bet on every game.** Never force picks, pad a card, or lower a bar silently. Any change that makes the engine release *more* picks needs the owner's explicit OK and a changelog entry — and an automatic playbook step may only *raise* a bar, never lower one; nothing stored in the database may be looser than built-in (`cleanParams`, §7). Forecasts (§10) are predictions with no stake; never turn one into a bet by itself, and never let the Scoreboard claim skill the numbers don't show.
3. **Deliver one delta ZIP of complete files, never patch scripts.** Put every changed file in full at its full repository path, plus the updated `HANDOFF.md` and relevant project-bible/doc updates. The owner uploads the ZIP itself into `uploads/`; GitHub Actions validates and extracts it. Never ask the owner to unzip it on a phone. Never include `.github/workflows/` in an ordinary package. Never write `patch_*.py` / `fix_*.py`-style scripts. The 23 stale root scripts are listed in K-02 and the deletion manifest in this repository-organization package; do not run or recreate them.
4. **Verify before delivering.** In a sandbox run the checks in §1. "Tests pass" must mean *you ran them*. If you could not run something, say so plainly. Don't add new lint errors (4 pre-existing).
5. **The schema lives in two places.** `src/db/schema.ts` (Drizzle) **and** `src/lib/schema.ts` (`ensureSchema()`, raw idempotent SQL). Change both, additively only (`ADD COLUMN IF NOT EXISTS`), and cover it in `tests/schema-upgrade.test.ts`. The owner runs no migrations — the app upgrades the database itself on first request.
6. **Secrets and identity.** LLM keys travel only in the `x-neonslip-keys` header for one request — never store or log them. Never serialise `ownerId` (a workspace id is a credential): use `scrub()`. Never expose server env keys. `CRON_SECRET` is a credential too: never log or echo it, and keep `/api/cron/daily` fail-closed (503 when neither `CRON_SECRET` nor `ADMIN_OWNER_ID` is set).
7. **A lean is `units === 0`.** That zero is how every screen and query recognises a lean. A play must never have 0 units; a lean must never have more. Leans never touch the record, P/L, agent ratings or track-record gating.
8. **One wager = one ledger row.** Identity is `dedupeKey` (§11). Never insert a clone; never count a wager twice in any record.
9. **Don't casually bump `PROMPT_VERSION`** (`src/lib/roster.ts`) — it **archives every agent's current playbook** (with the record it earned, in `agent_playbooks`) and starts the built-in one at 0-0, which also **undoes any automatic ladder steps** (§7). Bump `ENGINE_VERSION` only for a deliberate new engine (health gating reads `engine_version >= 5`).
10. **Update project memory with every delivery.** Refresh `HANDOFF.md` (current operational snapshot), this Bible (current state, known issues, roadmap and append-only changelog), `docs/operations/LAST_DELIVERY.json`, and relevant focused docs in the same delta ZIP as code changes. Follow `docs/operations/SESSION_RECORDS.md`. Update `PROJECT_MAP.md` / source inventory when paths change. The next chat must verify the manifest and extracted files on public `main` before starting new work. Never leave the project record behind the code; preserve earlier entries and never invent a future extraction SHA.

---

## 1. Session protocol

### Start of every session
1. Resolve the current full 40-character `main` SHA. Prefer `git ls-remote` / clone. If Git transport is unavailable, open a cache-busted `https://github.com/n0nam3-bot/Sports/commit/main.patch?cachebust=<unique>` and use the first `From <SHA>` line. Fetch complete SHA-pinned files from `raw.githubusercontent.com` or the public GitHub UI. Never treat a failed clone as a reason to ask for the repository ZIP.
2. Read `HANDOFF.md`, `AGENTS.md`, `PROJECT_MAP.md`, `docs/README.md`, `docs/architecture/INVARIANTS.md`, `docs/architecture/SOURCE_INVENTORY.md`, the relevant focused docs, and the relevant parts of `PROJECT_BIBLE.md`.
3. Compare the verified main SHA with the source baseline / Bible changelog. Inspect every unrecorded commit and preserve changes already on main. Read complete files plus imports, callers, tests and workflow contracts before editing.
4. If the owner provided a concrete task, report the concise current state and proceed within scope. If no task was provided, report the current state (8 lines or fewer), next roadmap priority, related issues and decisions needed; make no changes until directed.
5. Verify the previous delivery first using `docs/operations/LAST_DELIVERY.json` and `docs/operations/SESSION_RECORDS.md`: resolve current `main`, inspect commits after the recorded base SHA, and confirm every expected path / deletion and the extraction commit. If any part is absent, repair it before unrelated work; never request the previous ZIP.
6. Run applicable baseline checks when the environment supports them. Distinguish historical test results from checks actually run in this session.

### While working
- Make only the requested changes; do not rework the product or engine by implication.
- Every behaviour change receives a regression test. Schema changes remain additive and update both schema representations plus schema-upgrade tests.
- Keep pure logic in `src/lib/*`; keep route handlers thin.
- Preserve the product, security, schema, ledger, staking, model and version invariants in `docs/architecture/INVARIANTS.md`.

### Delivery
- Deliver one delta-only ZIP with complete changed files at exact repository-relative paths, updated `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json`, and any affected project documentation / inventory. Do not include unchanged files, `.github/workflows/`, the entire repository, `node_modules`, `.next`, or secrets.
- The owner uploads the ZIP directly into `uploads/` on GitHub from a phone. They never extract it or upload inner files individually. The installed workflow validates, extracts, deletes the ZIP and commits the resulting files.
- Workflow files are protected: provide any workflow changes as a separate, minimal companion file and phone-friendly instructions for a direct GitHub web edit. Never put workflow files inside an ordinary ZIP.
- Bump `src/lib/release.ts` for each application code delivery; keep engine / prompt / playbook versions unchanged unless the task actually changes them.
- Run the checks from `docs/quality/TESTING_AND_ACCEPTANCE.md` and report exact results. Verify package paths and contents before delivery. Do not claim the source is deployed until Vercel / live `/api/version` evidence confirms it.

### Documentation closeout
Update HANDOFF's verified source/current status, PROJECT_BIBLE §§17–§19 and §22, the project map and source inventory when files move, and the relevant docs. Record what was tested, not what was merely intended.
---

## 2. Owner & context — what is and isn't known

**Established from git history (facts):**
- The owner works from a **phone**, using the GitHub web UI only. Do not ask them to use a terminal, local Git, a desktop unzipper or a GitHub extension. After the one-time upload workflow is installed, routine deliveries are delta ZIPs uploaded directly into `uploads/`; GitHub Actions extracts them. Keep manual instructions phone-friendly and click-by-click.
- The deploy target described in the README is **Vercel + Neon** (Render is the documented alternative). The repo records no live URL.
- The product tone is a dark, neon "gamer/capper" UI. Keep new UI in that language (§14).

**Not recorded anywhere — ask the owner when it matters:**

| Question | Why it matters |
|---|---|
| Live URL and host (Vercel or Render?) | Function time limits (§16) and how `/api/runs` executes |
| Is `ADMIN_OWNER_ID` set, and to which workspace id? | Unlocks reviewer-prompt edit, reset and restore in the Roster tab (§13) |
| Is `PLAYBOOK_AUTO` left at its default (on)? | Whether a slacking agent steps up its ladder by itself (§7); `off` keeps the history and warnings but stops the automatic steps |
| Are any server-side LLM keys set (`GEMINI_API_KEY` etc.)? | If so, *any* visitor's run spends that quota (K-09) |
| Is the site private or shared with other people? | Decides how much K-09 (unauthenticated endpoints) matters |
| Which roadmap items matter most? | §19 is reconstructed from the repo — priorities are the owner's call |

---
## 3. What the product does

NEONSLIP prices a sports slate **against the sportsbook's own number** and releases only the plays that still have positive expected value after the vig. It covers NBA · NFL · NCAAF · NCAAB · MLB · NHL (spread / moneyline / total, plus opt-in derived markets) and **UFC · DWCS · PFL** (a full set of fight markets from one joint model). A built-in **My Bets** tracker shows the *owner's own* unit gain on what they actually bet. Games that already started or finished are never analysed.

Design stance (do not erode it):
- **The market is the prior.** The old engine rated teams from W-L records and bet whenever it disagreed with the book; big disagreements were usually the *model* being wrong. v5 starts from the de-vigged book probability and only *nudges* it.
- **A pass is a deliverable.** If nothing clears the bar, the run says so, shows the funnel (games → priced → candidates → plays + leans), lists the closest calls, and offers "lower the bar".
- **LLMs are bounded reviewers, never pickers.** With zero keys the system runs fully on its deterministic core.
- **Honest labels.** Every pick states whether its price is a **BOOK PRICE** (posted sportsbook number) or a **MODEL PRICE** (ESPN has no line; the number is ours — "play it at X or better").
- **A forecast is not a bet.** Every game the engine can price gets a prediction — our win probability next to the market's — but a stake exists only where the council says **BET**. A **Scoreboard** grades every forecast against real results *and against the market's own probabilities*, so we never claim skill the data doesn't show (§10).

---

## 4. Architecture at a glance

**Stack:** Next.js 16 (App Router, Turbopack) · React 19 · Tailwind 4 · PostgreSQL via `pg` + Drizzle ORM · TypeScript (strict) · `tsx --test` (Node test runner) · PGlite for tests. Data: ESPN public JSON (keyless). Optional LLMs: OpenRouter, Gemini, xAI Grok, Ollama.

### Directory map
```text
src/app/
  layout.tsx, page.tsx, globals.css   single page; page renders <AppShell/>
  api/slate/            GET   game board for date + sports (75 s in-memory cache)
  api/runs/             GET   run list (Ledger + Log windows)    POST  launch the pipeline
  api/runs/[id]/        GET   one run + its picks (UI polls this while a run is "running")
  api/runs/public/      legacy public feed — UI no longer calls GET (K-08)
  api/ledger/export/    GET   the Ledger as pasteable plain text: record vs break-even, then one row per graded pick (§12)
  api/grade/            POST  settle pending picks + agent ratings, and grade the forecasts
  api/forecasts/        GET   the day's forecasts — a prediction for every priced game
  api/scoreboard/       GET   how good the forecasts are: Brier, vs the market, calibration (+ lastForecastAt heartbeat)
  api/cron/daily/       GET|POST the daily job: forecast every upcoming game, grade what finished (secret- or admin-protected)
  api/agents/           GET roster + each agent's playbook · PATCH hand-tune a reviewer's prompt (admin) · POST reset to built-in, or {restore: n} (admin)
  api/bets/             GET/POST/PATCH/DELETE personal tracker (needs a workspace id) · GET ?format=csv
  api/keys/test/        POST  probe the visitor's own LLM keys
  api/setup/            GET/POST  create tables + seed roster
  api/diag/ version/ health/        self-tests (§16)
src/components/
  app-shell.tsx         tabs, all top-level state, launch + poll + grade flows
  war-room.tsx          control deck, kernel console, "the slip", leans, funnel, slate board
  runs-view.tsx         the "Prediction Ledger" tab (Ledger | Log toggle)
  ledger-export.tsx     the "copy this ledger as text" button under the Ledger stats (clipboard, with a select-and-copy box when the browser blocks it)
  ledger.ts             Ledger / Log rules (pure, tested): classification, counts, and date grouping without merging runs
  forecast-panel.tsx    compact saved forecast analysis rendered inside its matching Tonight's Board card
  scoreboard-view.tsx   the "Scoreboard" tab: all-forecast calibration + compact sport rows + separate settled Ledger moneyline BET record
  agents-view.tsx       the "Agent Roster" tab: per-agent playbook record (W-L-P, voids, win %), standing, next rung, history (+ admin buttons)
  my-bets-view.tsx · bet-control.tsx    personal tracker UI
  keys-modal.tsx · keys.ts              BYO-AI key vault, workspace id, fetch wrappers
  types.ts              client-side mirror of the API types (no server imports; one type-only import from lib/forecast)
  ui.tsx                shared bits (Panel, Chip, bars, buttons)
src/db/        schema.ts (Drizzle tables + JSON types) · index.ts (lazy pool proxy)
src/lib/
  engine.ts        orchestration: slate → candidates → review → select → persist; grading
  espn.ts          ESPN site-API client + parsers (slate, odds, injuries, rest, finals, player stats)
  fighter-stats.ts ESPN core API: fighter profiles, bout moneylines, post-fight stats
  team-model.ts    market-anchored team-sport pricing (+ per-sport PARAMS)
  mma-model.ts     joint MMA model (winner × method × round) and market-probability functions
  mma-picks.ts     MMA candidate generation (probability floors, base-rate deviation, price floor)
  combat.ts        small helper (fighterStrength) still imported by mma-model
  markets.ts       market catalogue + the user's "Market focus" filter
  candidate.ts     Candidate type, clusterFor(), bucketOf(), formatting
  selection.ts     council: gates, Kelly sizing, caps, leans, near-misses
  discipline.ts    Strict / Standard / Loose configuration
  edge.ts          pure pricing math: de-vig, EV, Kelly, normal cdf, stake rounding
  forecast.ts      pure: forecast types + Scoreboard maths (Brier, paired model-vs-market, all-forecast calibration)
  pregame-odds.ts  safe pregame / saved / legacy quote selection
  pregame-snapshot.ts       field-by-field sportsbook / combat snapshot merge
  pregame-snapshot-store.ts shared pregame snapshot writer for War Room + daily job
  scoreboard-bets.ts        pure positive-stake moneyline BET summary, dedupe + calibration
  ledger-export.ts pure: the Ledger as text — record vs what the prices needed, by sport / market / price / source / engine, then CSV rows
  daily.ts         the daily job: runDailyJob() · dailyDates() · etDate() (forecasts + grading; never a run or a pick)
  health.ts        track-record gating (z-test per market bucket)
  review.ts        bounded LLM-review rules
  llm.ts           provider router + the x-neonslip-keys header
  roster.ts        the 17 agents as pure data: honest specs / real prompts, the ladders; PROMPT_VERSION lives here
  playbook.ts      pure: standing (z-test), upgrade decision, the settings the engine reads ("knobs"), who backs a pick
  agents.ts        playbooks in the database: seeding/upgrade, start · hand-tune · reset · restore, credit at grading, automatic ladder steps, the Roster report
  grading.ts       pure settlement of team + MMA bets
  bets.ts          personal-tracker logic
  schema.ts        ensureSchema(): idempotent DDL bootstrap
  owner.ts · scrub.ts · release.ts
tests/             28 test files, 327 direct `test()` AST call expressions, fake ESPN, helpers (§15)
vercel.json        the once-a-day schedule for /api/cron/daily (Vercel Cron; the free plan allows once a day)
```

### Data flow of one run
```text
War Room ── POST /api/runs {date, sports, markets, includeEvents, discipline} ──▶ insert runs row (status "running")
     │     Vercel / Lambda: pipeline runs inline inside the request (maxDuration 60 s)
     │     other hosts (Render, local): fire-and-forget; UI polls GET /api/runs/:id every 1.3 s
     ▼
runPipeline(runId, keys, ownerId, llmEnabled)                           src/lib/engine.ts
  1  cachedSlate()        ESPN scoreboard + odds; per-game summary (injuries, ESPN projection);
                          rest/B2B from the previous 3 days' schedules; MMA enrichment (fighter stats, bout moneyline)
  2  scouts               evaluateTeamGame() / evaluateBout() → Candidate[]  (every bettable side, with
                          modelProb, price, EV, agree, trust, cluster, bucket)
  2b forecasts            forecastTeam() / forecastBout() → one row per readable game in `forecasts`: our win probability
                          next to the market's, taken BEFORE review/selection; a prediction, not a bet          (§10)
  3  HISTORIAN            loadHealth() → per-bucket stake multiplier / EV bump (+ global bump)
  4  ledger check         load picks already on the ledger for slateDate + sports → pool = candidates that are
                          not duplicates and whose angle (cluster) is not already taken            (§9)
  5  LLM review (opt.)    shortlist ≤ 18, bounded vetoes/trims                                     (§7)
  6  council              selectCard(pool + ledger seed) → card + leans;  selectCard(all) → "standing" picks
  7  finishRun()          insert predictions (leans get units 0) → runs.council = headline, memo, funnel, repeats
Grading is separate: POST /api/grade → gradePending() → settle → agent ratings; gradeForecasts() → Scoreboard   (§10)
```
Time guards: slate loader budget 16 s / 60 injury lookups inside a run (12 s / 30 for the board); LLM review is skipped if the run is already > 32 s old; review budget 20 s; slate cache TTL 75 s (per server instance).

---

## 5. The market-anchored engine (v5–v6): how a pick is made

**Team sports** — `src/lib/team-model.ts`:
1. **Market view** (`marketView`): de-vig each two-way market (proportional method). A market whose implied total is outside 100–115 % is junk → the game is passed. Spread and moneyline must agree on the favourite (skipped for near coin-flips). NHL/MLB ±1.5 lines are cross-checked against the same team's moneyline (a swapped price would manufacture a fake edge), and a ±1.5 line with a missing price is skipped — **never defaulted to −110**.
2. **Gates** (`readGame`): no posted lines, suspect data, or **injury report not fetched** → the game is passed ("no injuries listed" ≠ "we never looked").
3. **Nudges** (margin units, positive favours home), each heavily shrunk because the market already priced most of it:

   | Signal | Agent | Shrink | Notes |
   |---|---|---|---|
   | ESPN matchup projection (BPI/FPI) | QUANT | 0.20 | capped at ±0.15 σ |
   | Confirmed injuries | MEDIC | 0.25 | Out = 1.0, Doubtful = 0.7, Questionable = 0.3; a team leader counts fully, a bench name 0.45; weight capped at 3 |
   | Rest / back-to-back / 3-in-4 / travel | CHRONO | 0.35 | per-sport penalty |

   The nudged probability is `shiftProb(marketP, dm, σ)` (a shift on the normal quantile scale).
4. **Per-sport parameters** (`PARAMS`):

   | Sport | σ margin | σ total | pts per rotation player out | B2B penalty | extra EV demanded |
   |---|---|---|---|---|---|
   | NBA | 12.0 | 17.5 | 1.5 | 1.8 | 0 |
   | NFL | 13.2 | 10.5 | 2.1 | 2.0 | 0 |
   | NCAAB | 10.5 | 15.0 | 1.4 | 1.5 | +1.0 pt |
   | NCAAF | 15.5 | 13.5 | 2.1 | 1.8 | +1.0 pt |
   | NHL | 2.3 | 2.3 | 0.22 | 0.28 | +1.0 pt |
   | MLB | 4.3 | 4.2 | 0.28 | 0.18 | +0.5 pt |

5. **Candidates**: for each market the better-EV side is built (spread, moneyline, total; opt-in derived markets). Moneylines never lay steeper than **−350** (`MAX_CHALK`); **MLB moneylines need both probable starters posted**. `agree` = how many of QUANT / MEDIC / CHRONO point the same way as the pick, each by at least 3 % of σ. SHARP (vig on that side ≤ 2 pts) and the sport "expert" are credited in `signals` but do **not** count toward `agree`. `rank = EV×100 + 10×(pWin − 0.5)`.
6. **Derived markets** (team totals, halves, quarters, F5, player props) have no posted line in the free feed → **model-priced, opt-in only** (pick them in *Market focus*), trust 0.5, +1 pt EV bar, probability ≥ 0.57 required. Player props use the *median*, not the mean.

**Market focus** (`src/lib/markets.ts`): `buildFilter(selected)`. Empty/unrecognised selection = **"mixed"** = spread / moneyline / total + all MMA categories. An unrecognised selection must never silently block every pick.

**Dates** are `YYYY-MM-DD` in **America/New_York**. Odds are American. **1 unit = 1 % of a 100-unit bankroll.**

---

## 6. Selection, staking and leans

`selectCard()` in `src/lib/selection.ts`, configured by `src/lib/discipline.ts`.

| Discipline | Min EV | Max picks | Daily cap | Signals that must agree | Max leans |
|---|---|---|---|---|---|
| Strict | 3.5 % | 3 | 5u | 2 | 3 |
| **Standard** (default) | 2.2 % | 6 | 8u | 2 | 5 |
| Loose | 1.2 % | 10 | 12u | 1 | 6 |

**Effective EV bar** for a posted-price candidate:
`minEv + PARAMS[sport].evBump + bucketHealth.evBump + globalBump (+1 pt if it is a model-priced non-MMA "derived" market)`.
So on Standard: NBA/NFL 2.2 %, MLB 2.7 %, NHL/NCAAB/NCAAF 3.2 %. Book-priced picks also need `agree ≥ minAgree`.

**Staking** (`edge.ts → stakeUnits`): `floor₀.₂₅( 100 × 0.25 × KellyFraction(pWin, price, pPush) × trust × bucketStakeMult )`, then **0 if below 0.25u**, else capped at **2u (book) / 1u (model-priced)**. `trust`: book 1.0 · derived 0.5 · MMA model-priced 0.4 · MMA with a real ESPN moneyline 0.7. Rounding is always *down*.

**Caps and correlation limits**: 2u per game; one bet per *cluster* per game (spread + moneyline on a side are one bet; the three MMA duration markets are one bet; sig-strikes and takedowns are per fighter); per-game pick limit 2 in mixed mode / 3 when markets were chosen; contradictory fight picks are blocked (`contradicts()`); daily cap per discipline.

**MMA model-priced picks** skip the EV test (no price to test against): their probability floors and base-rate deviation were applied at generation (§8); `strict` additionally needs fighter stats to confirm.

**Leans** — a candidate with a *small positive* edge (`EV ≥ 0.4 %`, `modelProb ≥ 0.5`, posted price only) that was held back only because its EV fell under the bar, it lacked enough confirming signals, its stake would round below 0.25u ("too thin"), the card was full, or the daily risk cap was reached (`LEAN_REASONS`); never a vetoed pick, never a model-priced one. Published with **no suggested stake** (`units = 0`), graded separately, excluded from record / P/L / ratings / health. Purpose: let the owner see with data whether the bar is set too high.

**The funnel** (`council.funnel`): games → analysed → priced → candidates → plays + leans (+ `repeats`), the best EV on the board vs the bar, and a list of games that couldn't be priced and why. It exists so "why so few picks?" is answerable at a glance.

**Near-misses** (`nearMisses`) list substantive rejections first; redundancy rejections ("a better pick already covers this angle") only fill leftover space.

---

## 7. Track-record gating, agents and ratings

**Gating** (`src/lib/health.ts`) replaced the old "LLM rewrites an agent's prompt after 8 bets" loop (8 bets is noise; the rewrites piled up into contradictory prompts; for deterministic scouts they changed nothing). Per market bucket (`sport:category`; UFC/DWCS/PFL share `mma:`), using only **market-anchored engine rows** (`engine_version >= 5`, v5 and v6), **staked** (`units > 0`), graded win/loss picks from the last **28 days** (max 800 rows): a z-test of wins vs the sum of break-even probabilities at the prices taken.

| Condition | Status | Effect |
|---|---|---|
| < 20 graded bets | new | no judgement |
| z ≤ −1.3 | cold | half stakes, +1.5 pt EV bar |
| z ≤ −2.0 **and** ≥ 30 bets | frozen | paused (stake ×0, +3 pt) until old results age out |
| whole engine: ≥ 40 bets and z ≤ −1.5 | global bump | +1 pt on every bar |

**LLM review** (`src/lib/review.ts`): reviewers see numbered candidates only. They can **veto** (concrete reason ≥ 12 chars; at most 40 % of the shortlist per run), **trim** a probability by up to 5 pts (total ≤ 6), or **boost** by up to 2. They cannot add picks, lines or prices. Unparseable / unreachable models change nothing — the deterministic card stands. Providers are spread across whatever is configured (stable hash of agent id).

**Agents** (`src/lib/roster.ts`, 17 of them) come in **two kinds, and each agent's text says which** — a prompt that no model ever reads is not a prompt (the pre-5.5.0 roster had 8 of those, dressed as prompts):
- **Deterministic (8)** — QUANT · MEDIC · CHRONO · SHARP · PROPS · HISTORIAN · COMMISSIONER · RISK. Plain code. Their text is a **specification generated from the settings actually in force** (`def.render(step, params)`), so it cannot claim a number the engine isn't using; `tests/playbook.test.ts` checks every spec against the real constants (`DISCIPLINES`, `PARAMS`, `SHRINK`, `MAX_CHALK`, the stake caps, `COLD_Z`/`FREEZE_Z`) so it cannot drift again. Hand-editing their text is **refused** (400): it would change only words.
- **Reviewers (9)** — the seven sport experts · STRATEGA · CONTRARIAN. Their text **is** the system prompt, sent only when LLM review is on and a key is present (`review.ts` appends `REVIEW_RULES` and the JSON contract). Each states what the model is shown (injuries, rest flags, probable starters, fight context; per candidate: pick, price, our probability beside the market's, EV, "backed by"), what to check in order, what it cannot see (e.g. NHL: no goalie data), and that silence is correct when nothing concrete is wrong. No engine bookkeeping leaks into them (tested).

An agent is credited **only on picks it backed**. Who backs a pick is **one definition**, `backersOf` (playbook.ts), used by `stampAgents` for the credit *and* by the gate for the surcharge so the two can't disagree: scouts via `signals`; COMMISSIONER on every pick; STRATEGA when `agree ≥ 2`; CONTRARIAN on plus-money/underdog picks; HISTORIAN when the bucket has ≥ 20 graded bets; RISK (added by `stampAgents`) when the stake sits at its per-bet cap or the bucket is cold (stake multiplier < 1).

**Ratings**: Elo-style, expectation = the pick's own `modelProb` (clamped 0.30–0.85), step `K(28) × (result − expected) × 0.28`, rating clamped 1290–1780, tiers ON TRIAL → ROOKIE → JOURNEYMAN → PRO → ELITE SHARP → GRANDMASTER. Settled against the **HOUSE** roster only. Leans never move ratings. **Voids** are counted on the record (so the card shows them) but never move a rating.

**Playbooks (v5.5.0).** Whatever an agent is running — its text *and* its settings — is its **playbook**. **Any change starts a new playbook with a clean record** (W, L, P, voids, win %, rating 1500, `exp_wins`/`exp_var`), and the old one is archived in `agent_playbooks` with what it earned. A change is one of: a built-in upgrade (`PROMPT_VERSION` bump), the owner **hand-tuning** a reviewer's prompt, **reset to built-in**, **restore #n** (run an archived playbook again), or an **automatic ladder step**. Each released pick carries `predictions.playbooks` = `{agent → playbook number}`; **grading credits the result to the playbook the pick was released under** — the live record if that playbook is still current, the archive if a newer one has begun (`settleAgentRatings`). No stamp = a pre-5.5.0 pick = playbook 1. A stamp whose archive is missing is dropped, never guessed onto another playbook.

**Judging** (`standingOf`, playbook.ts) — on the *current* playbook, graded wins vs the sum of the break-even probabilities of the prices taken (**the same benchmark as the bucket gate**; pushes and voids are not graded bets):

| Graded W+L | z | Standing |
|---|---|---|
| < 20 | — | new (not judged) |
| ≥ 20 | > −1.0 | on track |
| ≥ 20 | ≤ −1.0 | slipping (a warning) |
| ≥ 40 | ≤ −1.645 | **slacking** (≈ 5 % chance of plain bad luck) |

**Automatic ladder step** (`reviewPlaybooks`, called at the end of `gradePending`, best-effort — so after `/api/grade` and after the daily job): an agent that is **slacking** *and* whose playbook is **≥ 7 days old** moves up **exactly one rung**. The new playbook starts clean, so it has to earn 40 graded bets of its own before it can move again; the top rung (3) waits for the owner. `PLAYBOOK_AUTO=off` stops the steps (history and warnings stay). Steps are reported in `/api/grade`'s `playbooks`, in the daily job's `warnings`, and on the agent's log. A hand-tuned reviewer keeps its words through a step (only its `STANCE — ` line is swapped); an untouched one gets the built-in text for the rung.

**The ladder** is written by a person (`roster.ts`) and every rung is **strictly stricter** than the last — `tests/playbook.test.ts` proves it, proves each rung changes a setting the engine actually reads, and `cleanParams` clamps whatever is stored in `agents.params` to *no looser than built-in*, so a corrupt row cannot loosen the engine. The settings, and where they bite:

| Agent(s) | Setting | Rungs 1 · 2 · 3 (built-in) | Where it acts |
|---|---|---|---|
| QUANT · MEDIC · CHRONO | `tilt` — smallest nudge, as a fraction of σ, that counts as backing a pick | 4 · 5 · 6 % (3 %) | `supporters()` in team-model → fewer confirming signals |
| SHARP | `maxVig` — most vig it will vouch for | 1.5 · 1.0 · 0.75 pts (2) | `priceQuality()` → who is credited |
| PROPS | `evSurcharge` on derived-market picks | +0.4 · +0.8 · +1.2 pt | gate |
| the six team reviewers | `evSurcharge` on their sport's picks, + a stricter model stance | +0.3 · +0.6 · +1.0 pt | gate (+ prompt) |
| MMA_EXPERT | `probLift` on **every** MMA probability floor, + stance | +1 · +2 · +3 pts | `evaluateBout` (MMA picks have no price to test, so the floor is the bar) |
| STRATEGA | `evSurcharge` on picks with `agree ≥ 2`, + stance | +0.3 · +0.6 · +1.0 pt | gate (+ prompt) |
| CONTRARIAN | `evSurcharge` on underdog / plus-money picks, + stance | +0.4 · +0.8 · +1.2 pt | gate (+ prompt) |
| HISTORIAN | `coldZ` / `frozenZ` | −1.15/−1.8 · −1.0/−1.6 · −0.85/−1.4 (−1.3/−2.0) | `loadHealth` → buckets cool and freeze sooner |
| COMMISSIONER | `evSurcharge` on every pick | +0.3 · +0.6 · +1.0 pt | gate |
| RISK | `capScale` — multiplies the per-bet ceilings (2u posted-line / 1u model-priced), rounded **down** to quarter units | ×0.875 · 0.75 · 0.625 | `sizeOf` / `capFor` |

Reading the table: the **largest** surcharge among the agents backing a pick applies (not the sum, `surchargeFor`); an agent that doesn't back a pick can't raise its bar. The reviewer stances (trim earlier → assume overstatement → default to caution) only matter when LLM review is on; the EV surcharge works regardless. The settings reach the engine once per run: `knobsFrom(roster)` in `runPipeline` → `evaluateTeamGame` / `evaluateBout` / `loadHealth` / `selectCard` / `sizeOf` (`tests/playbooks.pipeline.test.ts` proves each, end to end). **Forecasts (§10) read none of them**, so the Scoreboard's evidence is undisturbed.

**What "stricter" does and doesn't guarantee.** No bar is ever lowered. But picks compete for slots (two per game, a daily unit cap, no contradictory fight picks), so when a stricter rung removes a pick, a candidate that was crowded out before can take the slot it frees — it still clears every bar; the new card is not necessarily a *subset* of the old one (an MMA test shows exactly this). Smaller RISK ceilings can likewise let more, smaller bets fit under the daily cap. See K-21.

Per-owner rosters are vestigial: the pipeline, ratings, playbooks and admin edits only use `HOUSE` (K-11). Why a ladder and not an LLM rewrite: §20.

---

## 8. MMA (UFC / DWCS / PFL)

- One **joint model** (`mma-model.ts`): *who wins × how it ends × when it ends*, so every market agrees with every other. Inputs: records, weight class, scheduled rounds, promotion, and — when ESPN's core API answers — career fighter stats (strike rate/accuracy/defence, takedowns, finish %, reach, stance).
- Markets: moneyline · total rounds 0.5–4.5 (3.5/4.5 only on 5-rounders) · goes / doesn't go the distance · fight starts round 2–5 · "point spread" = *finish handicap* (−1.5 must win by KO/TKO/sub; +1.5 wins unless finished) · method of victory (decision / sub / KO-TKO) · significant strikes and takedowns over/under per fighter.
- ESPN publishes **no sportsbook price** for almost all of these, so most MMA picks are **model-priced**: our probability, our fair price, and a **price floor** ("play it at X or better"; cushion 3.5 pts). `MMA_TRUST` 0.4. If ESPN does publish a bout moneyline it is matched **by athlete id, never by position** and used as a real price (trust 0.7).
- Generation floors (`mma-picks.ts`): ml/rounds/distance ≥ 0.62, start-round ≥ 0.66, spread/sigstr/td ≥ 0.58, method ≥ 0.40, each moved by the discipline's `probShift` (Strict +4 pts, Standard 0, Loose −3 pts); **ceiling 0.75** (never lay heavy chalk on an invented number — price floor no steeper than ≈ −250); a pick must differ from the **division base rate** by ≥ the discipline's `minDeviation` (Strict 6 pts, Standard 4, Loose 3). If fighter stats don't load, MMA falls back to records only (stricter bar, no strikes/takedown/method/spread picks).
- **DWCS** is separated from UFC by card name (ESPN files Contender Series under its `ufc` league). Boxing was removed.
- `/api/diag` has an **MMA probe** that reports whether fighter stats, a moneyline and post-fight stats are available from the host.

---

## 9. Re-runs: the ledger-aware behaviour (latest feature)

Shipped 2026-11-11 (commit `ba40a22` + friends). Problem it solves: a re-run of the same slate used to fill its pick limit and risk cap with bets that already existed (then discarded them as duplicates) while a genuinely new candidate was rejected as "card is full".

How it works now (`engine.ts` §"What is already on the ledger", `selection.ts` `ledger` input, `candidate.ts` `clusterFor`):
1. Load every prediction already on the ledger for `slateDate` + the run's sports (**any owner — the ledger is shared**).
2. `pool` = candidates that are **not** duplicates (same `dedupeKey`) **and** whose angle `sport:eventId:cluster` is not already taken (a lean takes its angle too).
3. `selectCard({cands: pool, ledger: seed})`: existing bets **do not** consume this card's pick limit or daily cap, **but they do** count toward the per-game limits (pick count, 2u per game, clusters, contradictions).
4. `selectCard({cands: all})` (no ledger) decides which already-released picks the council **still endorses** → `standing`. They are shown for context ("already on your ledger — not re-staked"), listed in `council.repeats`, put in `runs.carried`, and **never re-inserted or re-graded**.
5. Headlines: `N PLAYS · Xu RISKED` · `NOTHING NEW — N EARLIER PICKS STAND` · `PASS — NO PLAY [· N LEANS]`. `council.noPlay` is true only when there are no new picks **and** no standing picks.
6. `GET /api/runs` returns **two windows**: the last 50 *productive* runs (released ≥ 1 new pick, play or lean) and the last 100 *idle* runs, merged newest-first, each tagged `productive: boolean`. Idle runs (passes, "nothing new") belong in a **Log**, and a pile of them can never push real runs out of the Ledger. The Ledger tab's **Ledger | Log** toggle is driven by this flag (`src/components/ledger.ts`, §14).

Tests: "re-running the same slate never duplicates a wager…", "duplicates do not use up a re-run's slots…", "runs that add nothing new go to the Log, not the Ledger…" in `tests/pipeline.integration.test.ts`; `selection.test.ts` and `mma-picks.test.ts` (cluster parity) cover the rest; `tests/ledger.test.ts` and "the Ledger/Log split the UI draws agrees with what GET /api/runs really returns" pin the UI side against real payloads.

---

## 10. Grading, forecasts and the Scoreboard

### Grading bets
`gradePending()` (`engine.ts`), triggered by **POST /api/grade** (the "sync & grade" buttons — there is no scheduler, K-15/§19):
- Takes up to 250 pending picks whose `start_time` is > 45 minutes ago, fetches finals per `slateDate|sport` (cached per call), and settles with the pure functions in `grading.ts` (`settleTeam`, `settleMma`).
- **MMA** sig-strike/takedown props need post-fight stats from ESPN's core API; if unreadable they stay pending and are **voided after 3 days** (stake returned). Other picks with no final result are **voided after 5 days** (postponed/cancelled).
- Only staked picks (`units > 0`) credit agents; leans are shadow picks. Duplicates never exist, so nothing is credited twice.
- Legacy v4 fight rows (no structured market) are rebuilt by `legacyMma()` so old results still grade.
- **Known quirk:** overlapping grade calls both "grade" the same rows (response counters double); see K-10.

### Forecasts — a prediction for every game (v5.3)
A **forecast** is our win probability for the side we favour in a game, recorded next to the vig-free market's. It is a **prediction, not a bet**: no stake, no selection, and a game with no edge still gets one — that is the point. Code: `src/lib/forecast.ts` (types + scoring), `forecastTeam()` in `team-model.ts`, `forecastBout()` in `mma-picks.ts`, `recordForecasts()` / `gradeForecasts()` in `engine.ts`.
- **What the number is.** Team sports: exactly the moneyline candidate's model probability, `shiftProb(pMlHome, dm, σ_margin)` — the de-vigged market probability nudged by ESPN projection, injuries and rest (§5). MMA: the joint model's winner probability; if ESPN posted a real moneyline, the same blend the moneyline bet uses (`BLEND_TO_MODEL` 0.35 toward the model) with the market's number stored beside it (an absurd pair of prices is ignored). `pick` is simply the side we favour, so `p_model ≥ 0.5`; `p_market` is from the pick's point of view and is **below 0.5 when the market favours the other side** (a disagreement).
- **When.** Right after the scouts and **before** the track-record gate, LLM review and card selection, so a forecast never depends on the discipline setting, on keys, or on who ran the slate.
- **Which games.** Every `pre` game the scouts could read **with a posted moneyline** (team sports), and every bout. Passed games (no lines, suspect data, injury report not fetched) and games with no moneyline get none — there is nothing honest to say. Games that have started are never in the slate, so there is no hindsight.
- **Storage** (`forecasts`, §11): one row per `(slate_date, sport, event_id)`. A later run **updates it in place** (the latest pre-game forecast wins); once graded the row is **frozen** (`ON CONFLICT … DO UPDATE … WHERE outcome = 'pending'`). Recording is best-effort: a failure is traced ("Forecast storage skipped …") and never breaks the run.
- **Grading** — `gradeForecasts()`, called by `POST /api/grade` after `gradePending()` (its failure cannot affect bet grading; the response keeps its top-level bet fields and adds `forecasts: {graded, wins, losses, voided}`). Same finals as the bets, but it only asks "did the side we favoured win?" (`settleTeam('moneyline')`, `settleMma({kind:'ml'})`). A tie / draw / no-contest, or no result after 5 days, is **void** and ignored by the Scoreboard.
- **Where it shows.** War Room → **Tonight's Board**, inside the matching game card (`forecast-panel.tsx`). The saved analysis includes our probability, market probability, gap, card decision and graded result. The card also keeps its saved two-way pregame moneyline visible after kickoff; live quotes are never relabelled as pregame. Only supporting pregame-only context fades. `GET /api/forecasts?date=&sports=` feeds the saved analysis.

### The Scoreboard — forecasts, calibration and the actual Ledger BET record (v5.8.2)
`GET /api/scoreboard` scores every graded forecast from the market-anchored engine (`engineVersion >= 5`, latest 5 000) with the pure functions in `forecast.ts`; it also computes a separate aggregate from public Ledger `predictions` rows via `scoreboard-bets.ts`. The **Scoreboard** tab presents both records without conflating them.
- **Forecast record:** every graded forecast counts whether the council released a bet or passed. Brier score (0 perfect, 0.25 = coin flip), market-paired Brier, `edge = marketBrier − ourBrier` (positive = better than market), standard error and the verdict remain the core skill measures. Calibration bands (50–55 % … 80–100 %) compare the forecast's actual win rate with its stated probability. The cyan bar is all forecast outcomes; the amber tick is the stated probability.
- **Actual BET record:** a separate public aggregate reads only Ledger `predictions` with `units > 0` and category `moneyline` or `fight_ml` (team moneylines and fight-winner moneylines). It deduplicates on `dedupeKey`, never queries `user_bets`, and excludes zero-unit leans and all non-moneyline markets. W/L is the decided hit-rate denominator; pending, pushes and voids are shown separately. The overall W–L / hit rate counts every qualifying settled row, including rows with no model probability.
- **BET calibration:** the violet bar beneath each forecast band shows actual results only for settled positive-unit moneyline BETs in the same probability band with a valid stored `modelProb`. Bets with no saved model probability still count in overall W–L, but cannot be placed honestly into a model-probability band.
- **Sport view:** a single cyan bar shows actual forecast win rate, with an amber vertical marker at average predicted probability. Both values use the plain-language labels “Actual win rate” and “Avg predicted probability”; counts explicitly say graded forecasts. The chart is forecast-only, not a betting record. Samples under 10 forecasts are visually de-emphasized and warned as noisy. These same cyan / amber meanings are reused in calibration; violet remains exclusive to actual settled BET win rate.
- **Brier / market verdict**: `too early` (fewer than `MIN_PAIRED` = 30 paired games), `no market to compare`, `beats the market` / `trails the market` (|edge| > 1.96 × SE, ≈ 95 %), otherwise `no clear difference`. It never claims skill the data doesn't show.
- **Why not just hit rate?** Backing favourites wins often and still loses money — a winning record is not skill. The honest test of forecasting skill is whether our probabilities beat the market's own on the same games. The Ledger BET record answers the separate question of how released moneyline picks have actually performed.

### The daily job — feeding the Scoreboard (v5.4)
Forecasts exist only for slates someone has run, so the Scoreboard would fill slowly. `src/lib/daily.ts → runDailyJob()` runs the slate by itself: for **today and tomorrow (Eastern)** it loads each sport (UFC + DWCS together; one sport's failure cannot stop the rest), stores a forecast per readable game with the same `storeForecasts()` a run uses, then calls `gradePending()` and `gradeForecasts()`.
- **What it never does:** create a run, release a pick, or touch the ledger — a scheduled job that quietly released bets would change the track record behind the owner's back (test-guarded: "records forecasts and NOTHING else"). It needs no AI keys. Same scout and same storing code ⇒ its numbers are **identical** to a manual run's (test-guarded); a later manual run simply takes the row over.
- **Time:** a 50 s total budget (Vercel's limit is 60), 8 s reserved for grading, ≤ 15 s per slate, three sports at a time. When time runs short it **skips and reports** (`skipped`) rather than overrun; grading gives up quietly when out of time — it is idempotent and picks up next time.
- **Result JSON:** `slates` (per date × sport group: games, forecasts), `skipped`, `warnings`, `forecastsStored`, `graded {bets, forecasts}`. **Warnings:** the ESPN client swallows failed requests (an outage looks like an empty board — K-20), so the job warns when ≥ 3 sports all report zero games on today's date, and whenever anything was skipped.
- **Triggers — `GET|POST /api/cron/daily`, two doors, FAIL-CLOSED:** (1) `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends it automatically once the env var is set **and the project is redeployed** — its value is captured at build time); (2) the admin workspace id (`ADMIN_OWNER_ID`), used by the Scoreboard tab's **run the daily job now** button so the owner can run it from a phone. Neither configured ⇒ 503 and nothing runs; configured but wrong ⇒ 401. Optional query: `?sports=nba,nhl&days=1&grade=0`.
- **Schedule:** `vercel.json` → `0 14 * * *`. Vercel's free **Hobby** plan allows **once a day** (a more frequent expression **fails the deploy** — a test pins the file) and may fire it anywhere within that hour; cron runs only on the **production** deployment; delivery is best-effort and can rarely repeat or miss (hence idempotent; and since it also forecasts tomorrow, one missed day is mostly covered).
- **Checking it works:** the Scoreboard's `latest forecast <time>` chip (`lastForecastAt` = the newest `updated_at`), and Vercel → Schedules → Cron Jobs → View Logs (a 401 there means the secret or the redeploy step was missed). Vercel has no "run now" button for a cron — hence the admin button.
- **Other hosts:** `vercel.json` is ignored; any scheduler can call the endpoint with the Bearer header.

---

## 11. Data model

Seven tables. **Drizzle** definitions in `src/db/schema.ts`; the **authoritative DDL** is `ensureSchema()` in `src/lib/schema.ts` (memoised per process, retried after a transient failure such as Neon waking from scale-to-zero).

| Table | What it holds | Notable columns |
|---|---|---|
| `agents` | the 17-agent roster (only the `house` copy is used — K-11). **Its `wins/losses/pushes/voids/exp_wins/exp_var/rating` are the CURRENT playbook's record** | `id` (house rows = bare key, others `owner:key`), `owner_id`, `agent_key`, `codename`, `layer`, `prompt`, `rating`, `wins/losses/pushes`, **`voids`**, `improvements` (JSON log, last 12), `prompt_version`, **`playbook_no`** (1, 2, 3…), `playbook_started_at`, `playbook_source` (builtin/handtune/reset/restore/auto), `playbook_note`, **`ladder_step`** (0 = built-in), **`params`** (`PlaybookParams` JSON — the settings in force), `exp_wins`/`exp_var` (the z-test's sums) |
| `agent_playbooks` | **every playbook an agent has finished running**, with the record it earned (the current one lives on its `agents` row). A late result still lands here — a pick is credited to the playbook it was released under | `owner_id`, `agent_key`, `no`, `source`, `note`, `prompt`, `params`, `ladder_step`, `started_at`, `ended_at`, `wins/losses/pushes/voids`, `exp_wins`, `exp_var`, `rating_end`; unique `(owner_id, agent_key, no)` |
| `runs` | one row per launched pipeline | `id`, `owner_id`, `slate_date`, `sports[]`, `include_events[]`, `markets[]`, `discipline`, `status` (running/completed/failed), `mode` (heuristic/llm), `games_found/analyzed/skipped`, `trace` (console lines), `carried` (ids of standing picks shown on this run), `council` (decision JSON), `is_public` (legacy, K-08) |
| `predictions` | the **ledger**: one row per wager | `dedupe_key`, `run_id` (FK, cascade), `sport`, `event_id`, `category`, `pick`, `line_label`, `odds`, **`units` (0 = lean)**, `confidence` (v5: win-prob %), `edge` (v5: EV %), `model_prob`, `market_prob`, `price_source` (book/model), `min_price`, `engine_version` (5 = first market-anchored engine; 6 = current strategy-integrity engine; legacy rows default 4), `agents[]`, **`playbooks`** (`{agent → playbook number}` stamped at release; `{}` on older picks = playbook 1), `grade` (`GradeSpec` JSON), `outcome` (pending/win/loss/push/void), `final_score`, `graded_at` |
| `user_bets` | the personal tracker | `owner_id`, `prediction_id` (FK), `stake`, `odds`, `note`, `result_override`, `placed_at`; unique `(owner_id, prediction_id)` |
| `forecasts` | a prediction per game (§10) — **not** a bet | `slate_date` + `sport` + `event_id` (unique together), `matchup`, `start_time`, `pick`, `side`, `p_model` (our P(pick wins), ≥ 0.5), `p_market` (the market's P(pick wins); null with no posted moneyline), raw `home_ml` / `away_ml` and `odds_provider` when present, `run_id` (informational, no FK), `engine_version`, `outcome`, `final_score`, `graded_at`, `updated_at` |
| `shadow_evaluations` | prospective no-stake Strict / Standard / Loose selections and reviewer TRIM / VETO counterfactuals; **not** wagers | `run_id` (FK/cascade), `slate_date`, `sport`, `event_id`, `experiment`, `variant`, `agent`, `candidate_key`, frozen `odds` / `price_source`, model / market probabilities, hypothetical `shadow_units`, `grade`, `applied`, `actual_released`, `pre_review_selected`, `outcome`, `final_score`, `graded_at`; no owner ID; aggregate only through the Roster |

**Indexes — only `ensureSchema()` knows three of them** (`agent_playbooks_owner_key_no_idx` is declared in both places): `predictions_owner_dedupe_idx` (unique `owner_id, dedupe_key`), `runs_owner_idx`, `predictions_pending_idx`, and `shadow_evaluations_identity_idx`, `shadow_evaluations_pending_idx`, `shadow_evaluations_run_idx`. The Drizzle schema declares only `user_bets_owner_prediction_idx` and `forecasts_game_idx`; `agents_owner_key_idx` and `forecasts_pending_idx` also live only in SQL. Treat `ensureSchema()` as authoritative. The README still offers `npx drizzle-kit push`; that is fine on an **empty** database (the app adds the SQL-only indexes on its first request), but **avoid it on a live database** — it only knows part of the picture and may propose dropping those indexes (untested).

**JSON types** (all in `src/db/schema.ts`): `GradeSpec` (side, line, teamAbbr, player, stat, segment, `mma`, `fightRef`), `MmaGrade` (a tagged union: ml · rounds · distance · start_round · spread · method · sigstr · td), `CouncilDecision` (headline, memo, avoided, repeats, discipline, exposure, considered, passed, noPlay, leans, funnel, optional aggregate `agentActivity`), `TraceEntry`, `ImprovementEntry`, `PlaybookParams` (type lives in `src/lib/playbook.ts`). `BetCategory` still lists legacy categories (`nrfi`, `1h_spread`, `fight_method`…) **so old rows keep rendering and grading** — don't delete them from the union.

**`dedupeKey`** = `slateDate | sport | eventId | category | side | line | teamAbbr | player | stat | segment` (+ `fighter:method` for method bets, `fighter` for strikes/takedowns). Fight picks normalise `FIGHT` → `FULL` so a v5 pick can't be counted twice against a legacy row. The unique index is per owner, but **every dedupe lookup in the engine is global**, i.e. effectively one ledger shared by everyone.

**Adding a column or table:** (1) add it to `src/db/schema.ts`; (2) add an idempotent statement to `src/lib/schema.ts`; (3) extend `tests/schema-upgrade.test.ts` (it builds a real v4-shaped database from `tests/legacy-schema.ts` and upgrades it); (4) mirror any client-visible field in `src/components/types.ts`. JSON-typed fields (like `CouncilDecision`) need no migration.

---

## 12. API surface

All handlers use `export const dynamic = "force-dynamic"`. Route modules may **only export handlers/config** (Next.js rule) — keep helpers private or in `src/lib`. In Next 16 dynamic-route `params` is a `Promise`.

| Method · Path | Auth | Purpose and notes |
|---|---|---|
| `GET /api/slate?date=YYYY-MM-DD&sports=nba,ufc` | none | Game board. 75 s per-instance cache. Returns `games`, `degraded[]` (what enrichment was skipped for time), `providers`, `counts`; writes/attaches pregame sportsbook + combat snapshots through the shared writer. 400 on bad date / no sports; 502 if ESPN is down. |
| `GET /api/runs` | none (public ledger) | Up to **50 productive + 100 idle** runs (§9), newest first, each with `predictions` (fresh, then `carried`), `isViewerRun`, **`productive`**. `ownerId` is scrubbed. |
| `POST /api/runs` | none (owner header optional) | Body `{date, sports[], markets[], includeEvents[], discipline}`. Unknown sports dropped; max 8 sports / 400 events / 40 markets. Inserts the run, then runs the pipeline **inline** (Vercel/Lambda, `maxDuration` 60) or **fire-and-forget** (long-lived host). Returns `{id}`. |
| `GET /api/runs/[id]` | none | One run + picks (fresh + carried). The UI polls it every 1.3 s while `status = running`. **Does not** include `productive` / `isViewerRun`. |
| `GET /api/ledger/export` | none (public, read-only) | The Ledger as **plain text** (§17): the record against what the prices taken needed to break even — overall, by sport, by market (5+ graded), by price (posted vs model), by source (official / community) and, for `all`, by engine — then one CSV row per graded pick. `?engine=v5` (default) · `all` · `legacy` (anything else ⇒ v5; line one says which was used) · `?limit=n` lists the newest n rows (default 1500, max 5000; the summary always covers every graded pick) · `?agents=1` adds each pick's backing agents. Counts exactly as the Ledger tab does (§14), never contains a workspace id (`official` / `community` labels only). |
| `GET/POST /api/runs/public` | POST: caller must own the run | Legacy public-feed toggle. UI never calls GET; the toggle isn't wired to any button (K-08). |
| `POST /api/grade` | none | Settles pending picks + ratings, then grades finished games' forecasts (§10). Bet summary keeps its top-level fields (`graded`, `wins`, `losses`, `pushes`, `voided`) and adds `forecasts: {graded, wins, losses, voided}` — absent on older servers, which the UI tolerates — and, only when grading moved a slacking agent up its ladder, `playbooks: [{agent, codename, from, to, step, steps, label, reason}]` (§7). |
| `GET /api/forecasts?date=YYYY-MM-DD&sports=nba,ufc` | none | The day's forecasts in start-time order (§10): `pick`, `side`, `pModel`, `pMarket`, `note`, `outcome`, `finalScore`. 400 on a bad date or no known sport. Read-only. |
| `GET /api/scoreboard` | none | Scores every graded forecast (latest 5 000, v5): `overall`, `bySport`, forecast `calibration`, and `moneylineBets` (public aggregate of settled positive-unit team/fight moneyline Ledger rows, including BET calibration bins), plus `since`, `pending`, `recent` (last 12), and `lastForecastAt`. See §10. Read-only; no owner/workspace IDs or personal tracker rows returned. |
| `GET /api/agents` | none | Roster (house copy), model label computed live from the caller's keys, plus `isAdmin` and `autoUpgrades`. Each agent carries **`playbook`**: `no`, `kind` (deterministic/reviewer), `source`, `step`/`steps`/`rungLabel`, `params`, `record` (W-L-P, voids, `winPct`), `standing` (§7), `next` rung, and `history`; plus `activity` (last-50-run participation aggregate) and `strategyAudit` (aggregate Shadow Lab summary only, never candidate rows). |
| `PATCH /api/agents` | **admin** | Body `{id, prompt ≥ 20 chars}`; hand-tunes a **reviewer's** prompt on the **house** agent only (it used to rewrite every workspace's copy — test guards this). Starts a new playbook (record → 0-0). **400** for a deterministic agent: no model reads its text. 409 if the agent changed meanwhile. |
| `POST /api/agents` | **admin** | Body `{id}` → reset to the built-in playbook; or `{id, restore: n}` → run archived playbook #n again (400 on a bad number, 404 if it doesn't exist). Either starts a new playbook with a clean record and archives the one it replaces. |
| `GET/POST/PATCH/DELETE /api/bets` | **private workspace id required** (the shared `house` id is refused, 400) | Personal tracker. `GET ?format=csv` downloads. POST upserts `{predictionId, stake ≤ 50, odds (American), note}`; PATCH sets a manual result; DELETE `?predictionId=`. Max 5 000 bets per owner. |
| `POST /api/keys/test` | none | One-token probe of each key the visitor supplied. Keys are never stored. |
| `GET/POST /api/setup` | none | Creates tables, seeds the roster for the *requesting* owner id, returns counts. |
| `GET /api/diag` | none | Self-test: database, ESPN probe (3 dates × 5 leagues), MMA probe, LLM providers. Mobile-friendly. |
| `GET /api/version` | none | `RELEASE` metadata + a live-fire of the MMA model (errors loudly if an upload was partial). |
| `GET /api/health` | none | `select 1` → `{ok}`. |
| `GET` / `POST /api/cron/daily` | **`CRON_SECRET` bearer token, or the admin workspace id**; **503 when neither is configured**, 401 when configured but wrong | The daily job (§10): forecasts every upcoming game for today + tomorrow (all sports, or `?sports=`; `?days=1..3`), then grades finished bets and forecasts (`?grade=0` skips). **Never creates a run or a pick.** Returns `slates`, `skipped`, `warnings` (including any agent playbook that stepped up during its grading), `forecastsStored`, `graded`. `maxDuration` 60 s, budget 50 s. |

**Request headers:** `x-neonslip-owner` (workspace id, ≥ 8 chars `[A-Za-z0-9_-]`, else treated as `house`) · `x-neonslip-keys` (base64 JSON of the visitor's LLM keys) · `x-neonslip-llm` (`on` / `off`; absent ⇒ **enabled**, which matters for non-browser callers).

---

## 13. Identity, privacy and security model

There are **no accounts**. The design deliberately trades authentication for zero-friction use:

- **Workspace id** (`neonslip.owner.v1` in `localStorage`, shape `w` + 24 alphanumerics, generated client-side) is a **bearer credential**. It files the person's runs, bets and (if admin) unlocks prompt editing. Anyone holding it *is* that user. It is sent as `x-neonslip-owner` on every request, **never returned by the server** (`scrub()`), and can be copied/pasted to another device in *My Bets*.
- **Admin** = the request's workspace id equals the `ADMIN_OWNER_ID` env var. Only admin may PATCH/POST `/api/agents`. The Ledger's "Official / Community" filter just means "runs filed by the admin workspace vs everyone else" (`isViewerRun` is a boolean, the id itself is never sent).
- **`CRON_SECRET`** guards `/api/cron/daily` (compared as SHA-256 digests with `timingSafeEqual`). It is a credential: never log or echo it. The endpoint is **fail-closed** — with neither `CRON_SECRET` nor `ADMIN_OWNER_ID` set it returns 503 and runs nothing, so uploading the code switches nothing on. The admin (`ADMIN_OWNER_ID`) may also run it by hand from the Scoreboard tab.
- **The ledger is shared and public**: every run and pick (sans owner id) is readable by anyone who opens the site. Pick dedupe is global. **Bets are private** to their workspace id.
- **LLM keys** ("bring your own AI") live only in the visitor's `localStorage` (`neonslip.vault.v1`) and ride a single request as `x-neonslip-keys`. They are never written to the DB or logs. If the host sets **server** keys (`GEMINI_API_KEY` etc.), every visitor's run can use them — a cost decision for the owner (K-09).
- **LLM output is untrusted**: it can only reference candidates by id, must give a reason, and is clamped (§7). Parsing tolerates fences/prose (`extractJson`).
- **Unauthenticated, unthrottled endpoints that cost compute or money**: `POST /api/runs`, `POST /api/grade`, `GET /api/setup`, `GET /api/diag` (it also echoes DB error text and the last upstream request). Fine for a private deployment; **review before sharing the URL widely** (K-09).
- **Input bounds** exist on runs (sports/events/markets), bets (stake ≤ 50u, 5 000 per owner, note ≤ 200 chars) and prompts (≤ 6 000 chars).

---

## 14. Frontend map and conventions

Single page (`src/app/page.tsx` → `AppShell`), **five tabs**: **War Room** (control deck → kernel console → the slip → leans → Tonight's Board with saved per-game forecast analysis and pregame prices → slate board) · **Agent Roster** · **Prediction Ledger** (Ledger | Log toggle; run cards grouped under one panel per slate date) · **Scoreboard** · **My Bets**. `AppShell` owns all state and the three flows: *launch* (POST, then poll `/api/runs/[id]` every 1.3 s), *grade* (`/api/grade`, then reload runs/agents/bets), *bets* (save/remove/override).

- **Which run does the War Room show?** `cardForDate`: the active run once it finishes, else the **newest run in `runsData` with the same date and the same set of sports** (any owner — the ledger is shared). Plays are picks with `units > 0`; leans are `units === 0`.
- **Ledger vs Log** (`src/components/ledger.ts` — pure and tested; the view only draws it). **Ledger** = runs that released something new, plus a run still in progress and a failed run that left picks behind. **Log** = passes, re-runs where every pick already stood ("nothing new") and failures that left nothing. The tab badge counts finished Ledger runs. The view groups each filtered set by `slateDate` without merging run records; opening a date reveals every sport/run for that slate, each with its own expanded predictions. The most recent date opens by default. Row labels come from `runKind()`: `FAILED`, `NOTHING NEW · N standing`, `PASS · no play`, `+N standing`. A Log run releases nothing of its own, so records come from Ledger runs only. Repeat-only Log runs can include earlier prediction rows flagged `carried`; these are reference rows from their original Ledger release, visibly labelled in the Log and excluded from new-pick counts / Ledger P&L. The daily-grouped Prediction Ledger hides those carried rows entirely so each pick appears only under its first-release run; the Log preserves repeat-run context.
- **Ledger stats** (`runs-view.tsx → computeStats`) dedupe by `dedupeKey`, tally leans separately, and keep model-priced P/L apart. Engine filter: all / v5 / legacy (v4).
- **Copy this ledger as text** (`ledger-export.tsx`, under the stats note): fetches `/api/ledger/export?engine=<the engine filter>` and writes it to the clipboard, then says how many graded picks it copied. If the browser blocks copying (iPhone Safari does after an awaited request) it shows the text in a read-only box, already selected, to long-press → Copy; an *open as text* link opens the same text in a tab. The export's profit formula is pinned to `profit()` in `runs-view.tsx` by a test that reads that source.
- **After a re-run the slip shows the day's whole card** — this run's new plays plus earlier ones that still stand (flagged "already staked"). The commissioner's headline counts only what the run adds, so the exposure figure shows the total with a `Xu new · Yu on ledger` line, and the funnel adds `N already on your ledger`.
- **Tonight's Board forecast cards** (`forecast-panel.tsx`): one saved forecast per matching game (`sport|eventId`) appears inside that game's card. The saved analysis and pregame two-way moneyline remain readable after kickoff and at final; only supporting pregame context may fade. It never presents a forecast as a bet.
- **Scoreboard tab** (`scoreboard-view.tsx`): a plain-English verdict first ("Too early to tell" until there are 30+ games with a market price), then winners picked vs the market's favourite, Brier, us-vs-market with margin of error, disagreements, per-sport rows, calibration bars, and the latest results. It never says "beats the market" unless the statistics support it. A **`latest forecast <time>`** chip is the daily job's heartbeat. **Admin sessions** also get **run the daily job now** (POSTs `/api/cron/daily?days=1` with the owner id; shows what was written, what was scored, warnings and skipped work, then refreshes) — it is there because Vercel has no "run now" button and the owner works from a phone.
- **Agent Roster tab** (`agents-view.tsx`): each card shows the agent's **current playbook** — `#n`, *deterministic* or *LLM reviewer*, its standing chip (new / on track / slipping / slacking), the rung it is on, how the playbook began and when, its record as `W – L – P · V` plus win % **against the win % its prices needed**, and what the **next rung** would be ("If it slacks: …"). "inspect" opens the prompt for a reviewer and the **specification** for a deterministic agent (which has no hand-tune button, and says why). A collapsible **previous playbooks** list shows every earlier playbook with its record; the **admin** also gets *run this playbook again*, *hand-tune* (reviewers only) and *reset to built-in*, and sees the server's reason if it refuses. Non-admins see no controls. The header counts slacking / slipping agents and shows whether auto-upgrades are on.
- **Components that fetch** (the two above) use `useEffect` whose only `setState` calls sit inside promise callbacks, with "loading" derived from "nothing loaded for this key yet" — that pattern adds **no** `react-hooks/set-state-in-effect` lint errors (the existing ones in `app-shell.tsx` come from loaders that set state synchronously).
- **`components/types.ts`** hand-mirrors the API (kept free of server imports so the bundle stays clean). When an API field is added, add it here too — the compiler won't tell you it's missing (the `productive` flag went unused until 5.2.0 for exactly this reason). Exception: the Scoreboard types come from `lib/forecast` via a type-only import so they cannot drift.
- **Fetching**: use `vaultFetch` (attaches owner id + keys + LLM mode) or `ownerFetch` (owner id only — for endpoints that don't need keys, e.g. bets). Don't call `fetch` directly for the app's own API.
- **Browser storage keys**: `neonslip.owner.v1`, `neonslip.vault.v1`, `neonslip.llm-mode.v1` (default **off**), `neonslip.discipline.v1`.
- **Look and feel**: dark "neon capper" theme. Tokens in `globals.css` `@theme` — abyss `#03050b`, neon green `#37ff8b`, cyan `#39d5ff`, violet `#9d7bff`, magenta `#ff3d81`, amber `#ffb020`, red `#ff4757`; fonts Space Grotesk (display) + JetBrains Mono (data). Reuse the existing utility classes (`panel`, `panel-glow`, `clip-tag`, `rise`, `blink`, `title-stroke`, `scanlines`…) and primitives in `ui.tsx` (`Panel`, `Chip`, `OutcomeChip`, `CategoryChip`, `ProbBar`, `NeonButton`). Colours are written as arbitrary Tailwind hex values (`text-[#37ff8b]`). **Mobile first**: the owner mostly uses a phone — test narrow widths, keep tap targets large, keep tabs scrollable.
- **Honesty in copy**: always label BOOK vs MODEL price; show "play at X or better" for model-priced picks; never imply a lean is a recommendation.

---

## 15. Testing

`npm test` → `tsx --test "tests/*.test.ts"` (Node's built-in runner). The current source inventory has **327 direct `test()` AST call expressions in 28 test files**. The count is a source inventory only; execution status is reported per delivery. Full execution is reported per delivery, not inferred from the count.

| File | Tests | Covers |
|---|---|---|
| `pipeline.integration.test.ts` | 28 | The real pipeline on **real SQL (PGlite, in-memory Postgres)** against a **fake ESPN**: slate parsing, MMA stats flow, re-runs and the Ledger/Log windows, passes, LLM-review bounds, leans, grading every market, voiding, the bet tracker, API privacy, admin edits (reviewer-only hand-tune, reset, restore, the Roster payload) · **playbooks**: voids reach the record, picks are stamped · **forecasts** (every priced game stored incl. games with no bet, none for unreadable games, in-place re-runs, discipline-independence, best-effort storage, grading vs the finals re-derived independently, frozen once graded, the APIs and the Scoreboard's numbers cross-checked) |
| `playbook.test.ts` | 25 | **pure**: how an agent is judged (z-test, the 20 / 40 / 7-day rules; the same z as the bucket gate), the upgrade decision, `cleanParams` / `knobsFrom` (nothing can be looser than built-in), **every ladder rung is stricter than the last and changes a setting the engine reads**, `backersOf` / the largest-surcharge rule, `capFor`, HISTORIAN's thresholds, and **every spec checked against the engine's real constants** |
| `playbooks.integration.test.ts` | 15 | the playbook lifecycle on real SQL: a change restarts the record and archives the old one, only reviewers take a prompt, the concurrency guard, restore, **a result is credited to the playbook the pick was released under**, voids, the automatic step (one rung at a time; every condition required; the kill switch; hand-tuned words survive), the report |
| `playbooks.pipeline.test.ts` | 11 | **end to end** (pipeline + fake ESPN): stored settings change the card (a surcharge turns a marginal play into a lean; scouts' tilt; RISK's ceilings; MMA floors), out-of-range values are pulled back, picks are stamped, and grading credits the old playbook after the owner changed it |
| `daily-job.test.ts` | 14 | the daily job (own PGlite + fake ESPN): the endpoint's two doors and fail-closed behaviour, **forecasts and nothing else** (no run, no pick), identical numbers to a manual run, idempotent, grades finished games, **reports a ladder step in its warnings**, one sport's outage, time budget, outage warning, daylight-saving-proof dates, the heartbeat, and a guard that `vercel.json` stays once-a-day |
| `ledger-export.test.ts` | 14 | **pure**: the Ledger-as-text rules — leans out of the record, pending / void counted not scored, pushes refunded, each wager once, engine scopes, the z equals `zScore()`, the verdict words, grouping, CSV escaping and order, the newest-rows cut, no workspace id, an empty ledger, size under 60 KB per 500 picks; **the profit formula is pinned to the screen's source** |
| `ledger-export.integration.test.ts` | 4 | the route on real SQL: public plain text, the v5 default, official vs community, legacy / all / an unknown engine, `?limit`, `?agents=1`, a duplicate wager from two workspaces counted once |
| `forecast.test.ts` | 16 | Scoreboard maths, exact / fair moneyline conversion, and complete two-sided pregame quote selection for pregame / live / final Tonight's Board cards |
| `ledger.test.ts` | 7 | Ledger / Log classification, flag-absent fallback, failed / in-progress edge cases, tab badge, and non-destructive same-date run grouping |
| `selection.test.ts` | 25 | gates, caps, clusters, leans, near-misses, ledger-aware selection |
| `team-model.test.ts` | 25 | market view, signals, candidate construction, `forecastTeam` |
| `mma-model.test.ts` · `mma-picks.test.ts` | 16 · 15 | joint model maths, floors, base-rate deviation, `clusterFor` parity, `forecastBout` |
| `grading.test.ts` | 16 | pure settlement of team + MMA bets |
| `edge.test.ts` | 12 | de-vig, EV, Kelly, stake rounding |
| `markets.test.ts` | 9 | market catalogue and filters |
| `review.test.ts` | 8 | bounded LLM review |
| `bets.test.ts` | 7 | tracker validation / settlement / summary |
| `espn-parse.test.ts` | 6 | ESPN payload parsers |
| `schema-upgrade.test.ts` · `schema-retry.test.ts` | 6 · 1 | v4 → v5 database upgrade (incl. the `forecasts` table and the playbook columns / table: the old record is **archived as playbook 1**, not wiped); bootstrap retry |

**How the harness works.** The app's lazy `db` proxy reads `globalThis.__arenaNextJsPostgresqlDb`; tests assign a PGlite-backed Drizzle instance *before* importing the app. `tests/fake-espn.ts` installs a fake `fetch` that serves payloads shaped like the real ones, so the **real parsing code runs**. Its `FakeState` toggles scenarios (`phase` pre/final, `mmaMoneyline`, `fightStats`, `failSummary`, `leanGame`, `extraEdgeGame`, a scripted `llm`). `tests/helpers.ts` builds `GameInfo` / bout fixtures.

**Manual / visual run against the fake feed:** `NODE_OPTIONS="--import tsx --import ./tests/preload-fake-espn.ts" next start` — then `echo final > /tmp/fake-phase` to finish the games, `touch /tmp/fake-lean` for a lean, `touch /tmp/fake-extra` for a later new play. Needs `DATABASE_URL`.

**Checking UI behaviour without a browser** (scratch work — don't commit it; the repo has no component tests). Used to verify the 5.2.0 – 5.5.1 screens (for 5.5.0: 27 checks on the Roster against the real `GET /api/agents` payload — 23 fail against the old view; for 5.5.1: 15 checks on the copy button — copy works, copy blocked → the selected box, server error, offline, recovery — 4 fail when the fallback is removed):
1. In a throwaway test, build the scenario on PGlite + fake ESPN and write the real `GET /api/runs` JSON to a file.
2. Bundle the component: `npx esbuild src/components/<file>.tsx --bundle --platform=node --format=cjs --jsx=automatic --external:react --external:react-dom --external:react/jsx-runtime --outfile=/tmp/x.cjs`.
3. In a scratch folder `npm i jsdom`; render with `react-dom/client` inside `React.act`, click with `dispatchEvent(new window.MouseEvent("click", { bubbles: true }))`, and assert on `document.body.textContent`.
4. Run the same checks against the **old** file (`git show HEAD:<path>`) to prove they can fail.

This sees text and structure — **not** layout or colour. Look at the deployed page on a phone for that. Two lessons: `textContent` runs adjacent elements together ("no bet" + "right" → `no betright`), so count chips with a DOM query (`querySelectorAll("span")` filtered by exact text) instead of a regex across element boundaries; and a component that fetches needs `globalThis.fetch` mocked (serve the real dumped payloads, not invented ones). The 5.5.0 check also caught a real bug that no unit test had: a win % rounded to one decimal in the API (58.49 → 58.5) was then rounded again on screen (→ "59%"); the API now keeps four decimals. Under Node 22 the global `navigator` is read-only: replace it with `Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true })`, because a plain assignment silently does nothing and a clipboard mock never reaches the component.

**Keeping the integration tests deterministic.** Three things made one full-suite run fail once (K-17): (1) the slate loader has **wall-clock budgets** (16 s in a run) — on a machine that stalls it stops enriching and games get *passed*, so nothing is released; (2) the fake feed's kick-offs are **fixed clock times** (NBA 23:30Z, MMA 17:00Z), so whether a bet is old enough to grade depends on the time of day — move `start_time` into the past for bets *and* forecasts (`runThenFinish`); (3) any test that flips `state.phase = "final"` must put it back in a `finally` (the `afterGames` wrapper) — a single failed assertion otherwise strands the feed on "final" and breaks every later test that assumes "pre" (it took seven down). Asserting "a slate loaded in full" with a clear message beats failing confusingly further on.

**Prove a test can fail.** After writing a test, break the code on purpose (a *mutation*) and confirm the test goes red, then restore the file byte-for-byte and re-run. It has paid for itself: the daylight-saving test for `dailyDates` passed against the very bug it claimed to guard, because the instants I picked are ones where 24-hour steps happen to work (the real failures are 00:30 on the 25-hour day and 23:30 the evening before the 23-hour day). Security checks deserve the same: flip "no secret ⇒ off" to "no secret ⇒ allowed" and the auth test must fail. For 5.5.0 twelve breakages were each caught: credit the current playbook ignoring the stamp; don't restart the record; stop clamping stored settings; drop the 7-day rule; sum surcharges instead of taking the largest; forget to hand the settings to selection / to the team model; stop crediting voids; stop stamping picks; ignore MMA's lift, RISK's ceilings and HISTORIAN's thresholds. For 5.5.1 eight breakages of the export were each caught: a +150 win paid like a favourite; leans leaking into the record; the engine filter ignored; a workspace id in the output; duplicate wagers counted twice; a coin-flip break-even benchmark; keeping the oldest rows when the list is cut; the route ignoring `?engine`. (One unit-level gap this found in my own work in 5.5.0: nothing proved the *pipeline* read the stored settings — the wiring tests in `playbooks.pipeline.test.ts` exist because of that.)

**What to add when you change…**

| You changed | Add / update |
|---|---|
| pricing, gates, sizing | `team-model` / `selection` / `edge` tests |
| a market or category | `markets`, `mma-picks` (incl. cluster parity), `grading`, and a grading case in the integration test |
| ledger / re-run behaviour | integration tests ("re-running…", "duplicates do not use up…", "Log, not the Ledger") |
| the Ledger/Log screens or their rules | `ledger.test.ts` + the "Ledger/Log split the UI draws…" integration test; then render-check the component (below) |
| the daily job, its endpoint or `vercel.json` | `daily-job.test.ts` (it mutation-tests well: break the secret check, the admin check, or the date maths and a test must fail) |
| forecasts or the Scoreboard | `forecast.test.ts` (maths) · `forecastTeam` / `forecastBout` tests · the `forecast:` integration tests; then render-check `forecast-panel` / `scoreboard-view` |
| an agent's prompt, spec or ladder (`roster.ts`) or the thresholds in `playbook.ts` | `playbook.test.ts` (it fails if a spec disagrees with the engine's constants, or a rung is not stricter, or changes nothing the engine reads) |
| the playbook lifecycle (start / hand-tune / reset / restore / credit / automatic step) | `playbooks.integration.test.ts` |
| a new setting an agent's ladder can move | the setting in `PlaybookParams` + `cleanParams` bounds + `knobsFrom`, **and** a test in `playbooks.pipeline.test.ts` that proves it changes the card |
| the schema | `schema-upgrade.test.ts` |
| an API field | the integration test that reads it **and** `components/types.ts` |

Everything above ran against **fake** ESPN. The live feed (unofficial, can change or block) is only checkable on the deployed site via `/api/diag`.

---

## 16. Deploy and operations

**Application hosting:** GitHub `main` → Vercel + Neon Postgres. `vercel.json` retains the once-a-day `/api/cron/daily` schedule at 14:00 UTC. Render is a documented long-lived alternative, but the repository ZIP inbox and Vercel ignored-build filter are Vercel-specific.

**Current GitHub upload flow:** `.github/workflows/unpack-update.yml` is installed and active; `uploads/.gitkeep` exists. The replacement workflow consumes a root `NEONSLIP_DELETE.txt` manifest, validates every archive and deletion target before applying anything, extracts complete repo-relative files, removes successful ZIPs, and commits the result. The repository-organization ZIP was successfully extracted at commit `5346bb297b928cfe8b2b186d73403b2085eb5bfd`; its commit patch confirms 23 obsolete root scripts deleted and the documentation structure added.

**Push identity:** the replacement workflow requires a fine-grained PAT stored as the `NEONSLIP_GITHUB_TOKEN` repository Actions secret. Limit it to this repository and grant Contents: Read and write. The workflow uses it for checkout / push so GitHub records a normal authenticated push for connected integrations; the commit author is the GitHub actor who uploaded the ZIP / started the run, so Vercel can apply Git-author access checks. Never put the token in source, logs, docs or an update ZIP.

**Archive contract:** the ZIP has no wrapper directory; files are rooted at exact repository paths (`src/...`, `HANDOFF.md`, `docs/...`). For deletions, `NEONSLIP_DELETE.txt` has one repo-relative file path per line; blank lines and lines beginning with `#` are ignored. The manifest is consumed, not extracted. Reject unsafe paths, duplicates, symlinks, special files, secret paths, protected workflow files, uploads, dependencies, build output and untracked / missing deletion targets. Any validation failure leaves the ZIP in the inbox and applies no payload.

**Vercel build suppression:** Vercel rejected the first inline `ignoreCommand` because its 424-character value exceeded the 256-character schema limit. The correction stores the path comparison in `scripts/vercel-ignore-build.sh`; `vercel.json` uses `bash scripts/vercel-ignore-build.sh` (35 characters) and preserves the daily cron. Exit code 0 skips a build; exit code 1 proceeds. Upload-only, documentation-only and workflow-only changes are intended to skip. Changes under `src/`, `public/`, package / lock files, Next / TypeScript / CSS / lint / Drizzle configuration, `vercel.json` or the helper script proceed to build. If `HEAD^` or the Git diff cannot be resolved, the helper fails open (build). **The owner confirmed that the corrected Vercel deployment passed**, demonstrating Vercel accepted and deployed the configuration. Live verification of both docs/upload-only skip and application-change build remains pending.

**Owner setup:** the deletion-capable workflow and `NEONSLIP_GITHUB_TOKEN` secret are installed; the organization and Vercel correction packages have been extracted. The owner confirmed the corrected Vercel deployment passed. Routine deliveries now require only uploading one ZIP into `uploads/` from the phone. The remaining infrastructure verification is the live docs-only skip / app-change build pair. See [`docs/operations/OWNER_GUIDE.md`](docs/operations/OWNER_GUIDE.md), [`docs/operations/UPDATE_PROCESS.md`](docs/operations/UPDATE_PROCESS.md), and [`docs/operations/SESSION_RECORDS.md`](docs/operations/SESSION_RECORDS.md).

**No GitHub Pages workflow:** NEONSLIP is a Next.js server application with API routes and deploys through Vercel. A `pages.yml` workflow is neither needed nor appropriate.

**First-time / fresh database:** set `DATABASE_URL` (Neon pooled string), deploy, open `/api/setup` once. The app also self-bootstraps on first use, so this is mainly a check.

**Environment variables**

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | **yes at runtime** (not for `next build`) | pool max 4 |
| `ADMIN_OWNER_ID` | optional | owner's workspace id; enables reviewer prompt edit/reset/restore and Scoreboard run-now control |
| `CRON_SECRET` | optional — **switches on the daily job** | random alphanumeric string, 16+ characters; sent as Bearer token; unset ⇒ cron returns 503; redeploy after changing |
| `PLAYBOOK_AUTO` | optional | `off` stops automatic ladder steps; default is on; new deployment required after changing on Vercel |
| `OPENROUTER_API_KEY` · `OPENROUTER_MODEL` | optional | default model `nvidia/nemotron-3-super-120b-a12b:free` |
| `GEMINI_API_KEY` · `GEMINI_MODEL` | optional | default `gemini-2.5-flash` |
| `XAI_API_KEY` · `GROK_MODEL` | optional | default `grok-3-mini` |
| `OLLAMA_BASE_URL` · `OLLAMA_MODEL` | optional | default `llama3.1` (local daemon) |
| `VERCEL`, `VERCEL_REGION`, `AWS_LAMBDA_FUNCTION_NAME` | host-set | presence ⇒ pipeline runs inline |

**Verify a deployment:** open `/api/version`, `/api/health`, and `/api/diag`. `/api/version` proves the running release marker and feature set; `/api/health` checks the service; `/api/diag` reports database / ESPN / MMA / LLM diagnostics. Verify the Scoreboard heartbeat when the daily job is enabled. A green Actions run is not proof of a live Vercel deployment.

**Limits:** Vercel Hobby functions time out (the code assumes 60 s); ESPN is an unofficial public API and can change or block; MMA markets are often model-priced rather than sportsbook-priced.
---
## 17. Where we left off

**Current infrastructure state (2026-12-12):** The last owner-confirmed Vercel pass is v5.9.1. The owner-provided Vercel log identified the v5.10.0 source only by commit prefix `3a5322a`; the full SHA could not be resolved because sandbox Git transport is blocked and the public raw handoff returned stale v5.9.1 documentation. The source used for this task was reconstructed from the saved base archive plus the ordered v5.10.0–v5.10.4 packages. This is a best-available source reconstruction, not an independent claim that those packages are already on current public `main`. v5.10.0 failed TypeScript at the Drizzle Shadow Lab insert; v5.10.1 added the Date-only insert / narrow aggregate fix; v5.10.2 hid carried references in the Prediction Ledger; v5.10.3 added daily W–L / NET suggested units and Strict shadow replay. v5.10.4 carries forward the v5.10.3 changed-file set and adds a collapsed-by-default War Room commissioner summary; v5.10.5 carries forward that package and adds the Ledger-side per-run disclosure. No post-v5.9.1 Actions / Vercel deployment is owner-confirmed in the current context. The upload workflow and `NEONSLIP_GITHUB_TOKEN` secret are recorded as installed; ordinary ZIPs must not include workflows.

**Current application notes (v5.10.6 candidate):**

- The commissioner panel directly above the War Room pick cards is a native keyboard-accessible `<details>` disclosure, closed by default. Its visible summary shows newly released positive-unit play count and newly risked units (e.g. `4 PLAYS · 2.5u RISKED`). Carried rows do not inflate the summary. A repeat-only card reports no new plays / zero new risk.
- Expanding the panel reveals the exact existing commissioner headline / memo, total exposure and probability details, repeat references, slate funnel and near-miss / data-gap warnings. Pick cards, controls and the Agent Transcript are not hidden. The helper returns new summary values and never mutates input predictions. This is presentation-only.
- v5.10.3 daily W–L / NET suggested-stake units, Ledger carried-reference hiding, Strict / Standard / Loose no-stake shadow replay, v5.10.1 Drizzle typing correction and v5.10.0 privacy-isolated Shadow Lab are carried forward in the same self-contained package because their successful main extraction / deployment has not been independently confirmed.
- v5.10.5 adds a second rendering of the commissioner summary to the Prediction Ledger. Inside each expanded slate-date group, each independent run has a native `<details>` disclosure immediately above its own pick table. The collapsed label shows only that run's new positive-unit plays and newly risked units; expanding shows the same run's headline / memo, exposure and average model probability where available, earlier standing picks, slate funnel, data gaps and near-miss / risk notes.
- The disclosure is per run, not per date-wide merge. A date with multiple runs retains a separate summary attached to each run. Prediction rows and controls stay outside the disclosure. The Log and War Room behavior are unchanged.
- v5.10.6 changes only the Prediction Ledger disclosure chrome to the neutral dark / gray palette used by the Agent Transcript: dark surface, subtle gray border, muted gray chevron and gray memo marker. This avoids using the magenta alert color for a neutral expand / collapse control. Cyan standing-pick references and amber risk notes retain their semantic colors; the separate War Room disclosure remains unchanged.
- No API, DB schema, migrations, engine probability, candidate selection, discipline gates, staking, grading or playbook behavior changes in v5.10.5. Engine v6, prompt v6 and playbook v6 remain unchanged.
- Focused test / syntax / archive validation results and the exact manifest are in `docs/operations/LAST_DELIVERY.json`. Full application typecheck, full test suite, PGlite / Drizzle integration, Next production build and ESLint remain separate acceptance checks. Actions extraction, Vercel and live phone review are pending.

**Previous application release candidate (v5.7.0):** Tonight's Board retains saved two-way pregame moneylines, the Ledger groups independent runs by slate date without merging records, and the Log labels carried prior picks as references. This version is part of the current public-main source baseline used for v5.8.0. The v5.8.0 package extends this with full-market snapshots and the single-open-date accordion.

**Application/product context carried forward from v5.5.1 (last detailed owner-provided evidence dated 2026-12-03):** The v5.5.1 application release added **a one-tap export of the Ledger**:
- `GET /api/ledger/export` (public, read-only, plain text; `?engine=` · `?limit=` · `?agents=1` — §12) and a **copy this ledger as text** button under the Ledger's stats (`ledger-export.tsx`, §14). The text is the Ledger tab's record **against what the prices taken needed to break even** — the same z-test as the bucket gate and the agents' standing — overall and by sport, market, price (posted vs model), source and engine, followed by one CSV row per graded pick. It counts exactly as the Ledger tab does (leans out; pending and voids counted, not scored; a test pins its profit formula to the screen's source), covers **every** graded pick in the database rather than the tab's latest 50 productive runs (K-26), and never contains a workspace id.
- Logic is pure (`src/lib/ledger-export.ts`); 18 new tests (275 total, 21 files); the button was exercised in a simulated browser including the iPhone case where copying is blocked. Nothing about how picks are made changed.

**First real evidence from the owner's Scoreboard** (the owner pasted `/api/scoreboard`, read at 2026-12-03 22:32 UTC): 76 graded forecasts, Nov 27 – Dec 2 (NBA 30 · NCAAB 22 · NHL 19 · NCAAF 5), all from cards the owner ran by hand.
- Brier 0.2248 (model) vs 0.2254 (market): edge +0.0006 ± 0.0016 → **"no clear difference"** (t ≈ 0.4). At that gap about **2,300 games** would be needed to confirm it (K-27). Our probability sat 0–2.1 pts above the market's on the favourite in 10 of the last 12 games (mean +1.1): the "predictions" are the market's numbers lightly shaded — as designed.
- Hit rate 59.2 % vs the market favourite's 57.9 % on the same games (not skill: we back the favourite). We claimed 68.4 % and won 59.2 % (z ≈ −1.8) but the market's favourites fell equally short (NBA 53 % vs 50 %): a small-sample stretch, not a model finding.
- **The daily job had not run**: `pending: 0` and `lastForecastAt` 2026-12-03T00:10Z (7:10 pm ET on Dec 2) when read at 5:32 pm ET on Dec 3 — a 14:00 UTC run would have left today's and tomorrow's games pending. Inference (the owner's Vercel isn't visible): `CRON_SECRET` not set or not redeployed (roadmap #1, K-18); a run that failed (K-20) would look the same. The Vercel cron log or the Scoreboard's *run the daily job now* result tells them apart.

**The owner's design question, and my answer (no code yet):** should predictions, probabilities and props for every game be automatic instead of user-selected? — **Forecasts / probabilities for every game: yes**; they already exist once the daily job is on, and what is missing is a screen (roadmap #19, the "Today board" — **awaiting the owner's go-ahead**). **A bet on every game: no** — vig is about 4.5 % at −110, so a forced card guarantees paying it and most games should say "no bet". **An automatic daily card:** possible, but it reverses a §20 rule (a scheduled job that releases picks), the hosted function has a 60 s limit (it would have to be split by sport), and it should wait for **Ledger evidence** (record vs break-even — now exportable); the Scoreboard cannot settle it for months. **Props: not yet** — the free feed has no posted lines, so only unvalidated model lines exist.

**Owner's next steps:** (1) set `CRON_SECRET`, redeploy, tap *run the daily job now*; (2) tap **copy this ledger as text** (Ledger tab, engine filter "new engine (v5)") and paste it into the next chat, so the released plays can be read against break-even; (3) say yes or no to the Today board.

**Not verified (v5.5.1):** the export against the live database (only PGlite); the button on a real phone (simulated browser only); anything on real Vercel or ESPN.

**Carried over from v5.5.0 (deployed 2026-11-30 — the owner has not yet reported on it):**
- *What happened on its first request:* every agent's record was archived as **playbook 1** and playbook **2** started at 0-0 with the new texts; nothing is judged before 20 graded bets and nothing can step up before 40 graded bets *and* 7 days — expect weeks. Pending picks from before are credited to playbook 1 when graded. To confirm: `/api/version` reports `5.5.x` with `versionedPlaybooks`, and the Roster shows `playbook #2` on all 17 agents (8 *deterministic*, 9 *LLM reviewer*).
- *Defaults I chose without the owner* (change on request): judging thresholds 20 / 40 graded and z −1.0 / −1.645; at least 7 days on a playbook before it may be replaced; 3 rungs per agent (§7's table); automatic steps **on** by default (`PLAYBOOK_AUTO=off` to stop them); hand-tuning a *deterministic* agent's text is **refused**; there is **no automatic revert** (a revert loosens, which needs the owner's OK) — *run this playbook again* is the owner's tool.
- *Not verified (historical v5.5.0 note; current v5.9.0 changes add aggregate agent activity and explicit reviewer-call states):* the current Roster UI in a production browser or on a phone; a live LLM provider actually following reviewer prompts; **whether the playbook ladders improve results** — live prospective evidence is still insufficient. The v5.10.0 candidate adds shadow grading, but no production shadow sample exists until it is deployed and games settle (K-22 / K-23).

**What's next (owner's call, §19):** switch on the daily job (#1); read the released plays against break-even from the export; decide on the Today board (#19); watch the Roster header (#14).


---

## 18. Known issues and tech debt

Severity: **Medium** = user-visible inconsistency or unfinished work · **Low** = hygiene / minor · **Decision** = needs the owner · **Info/Risk** = awareness.

| ID | Sev | Issue and evidence | Suggested fix |
|---|---|---|---|
| **K-02** | **Resolved (2026-12-09)** | **23 obsolete root one-shot patch/fix scripts** from 2026-10-06 were unreferenced by the application; a scratch-copy audit found 5 could still damage current code if run. The organization ZIP extraction commit `5346bb2` deleted all 23; the commit patch lists each deletion. No application source file imported them. | Keep them deleted. Do not recreate one-shot patch/fix scripts. |
| **K-04** | Low | **Lint is red: 4 errors + 1 warning**, all UI. `app-shell.tsx:75` (`react-hooks/refs` — `activeIdRef` is assigned during render and **never read**; delete lines 74–75), `:79`, `:227`, `:228` (`react-hooks/set-state-in-effect`), `layout.tsx:17` (custom Google Font link). `runs-view.tsx` has three `eslint-disable react-hooks/exhaustive-deps`. `next build` does not lint, so deploys aren't blocked. | Delete the dead ref; restructure the effects (or scope-disable with a reason); move fonts to `next/font`. |
| **K-05** | Low | **No `package-lock.json`** committed; three caret ranges (`lucide-react ^1.48.0`, `@electric-sql/pglite ^0.5.8`, `tsx ^4.23.15`); no `engines`. Installs can drift between deploys. | Generate a lockfile and commit it; add `"engines": {"node": ">=22"}`. |
| **K-07** | **Resolved (2026-12-09)** | The repository-organization extraction at commit `5346bb2` replaced the old duplicated README with a short landing page and links to focused documentation / the Project Bible. The updated README is present in the public-main baseline used for this package. | Keep implementation details in `docs/` and `PROJECT_BIBLE.md`; do not recreate the old duplicated sections. |
| **K-08** | Low | **Dead public-feed chain**: `togglePublic()` in `runs-view.tsx` is never called (and `publishing`, `Globe`, `Lock` are unused); `GET /api/runs/public` is never fetched; the `is_public` column feeds only that endpoint. | Remove, or finish and wire it (owner's call). |
| **K-09** | Decision | **Unauthenticated, unthrottled endpoints** that cost compute/money: `POST /api/runs` (uses *server* LLM keys if set), `POST /api/grade`, `GET /api/setup`, `GET /api/diag` (echoes DB error text + last upstream request). Acceptable for a private deployment. | Before sharing widely: rate limits, an optional access code, trim `/api/diag` output. |
| **K-10** | Low | `gradePending()` has no concurrency guard (the per-row `UPDATE` has no `outcome = 'pending'` predicate). In a harness test two overlapping calls both reported `graded: 3` (6 for 3 picks); agent ratings were **not** double-credited (absolute writes) in lock-step or staggered runs, but a narrow window remains. | Guard the UPDATE (`... and outcome = 'pending'` + `returning`) and credit only rows actually changed. |
| **K-11** | Low | **Vestigial per-owner agent rosters**: the pipeline, ratings and admin edits only use `house`; `GET/POST /api/setup` and `ensureAgentsSeeded(owner)` can still create unused per-owner rows. | Seed only `house`, drop the per-owner path. |
| **K-12** | Info | **Template leftovers**: `package.json` name is `nextjs-postgresql-template`; the DB handle lives on `globalThis.__arenaNextJsPostgresqlDb` (**the tests depend on that exact key**); both `drizzle.config.json` and `drizzle.config.ts` exist. | Rename only together with the test harness; keep one drizzle config. |
| **K-13** | Info | **Three cluster definitions** that must agree: `clusterOf` (`team-model.ts`), `CLUSTER_OF` (`mma-picks.ts`), `clusterFor` (`candidate.ts`, used on stored picks). Guarded by a parity test in `mma-picks.test.ts`. | Consolidate into `clusterFor` when next touching markets. |
| **K-14** | Risk | **ESPN is unofficial** (shape changes / blocking possible); MMA has no sportsbook prices; no NHL goalie data; thin college injuries. Everything was tested against a fake feed. | Watch `/api/diag`; keep parsers defensive; never invent data when a fetch fails (the engine passes the game instead). |
| **K-15** | Info | **No automated application test CI yet.** The ZIP workflow validates and extracts complete files and explicit deletions, but it does not run the ~105-second application test suite or typechecks. The Vercel ignore/build helper only decides whether a deployment build should run; it is not a test runner. The daily forecast cron is separate and still depends on `CRON_SECRET` / live verification (K-18). Ordinary wager grading still requires the owner to tap "sync & grade". | Add a separate test-CI workflow after K-05 (lockfile) is resolved; see §19. |
| **K-16** | Low | **A failed run blanks the War Room for its date + sports.** `cardForDate` (`app-shell.tsx`) takes the newest run for the date regardless of status, and the slip / pass panels render only for `completed`. Rendering the real `WarRoom` with a failed run as the card shows no slip, no pass panel and no failure message — the earlier good card is hidden until another run succeeds (same for a run stuck in `running`). *Found while verifying 5.2.0; pre-existing, not caused by it.* | Prefer the newest *completed* run for the slot and show a small "last run failed" note — the owner decides. |
| **K-17** | Low | **The integration tests are sensitive to the machine's speed and clock.** The slate loader has wall-clock budgets (16 s in a run; enrichment stops at the deadline, so on a stalled machine games lose their injury data and are *passed*), and the fake feed's kick-offs are fixed clock times (NBA 23:30Z, MMA 17:00Z), so whether a bet is old enough to grade depends on the time of day. One full-suite run once failed 7 tests (a `/api/grade` test, then every later test that assumes the feed is "pre"); it did **not** reproduce in 8 later full runs, with CPU load, or under stress. The suspected cause is unproven. Mitigated in 5.3.0: the feed is always restored in a `finally` (`afterGames`), start times are moved into the past, and a slate that did not load in full fails with a clear message. | Make the loader budget injectable in tests (e.g. an env var) so a slow machine cannot degrade the slate; keep the mitigations. |
| **K-18** | Medium (still open) | **Forecasts — and so the Scoreboard — exist only for slates that were run.** 5.4.0 adds the daily job, but it is **off until the owner sets `CRON_SECRET` and redeploys** (§16). **Evidence 2026-12-03:** the owner's `/api/scoreboard` showed `pending: 0` and `lastForecastAt` at 7:10 pm ET the evening before, so nothing had been written by the 14:00 UTC schedule (§17). Until then the sample grows only as fast as the owner runs the cluster and taps sync & grade. | Owner: switch the job on (roadmap #1). |
| **K-19** | Info | **Forecast limits (by design, for now):** a team game needs a posted **moneyline** (no spread-only forecasts); the MLB forecast does not model starting pitchers (the market prices them; we only nudge ESPN projection, injuries, rest); an MMA bout with no posted line has no market number, so it counts toward our own Brier / hit rate but cannot be compared with the market; history starts at the first run after the upgrade. | Roadmap #3. |
| **K-20** | Low | **The ESPN client swallows failed requests**: `scoreboard()` returns an empty board on any fetch error, so "ESPN is down" and "no games today" look identical to every caller. The daily job only *warns* when ≥ 3 sports all find zero games today; a one-sport outage is invisible (it just looks like an off day). | Let the client report failures (a counter, or throw for a mandatory stage) and have the job list them under `skipped`. |
| **K-21** | Info | **"Stricter" does not mean "a subset of the old card".** A rung never lowers a bar, but picks compete for slots (two per game, a daily unit cap, no contradictory fight picks), so a candidate that was crowded out before can take a slot a stricter rung frees — it still clears every bar. An MMA test shows it (the lifted floor dropped one pick and a lower-ranked method pick took its place). Likewise smaller RISK ceilings can let more, smaller bets fit under the daily cap. | Accept, or add a "no new pick may appear" rule to selection (owner's call — it would also change today's behaviour). |
| **K-22** | Risk / Decision | **The thresholds and rung sizes are reasoned, not calibrated.** 20 / 40 graded, z −1.0 / −1.645, 7 days, +0.3 pt per rung… were chosen so that a step needs real evidence, not fitted to data (none exists yet). The 17 agents back **overlapping picks**, so one bad run can make several slack at once (the *largest* surcharge applies, not the sum, which limits compounding; still, one run can tighten the card on several fronts). A rung stays until the owner restores an earlier playbook — there is deliberately no automatic relaxation. | Watch the Roster header for the first weeks; `PLAYBOOK_AUTO=off` is the brake. Later: a damper for correlated steps, or a re-check that proposes (never applies) a relaxation. |
| **K-23** | **Partially resolved (2026-12-09)** | Reviewer W–L attribution was previously overstated; v5.9.0 corrected KEEP-only backing and added participation telemetry. v5.10.0 now captures prospective reviewer TRIM / VETO outcomes and no-stake Standard / Loose comparisons in `shadow_evaluations`; veto win/loss counts are restricted to applied vetoes on candidates in the initial card, and trim Brier includes only confirmed applied non-zero trims. **Residual:** no production shadow sample exists until v5.10.3 is deployed and games settle; the candidate now captures Strict as a third no-stake variant alongside the original Standard / Loose comparison; v5.10.0 build was blocked by the timestamp type error repaired in the included v5.10.1 correction. Trim Brier includes only confirmed applied non-zero trims and is a one-review-at-a-time diagnostic, not proof of causal impact; CLV and robust per-sport / market comparisons still require enough immutable book-priced observations. Shadow data does not affect live strategy automatically. | Roadmap #16; see `docs/architecture/SHADOW_EVALUATION.md`. |
| **K-24** | Low | **Playbook bookkeeping edge cases.** (a) The archive row is written *before* the guarded update; a crash between them could leave a stale archive row for the playbook that is still current — the Roster hides history rows numbered ≥ the current one and grading treats a stamp ≥ the current number as current, so nothing is double-counted. (b) A late result lands on an archived playbook's record but does not change its `rating_end`. (c) `agents.improvements` keeps the last 12 log entries; `agent_playbooks` keeps everything. (d) Visitors' vestigial per-owner rosters (K-11) get playbook rows too. | Fine as is; revisit with K-11. |
| **K-25** | Info | **The Roster was checked in a simulated DOM only.** Deterministic specs use `σ`, `≤`, `−`, `—` and `×`; the card grew a block (playbook strip, ladder line, history). Layout, wrapping and colour on a phone are unseen. | Look at it on a phone after the upload. |
| **K-26** | Low | **The Ledger export is not the Ledger screen.** It covers **every** graded pick in the database; the Ledger tab shows only the latest 50 productive runs — so the two agree until more than 50 such runs exist, then the export has more (its first lines say so). It lists at most 1,500 rows by default (`?limit=`, max 5,000; the summary always covers all) — about 110 bytes a row, so 500 picks is roughly 55 KB, which is long for a chat message. Units P/L assumes every pick was bet at its suggested stake and price; for model-priced picks that is hypothetical. Where a browser blocks clipboard access the button falls back to a select-and-copy box (simulated browser only — never seen on a real phone). | Fine as is; look at it on a phone. |
| **K-27** | Info | **The Scoreboard cannot validate a market-anchored model quickly.** Our number is the market's plus a nudge of about a point, so "no clear difference" is the expected steady state: at the 2026-12-03 gap (0.0006 Brier, noise 0.0016) about 2,300 games would be needed to confirm even that. Read the Scoreboard mainly to catch a *harmful* nudge; judge whether the released **plays** are worth following by the Ledger's record against what their prices needed (now exportable). | Don't use "wait for the Scoreboard" as the gate for an automatic card. |
| **K-28** | Info / operational — partially resolved | **ZIP extraction and Vercel configuration deployment are working.** The organization package was extracted, the 23 obsolete scripts were removed, and the first Vercel attempt exposed the 256-character `ignoreCommand` limit. The helper-script correction was extracted in commit `2d60d7d`; the owner confirmed that its Vercel deployment passed. The filter has not yet been independently observed skipping a docs/upload-only commit and building an application-change commit. | Verify both live path-filter outcomes separately. Keep the helper fail-open if Git history or diff evaluation is unavailable. |
| **K-31** | Info / data limitation | **Historical market lines are not retroactive; capture now has two paths.** v5.8.1 saves pregame sportsbook + combat snapshots from both `/api/slate` and the daily job. Games first seen after kickoff still cannot supply missing historical spread, total, team-total, round or finish prices. A database write failure is logged but cannot guarantee preservation through kickoff. | Keep the UI honest. After deployment, verify the daily job / War Room capture paths both write rows, then compare the same event after kickoff and final. Never backfill from live prices. |

**Resolved:** K-01 Ledger/Log UI · K-03 exposure vs headline · K-06 release bump — all in 5.2.0 (2026-11-24). *IDs are never reused.*

**Not verified in the session that wrote this file (5.5.0 additions: a real LLM on the new reviewer prompts, an agent really stepping up on real data, the Roster in a browser):** the live deployment and live ESPN (the sandbox could not reach them); how screens look in a browser or on a phone (the Ledger/Log screens were checked from real data in a simulated DOM — text and structure only; other UI statements come from reading the code); real LLM providers (tests use a scripted fake); whether `ADMIN_OWNER_ID` / server LLM keys are set; behaviour of a very large slate within Vercel's 60 s limit; forecasts and the Scoreboard against **real** ESPN data (only the fake feed was available).

---

## 19. Roadmap

> **Repository / deployment status (2026-12-12):** the deletion-capable upload workflow and token secret are active. Commit `5346bb2` confirms the organization package was extracted and the 23 obsolete root scripts were deleted. Commit `2d60d7d` applied the short Vercel helper; the owner confirmed the corrected Vercel deployment passed. K-28 remains partially open only for live confirmation that upload/docs-only commits skip and app/build-input changes build. These are repository operations, not an application release.

*Reconstructed from the repo — what was in flight, what the app still needs to learn, and the issues above. **Only the owner sets product priorities**; confirm them at the start of a session. Items marked (proposed) are suggestions, not commitments.*

### Now — turn the forecasts into evidence
0. ~~**Strategy pipeline integrity + agent accountability (v5.9.0).**~~ **Implemented in this candidate:** slate-wide sampled injury coverage; an explicit unknown-report guardrail; real side-price-only spread / total markets; honest total-direction confirmation diagnostics; reviewer `KEEP`-only backing attribution; per-run privacy-safe agent activity telemetry with fixed public notes; and playbook reevaluation even when no wager is pending. Standard / Strict thresholds and the no-forced-picks invariant are unchanged. Verify Actions, Vercel, live diagnostics and Roster behaviour after upload.
1. **Switch on the daily job** (built in 5.4.0; **owner action** — §16/§17; last recorded evidence on 2026-12-03 showed it had not run). Add `CRON_SECRET`, redeploy, tap *run the daily job now*, and watch the Scoreboard's `latest forecast` chip. The daily job now also captures pregame sportsbook / combat snapshots; the Scoreboard needs 30+ games *with a market price* per sport before the paired verdict is meaningful, and (K-27) far more to say whether we beat the market. Related open items: K-10 (grade guard) and K-20 (per-sport ESPN outages are invisible).
2. **Read it, then decide** (proposed). Once a sport has enough games the verdict tells us what to do. *Beats the market* → keep going and look at calibration per sport. *No clear difference / trails* → the nudges (ESPN projection, injuries, rest) are not adding value: shrink or drop them, which also stops us staking on noise. Either way, fix what calibration shows (per-sport shrinkage).
3. **Close the forecast gaps** (proposed, K-19): spread-only games (derive a win probability from the spread), MLB starting pitchers and NHL goalies (the market prices them; our nudges don't), and closing-line value (a second price near game time — the strongest evidence of real edge; limited by what ESPN exposes).

### Next — reliability and product hygiene
4. ~~Delete the 23 stale scripts (K-02).~~ **Completed in commit `5346bb2` on 2026-12-09.** The deletion manifest was applied; the commit patch confirms all 23 root scripts were removed.
5. Get lint to green (K-04); commit a lockfile + `engines` (K-05).
6. ~~Clean the README (K-07).~~ **Completed in the repository-organization extraction at `5346bb2` on 2026-12-09.** Separately decide whether to remove or finish the public-feed chain (K-08).
7. K-16 — don't let a failed run blank the War Room (needs a small owner decision on what to show).
8. K-17 — make the integration tests immune to a slow machine.
9. (proposed) **Application test CI**: a GitHub Actions workflow running `npm ci`, `npm test`, `npm run typecheck:tests`, `npx next build` on app-source pushes — this is the only practical automatic test safety net for a phone-only maintainer. Needs K-05 first. The ZIP extraction workflow is not test CI.

*Done in 5.2.0:* the Ledger / Log UI, the exposure reconciliation. *Done in 5.3.0:* a forecast for every priced game, the Scoreboard, forecast grading. *Done in 5.4.0:* the daily forecast + grade job and its admin "run now" button (K-18 owner activation still needs checking). *Done in 5.5.0:* honest agent prompts and specs, versioned playbooks with a clean record each, slacking detection and the stricter-only ladder (§7). *Repository-organization package:* structured project docs, Project Bible, README cleanup and removal of obsolete patch scripts (extracted at `5346bb2`).

### Later — product and engine (all proposed; need the owner's say)
10. **Bar report for bets**: realised win rate vs `modelProb` per bucket and *plays vs leans* ROI, so the owner can see with data whether the bar is too high or too low (the Scoreboard now covers forecasts; bets still need their own view).
11. **Hardening before wider sharing** (K-09).
12. **Data gaps** — college injuries, MMA moneylines — limited by the free feed; anything paid is a product decision.
13. Consolidate cluster definitions (K-13) and drop vestigial rosters (K-11).

14. **Watch the ladders** (owner action, no code change needed): every week or two open the Roster — the header counts slacking / slipping agents, each card says why. If several agents step up together after one bad stretch, that is K-22 showing itself: restore (*run this playbook again*) or set `PLAYBOOK_AUTO=off`.
15. (proposed) **An owner editor for the deterministic agents' settings** (tilt, vig limit, ceilings, floors) inside the same stricter-only bounds, so the owner can tune a scout without code. Needs the owner's say on how much control.
16. ~~**Measure counterfactual decisions (v5.10.0).**~~ Implemented in the v5.10.0–v5.10.3 candidate chain: immutable no-stake Strict / Standard / Loose replay from the same pre-review slate / ledger snapshot; valid reviewer TRIM / VETO outcome capture; identical team / MMA settlement helpers; applied-veto eligibility tied to the initial card; book-price-only hypothetical yield; aggregate-only Roster surface. **Next:** collect settled production observations and assess samples / Brier / price-based return / sport and market differences. Shadow results never tune the live engine automatically. K-23 remains open for evidence accumulation and interpretation.
17. (proposed) **Draft-only LLM suggestions for a reviewer's prompt**, shown to the owner to accept or ignore — never applied by themselves (§20 still stands). Only worth building once step 16 gives it something to learn from.
18. (proposed) **A damper for correlated steps** (K-22): e.g. at most one agent steps per day, or a cooldown across agents that back the same picks.

19. (proposed, **awaiting the owner's go-ahead**) **A "Today board"** — an auto-populated first screen, no selection: every game today and tomorrow across all sports, with the market's probability, our probability (the nudge), the edge, a one-line reason and a plain label (BET / LEAN / no bet), fed by the daily job's `forecasts` rows; expand a game for every priced market's probability. It must show the market's number beside ours so it doesn't read as an independent forecast (§17), and it is empty until the daily job runs (#1). Also a Scoreboard line saying whether the daily job ran today.
20. (proposed) **Read the released plays against break-even** from `/api/ledger/export` (owner pastes it; the summary already does the z-test) and decide from that whether an automatic daily card is worth building (it would reverse a §20 rule and need splitting by sport for the 60 s limit).

### Decisions waiting on the owner
- Build the **Today board** (#19)?
- An **automatic daily card**: not before the Ledger evidence (#20) — or do you want it sooner, labelled as unattended?
- Leave **`PLAYBOOK_AUTO` on** (default), or run with it off for the first weeks and only watch?
- When an agent is at the top of its ladder and still slacking, the app only says so. Is that what you want, or should it also pause that agent's picks?
- Should a long good run ever *relax* a stepped-up agent automatically? Default **no** (rule 2) — you restore by hand.
- Idle runs are now a **toggle inside the Ledger tab** — would you rather they had their own tab?
- After a re-run the exposure figure shows **both** the slate total and the new-vs-on-ledger split — keep that, or show only one?
- Keep or remove the public/community feed code (K-08)?
- Is the site private or shared — how much protection (K-09)?
- Should forecasts also be given for games with only a spread posted (K-19)?
- Product priority: Today board, bet evidence, or reliability work?
---

## 20. Removed on purpose — do not re-add

| Removed | Why |
|---|---|
| A forced ten-pick card / pick quotas | A forced card dilutes win rate. A pass is a valid result. |
| Rating teams from W-L records and betting disagreements with the market | The book is better informed; big gaps were the model being wrong. |
| LLM "self-improvement" that rewrites prompts after 8 graded bets (incl. "force improve") | 8 bets is noise; rewrites piled up into contradictory prompts and changed nothing for deterministic scouts. Replaced by z-test gating (§7) and, since 5.5.0, versioned playbooks whose **only** automatic change is a step up a human-written, stricter-only ladder. **No model rewrites a prompt by itself.** |
| Prompts for agents that no model reads (the scouts and the council were shown as "prompts") and a hand-edit button for them | Editing the text changed only words; their behaviour is their settings. Their text is now a *specification generated from the settings in force*, hand-editing it is refused, and a test ties every spec to the engine's real constants. |
| A playbook change that keeps the old record | A record must belong to the text and settings on the same card. Any change starts a new playbook at 0-0 and archives the old one (nothing is lost). |
| Automatic *loosening* or an automatic revert | Rule 2: nothing automatic may lower a bar. The owner restores an earlier playbook by hand. `cleanParams` also clamps any stored setting to no-looser-than-built-in. |
| LLM-invented player lines (old PROPS behaviour) | An LLM may only *review* existing candidates by id. |
| NRFI / YRFI | Its Poisson model was miscalibrated (it would pick YRFI on nearly every game) and there is no data to price it. (`nrfi` stays in `BetCategory` so old rows grade.) |
| Boxing | Removed from the sports list. |
| The MATCHUP scout | Retired; `ensureAgentsSeeded` deletes stale agent rows. |
| Crediting every council agent on every pick | Ratings moved in lock-step and meant nothing. Agents are now stamped only on picks they backed. |
| Defaulting a missing ±1.5 price to −110 | It manufactured fake edges on exactly the bets staked most. |
| Updating agents by `agentKey` alone | It rewrote every workspace's copy. Edits target the house roster only (test-guarded). |
| Deleting a run that produced nothing | It hung the client. Passes are kept (test-guarded). |
| Treating a forecast as a bet, or a "bet on every game" mode | Most games have no edge and the vig makes betting them a slow, certain loss. Forecasts carry no stake; only the council's card does. |
| A Scoreboard that claims skill from hit rate or a small sample | Favourites win often, and five games prove nothing. It compares with the market on the *same* games, with a margin of error, and says "too early" until 30+. |
| A scheduled job that creates runs or releases picks | It would change the track record behind the owner's back. The daily job only forecasts and grades (test-guarded: "forecasts and NOTHING else"). |

---

## 21. Glossary

- **Play** — a released pick with a suggested stake (`units > 0`). **Lean** — a small positive edge below the bar, **no stake** (`units = 0`), graded separately. **Pass** — a run that releases nothing.
- **Ledger** — the shared record of every released pick. **Log** — the toggle in the Ledger tab for runs that added nothing. **Standing / carried pick** — an earlier pick the council still endorses on a re-run; hidden from the daily-grouped Prediction Ledger and retained as a reference-only row in Log; never re-staked or re-graded.
- **Book price** — a posted sportsbook number. **Model price** — our own number (ESPN has no line); picks state a **price floor**: "play it at X or better".
- **De-vig** — remove the bookmaker's margin from a two-way market to get a fair probability. **EV** — expected value per unit staked at the price on offer. **Kelly** — bet-size fraction from edge and odds; we use **quarter-Kelly**, rounded *down* to 0.25 u. **Unit** — 1 % of a 100-unit bankroll.
- **Discipline** — Strict / Standard / Loose: the volume-vs-quality dial. **Council** — the selection layer (HISTORIAN · COMMISSIONER · RISK). **Scouts** — QUANT · MEDIC · CHRONO · SHARP · PROPS. **Reviewer** — a bounded LLM pass.
- **Bucket** — `sport:category` (MMA promotions share `mma:`), the unit of track-record gating. **Cluster / angle** — correlated bets that count as one (`side`, `total`, MMA `result` / `duration`…).
- **`dedupeKey`** — the identity of a wager (§11). **HOUSE** — the shared workspace id `house`. **Workspace id** — the client-generated bearer id in `localStorage`. **BYO keys** — the visitor's own LLM keys, sent per request.
- **Playbook** — what an agent is running: its text *and* its settings. Any change starts a new playbook with a clean record; the old one is archived. **Deterministic** agent — plain code, its text is a generated spec. **Reviewer** — an agent whose text is the system prompt of a language model. **Standing** — new / on track / slipping / slacking, from a z-test of wins against what the prices taken would break even at. **Ladder / rung** — the three pre-written, ever-stricter playbooks an agent may step up to when it slacks. **Surcharge** — extra EV a pick must clear because an agent that backs it was stepped up (the largest applies). **Knobs** — the settings the engine reads from the roster once per run (`knobsFrom`).
- **v4 / legacy** — the pre-2026-10-19 engine (`engine_version = 4`). **v5** — the market-anchored engine. **DWCS** — Dana White's Contender Series. **Finish handicap** — MMA "spread": −1.5 must win by KO/TKO/submission.
- **Forecast** — our win probability for the side we favour in a game, recorded next to the vig-free market's; a prediction, never a bet. **BET record** — W/L summary of settled positive-unit moneyline Ledger picks, separate from all-game forecasts. **Scoreboard** — the tab that grades every forecast and displays a separate BET record. **Brier score** — the mean squared error of a probability (0 perfect, 0.25 = a coin flip every time, lower is better). **Paired games** — graded forecasts where the market also gave a probability: the fair basis for "do we beat the market?". **Edge (Scoreboard)** — the market's Brier minus ours (positive = we are better). **Calibration** — whether our 60 % calls actually win about 60 %. **Disagreement** — a game where the market favoured the other side. **Daily job** — the once-a-day (or run-by-hand) task that forecasts every upcoming game and grades what has finished; it never creates a run or a pick. **Heartbeat** — the Scoreboard's "latest forecast" time, which shows the daily job is alive.

---

## 22. Changelog and project history

**Reconstructed from git** (every commit is "Add files via upload", so there are no messages to read — dates and files are the evidence):

| Date | What happened |
|---|---|
| 2026-09-26 → 10-12 | **v1–v4 era.** First upload 09-26. LLM-heavy agent cluster with prompt "self-improvement" and a forced card; ESPN slate; BYO keys; `/api/diag`; MMA fighter stats (10-05). 23 one-shot patch scripts accumulate (10-06). |
| 2026-10-19 | **v5.0.0 "Market-Anchored Engine"** — a rewrite: `team-model`, `selection`, `edge`, `health`, `discipline`, `review`, `candidate`, `grading`, `mma-model`, `mma-picks`, the **My Bets** tracker, `scrub`, schema upgrade; README rewritten. |
| 2026-10-20 | The **test suite** and the **fake ESPN** (today's 275 tests grew from this). |
| 2026-10-22 | Tuning (`discipline`, `engine`, `runs/public`). |
| 2026-11-01 | **v5.1.0** — leans, funnel diagnostics, puck-line integrity; UI for leans and the funnel. |
| 2026-11-11 | **Ledger-aware re-runs**; `/api/runs` Ledger/Log windows; the UI half was not done at the time (K-01; finished in 5.2.0). |
| 2026-11-23 | This handoff written. No code changed. Added a Known-issues audit (tests, typecheck, build and lint were run; the 23 patch scripts were dry-run on a scratch copy; the grading race was probed and **not** reproduced as a ratings double-credit). |
| 2026-11-24 | **v5.2.0** — the Ledger / Log UI (K-01), exposure reconciled with the headline (K-03), release bump (K-06). First delivery as a zip; this file is refreshed with every delivery. |
| 2026-11-26 | **v5.3.0** — a forecast for every priced game and the **Scoreboard** (the owner's "predictions for every game, and nearly perfect": the first is built; the second is not achievable, and the Scoreboard measures honestly how close we get — see §10). |
| 2026-12-04 | **v5.5.1** — a one-tap export of the Ledger (`/api/ledger/export` + a *copy this ledger as text* button): the record against what the prices needed, by sport / market / price / source / engine, then one row per graded pick (§17). |
| 2026-11-30 | **v5.5.0 "Playbook Lab"** — honest agent prompts / specs, versioned playbooks with a clean record (incl. voids and win %) for every change, slacking detection and a stricter-only ladder (§7, §17). |
| 2026-11-28 | **v5.4.0** — the daily forecast + grade job (`/api/cron/daily`, `vercel.json`), an admin "run it now" button and a heartbeat on the Scoreboard; **off until `CRON_SECRET` is set** (§10, §17). |

### Session log (newest first — append an entry every session)

```text
### YYYY-MM-DD — <short title>
- Changed:   <files, full paths>
- Why:       <one or two lines>
- Verified:  tests N/N · typecheck · typecheck:tests · build · lint (state)
- Release:   <version if bumped>
- Left open: <what remains, and which K-/roadmap items it touches>
```

### 2026-12-09 — Prospective Strategy Shadow Lab (v5.10.0 candidate)
- Base main SHA: `5456dacfe5b9d60571d628505190f928aa92e58e` (latest public `main` after the owner-uploaded v5.9.1 quote-integrity correction; its Vercel pass is owner-confirmed).
- Changed: `src/lib/shadow-evaluation.ts` (new) · `src/db/schema.ts` · `src/lib/schema.ts` · `src/lib/engine.ts` · `src/app/api/agents/route.ts` · `src/components/types.ts` · `src/components/agents-view.tsx` · `src/lib/release.ts` · `tests/shadow-evaluation.test.ts` (new) · `tests/schema-upgrade.test.ts` · `docs/architecture/SHADOW_EVALUATION.md` (new) · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/architecture/AGENT_ACTIVITY.md` · `docs/architecture/SYSTEM_OVERVIEW.md` · `docs/decisions/007-prospective-shadow-evaluation.md` (new) · `docs/README.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `PROJECT_MAP.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner approved the audit recommendation to test additional betting volume against outcomes and determine whether reviewer agents add value before changing live betting rules.
- Behaviour / decision: capture Strict / Standard / Loose counterfactual cards on the same pre-review slate and ledger snapshot; capture validated TRIM / VETO observations; record whether a veto was actually applied and whether the candidate was in the initial pre-review card; grade only the shadow table using production settlement helpers; expose aggregates only. Book-priced rows alone count toward hypothetical return, model-priced rows only toward calibration, and pending / push / void remain out of decisive W-L. No shadow row enters predictions / user_bets or affects actual P/L, agent ratings, health or playbook upgrades. No live thresholds, probabilities, staking or selection behavior is relaxed. Engine v6 / prompt v6 / playbook v6 unchanged.
- Verified: pure shadow aggregation suite passes `9/9` with Node 22.16 native TypeScript type stripping (temporary test import extension only; repository test import remains unchanged); focused static review of run / settle / Roster paths; changed TS / TSX syntax transpilation and ZIP / SHA checks recorded in `LAST_DELIVERY.json`. `npm install --ignore-scripts --no-audit --no-fund` timed out and no `node_modules` were created. PGlite / Drizzle schema test, full suite, strict typechecks, Next build and ESLint are NOT RUN because project dependencies are unavailable.
- Actions extraction: PENDING owner upload to `uploads/` and successful Actions confirmation.
- Vercel: v5.9.1 is OWNER-CONFIRMED as passed by the owner; v5.10.0 deployment is PENDING.
- Live / phone acceptance: PENDING first shadow capture, Neon schema upgrade, postgame grading, aggregate privacy response and Roster phone review.
- Release: v5.10.0 Prospective Strategy Shadow Lab; application release only. Engine / prompt / playbook versions unchanged.
- Remaining: collect prospective samples; keep K-22 / K-23 open for statistical interpretation; no automatic model or threshold changes.

### 2026-12-09 — Strategy Pipeline Integrity & Agent Activity (v5.9.0 candidate)
- Base main SHA: `8da6c4089b6e858d07655c3a513d38f60f38af6f`.
- Changed: `src/lib/espn.ts` · `src/lib/team-model.ts` · `src/lib/selection.ts` · `src/lib/candidate.ts` · `src/lib/playbook.ts` · `src/lib/review.ts` · `src/lib/agent-activity.ts` (new) · `src/db/schema.ts` · `src/lib/release.ts` · `src/components/types.ts` · `src/app/api/agents/route.ts` · `src/components/agents-view.tsx` · `src/lib/engine.ts` · `src/lib/roster.ts` · `tests/team-model.test.ts` · `tests/espn-injury-selection.test.ts` (new) · `tests/review.test.ts` · `tests/playbook.test.ts` · `tests/pipeline.integration.test.ts` · `tests/agent-activity.test.ts` (new) · `tests/playbooks.pipeline.test.ts` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/operations/LAST_DELIVERY.json` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/architecture/SYSTEM_OVERVIEW.md` · `docs/architecture/AGENT_ACTIVITY.md` (new) · `docs/decisions/006-strategy-pipeline-integrity-and-agent-activity.md` (new) · `docs/README.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md`.
- Why: the audit identified under-covered injury enrichment, synthetic sportsbook side prices, total-market confirmation ambiguity, inflated / opaque reviewer records and a playbook evaluation path skipped on no-pending days.
- Behaviour / decision: sample injury lookups evenly across the slate; keep games analysable when injury data is unavailable but apply no MEDIC influence, +1.5pp EV hurdle and 25% trust reduction; require actual two-sided sportsbook line prices for spread / total markets; never treat SHARP price validation as directional confirmation; count reviewer backing only on valid KEEP, and log privacy-safe aggregate activity independently from W–L using fixed public notes; reevaluate playbooks on no-pending grading cycles. Standard / Strict thresholds, sizing and no-forced-pick rules are unchanged. Run activity is aggregate JSON stored in existing `runs.council`, no DB migration. Engine version 6; prompt and playbook version 6 unchanged.
- Verified: dependency-light focused tests `42/42` across `agent-activity`, `espn-injury-selection`, `review` and `team-model`. TypeScript transpile syntax check is recorded in `LAST_DELIVERY.json`. New PGlite no-pending playbook test is added but not executed because Drizzle / PGlite dependencies are unavailable. Full suite, strict app/test typechecks, Next build and lint were not run.
- Actions extraction, Vercel deployment, live DB / ESPN diagnostics and phone acceptance: pending owner upload and subsequent independent verification.
- Deferred: shadow grading for reviewer vetoes / trims and Standard-vs-Loose counterfactual cards. Agent activity is not agent skill; no play volume or probability accuracy improvement is claimed before outcome evidence is collected.

### 2026-12-09 — Scoreboard Forecast Accuracy Clarity (v5.8.2 candidate)
- Base main SHA: `065ea634b06bffd489ed0035e6c25a0f461dbff4` (current full `main` SHA resolved from the cache-busted public commit patch; includes the preceding TypeScript import correction).
- Changed: `src/components/scoreboard-view.tsx` · `src/lib/release.ts` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/architecture/INVARIANTS.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner asked to clarify what per-sport “Avg call” and “Actually won” mean and to match the probability-calibration chart's visual language.
- Behaviour / decision: the sport chart now uses one cyan bar for actual win rate and an amber vertical marker for average predicted probability. The legend / values use “Actual win rate” and “Avg predicted probability”; counts say graded forecasts. The probability-band chart adopts the same cyan / amber labels, while violet remains the actual settled BET win rate. Under-10 sport samples are visually de-emphasized and explicitly cautioned. No forecast, calibration, Ledger BET, API, database, engine, selection, staking or bet-release calculation changes.
- Verified: latest source SHA and prior extraction confirmed from public `main` patch; `scoreboard-view.tsx` and `release.ts` TypeScript syntax transpilation report zero diagnostics; existing snapshot / Ledger BET regression tests pass 8/8; 10 focused static assertions for chart labels, cyan result bar, amber probability marker, violet BET-only meaning, sample count and small-sample treatment passed. ZIP CRC / path / SHA-256 validation is recorded in `LAST_DELIVERY.json`. Full app/test typechecks, full tests, Next build and ESLint were not run because project dependencies are absent in the sandbox.
- Actions extraction: `PENDING` owner upload of this new delta package and successful extraction confirmation.
- Vercel: `PENDING` new app-change deployment. The previous missing-type-import correction is present in public `main` at `065ea63`, but successful Vercel verification after that correction has not been observed.
- Live / phone acceptance: `PENDING`; verify both chart sections on mobile, including under-10 forecast sample readability and matching cyan / amber / violet semantics.
- Release: v5.8.2 candidate — Scoreboard Forecast Accuracy Clarity · engine v5 unchanged · playbook v6 unchanged.
- Left open: confirm the post-type-fix Vercel build and this release's deployment; verify `/api/version` and `/api/health`; complete phone acceptance.

### 2026-12-09 — v5.8.1 Scoreboard TypeScript build correction
- Base main SHA: `742f303a38475eb1f8ca109d7736885941e645e8` (the extraction commit used by the failed Vercel deployment).
- Changed: `src/components/scoreboard-view.tsx` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner supplied a Vercel build log. Next.js production compilation completed, but TypeScript failed at `scoreboard-view.tsx:52:32` because `MoneylineBetSummary` was used without a local type import.
- Fix: add `import type { MoneylineBetSummary } from "@/lib/scoreboard-bets";`. The interface is exported by that module and already feeds the `ScoreboardC.moneylineBets` API contract through `src/components/types.ts`. This is erased at runtime; no UI, API, data, engine, selection or betting behaviour changes. Keep v5.8.1; no release marker bump is required for this compile-only correction.
- Verified: targeted `tsc --strict --noEmit` import/contract check passed; `scoreboard-view.tsx` TypeScript syntax transpilation passed with zero diagnostics. Full repo typecheck / tests / Next build / ESLint were not run locally because dependencies are absent. The owner-reported original Vercel build failed exactly as described; post-fix Vercel verification is pending.
- Actions extraction: pending owner upload of this delta ZIP to `uploads/` and confirmation that Actions extracts and removes it.
- Vercel: FAILED on source commit `742f303` at TypeScript checking; this package fixes the reported error. Confirm the next deployment reaches a successful build before calling v5.8.1 deployed.
- Release: v5.8.1 unchanged · engine v5 unchanged · playbook v6 unchanged.
- Left open: verify post-fix Vercel build and `/api/version`, `/api/health`; then complete live pregame snapshot / post-kickoff restore, Ledger BET aggregate and phone acceptance from the preceding v5.8.1 entry.

### 2026-12-09 — Pregame Market Recovery + BET Calibration (v5.8.1 candidate)
- Base main SHA: `73b8469fcd580dd23e530d2a22ba1b27e3677b1e`.
- Changed: `src/app/api/slate/route.ts` · `src/app/api/scoreboard/route.ts` · `src/lib/daily.ts` · `src/lib/pregame-snapshot.ts` (new) · `src/lib/pregame-snapshot-store.ts` (new) · `src/lib/scoreboard-bets.ts` (new) · `src/components/scoreboard-view.tsx` · `src/components/types.ts` · `src/lib/release.ts` · `tests/pregame-snapshot.test.ts` (new) · `tests/scoreboard-bets.test.ts` (new) · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/README.md` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md` (new) · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner reported that Tonight's Board replaced known pregame markets with dashes / “not captured” after kickoff, including combat rounds / finish projections. They also requested a clear actual moneyline BET win record distinguished from the all-game forecast record, and a more compact per-sport view.
- Behaviour / decision: both `/api/slate` and `runDailyJob()` call one pregame snapshot writer. It merges sportsbook fields independently and stores `GameInfo.combat` under `__pregameCombat` in the existing snapshot JSONB so live/final rows can restore scheduled rounds, expected rounds, finish and round totals. No schema change. Scoreboard now computes a separate public Ledger aggregate for positive-unit `moneyline` + `fight_ml` rows, dedupes `dedupeKey`, excludes leans / other markets / personal tracker rows, and keeps pushes, voids and pending out of the decided hit rate. Violet BET calibration appears alongside cyan all-forecast outcomes and amber call markers; the per-sport summary is compact. No engine, prompt, selection, staking or bet-release logic changed.
- Verified: focused snapshot + BET helper tests `8/8`; changed TypeScript / TSX `transpileModule` syntax check is recorded in `LAST_DELIVERY.json`. Full suite, app/test typechecks, Next build and ESLint are not run because `node_modules` is absent. Database integration and live API have not been run.
- Actions extraction: `PENDING` until owner uploads this ZIP into `uploads/` and the extraction run is checked.
- Vercel: `PENDING` until the app-change commit triggers a verified deployment; v5.8.0 homepage / release state is not treated as v5.8.1 deployment evidence.
- Live / phone acceptance: `PENDING`; needs pregame rows captured by both entry paths and verified after event kickoff/final, plus Scoreboard W-L and calibration view on phone.
- Release: v5.8.1 candidate · engine v5 unchanged · playbook v6 unchanged.
- Left open: historic markets cannot be reconstructed for events already live before capture; DB persistence failure means no guarantee; K-31 remains as a historical-data limitation. K-18 still requires owner to set `CRON_SECRET` and confirm daily schedule activation; K-28 live ignore/build behavior remains open.

### 2026-12-09 — Full pregame markets, single-open Ledger date and ML scoreboard by sport (v5.8.0 candidate)
- Base main SHA: `a9c523e4b65abbcf713f4e2abd41a0ad3bcd9b88`.
- Changed: `src/app/api/slate/route.ts` · `src/db/schema.ts` · `src/lib/schema.ts` · `src/lib/pregame-odds.ts` (new) · `src/components/types.ts` · `src/components/war-room.tsx` · `src/components/ledger.ts` · `src/components/runs-view.tsx` · `src/components/scoreboard-view.tsx` · `src/lib/release.ts` · `tests/pregame-odds.test.ts` (new) · `tests/ledger.test.ts` · `tests/forecast.test.ts` · `tests/schema-upgrade.test.ts` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/README.md` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/decisions/004-full-pregame-market-snapshots-and-ml-scoreboard.md` (new) · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner reported that live-game cards lost spread / total / team totals; the Ledger allowed multiple dates open; the Scoreboard needed explicit ML confidence and results by sport.
- Behaviour / decision: `/api/slate` stores the complete pregame `OddsInfo` snapshot in a new additive `pregame_odds_snapshots` table while games are pregame. More complete quotes are not overwritten by later partial feed payloads. Live/final UI reads the saved quote only; forecast-history ML is a legacy moneyline-only fallback. Previously-started games are not backfilled with live prices. Ledger accordion is single-open. Scoreboard shows avg stated ML win probability, ML hit rate and actual-minus-call gap overall and by sport, keeping Brier and market comparison. No selection / betting / grading / engine / playbook behaviour changes.
- Verified: focused dependency-free Node tests 29/29; 14 changed TypeScript / TSX files pass TypeScript transpile syntax; manifest / docs / ZIP checks recorded in `LAST_DELIVERY.json`. PGlite schema-upgrade test, full test suite, typechecks, Next build and ESLint could not run because project dependencies are absent and install was unavailable.
- Actions extraction: `PENDING` until this ZIP is uploaded to `uploads/` and the extraction commit is confirmed.
- Vercel: `PENDING` for this v5.8.0 application package; the owner previously confirmed only the corrected `ignoreCommand` deployment passed.
- Live / phone acceptance: `PENDING`; first `/api/slate` request after deployment creates the additive snapshot table through `ensureSchema()`.
- Release: v5.8.0 candidate · engine v5 unchanged · playbook v6 unchanged.
- Left open: verify DB auto-bootstrap and pregame snapshot persistence, then confirm spread / total / team totals remain after kickoff. Older rows without prior full snapshots will not contain those historical markets. K-31 records that limitation; K-28's Vercel path-filter live checks remain open.

### 2026-12-09 — Pregame odds retention, date-grouped Ledger and carried Log references (v5.7.0; included in current main baseline)
- Base main SHA: `2d60d7da595deddcda618aa6d8a2719add6e587d`.
- Changed: `src/components/war-room.tsx` · `src/components/runs-view.tsx` · `src/components/ledger.ts` · `src/lib/forecast.ts` · `tests/forecast.test.ts` · `tests/ledger.test.ts` · `src/lib/release.ts` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/README.md` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/decisions/002-war-room-forecast-and-odds-history.md` · `docs/decisions/003-date-grouped-ledger-and-log-references.md` (new) · `docs/operations/LAST_DELIVERY.json` · `docs/operations/SESSION_RECORDS.md`.
- Why: the owner wants all independently-created sport runs for a given slate date together, and clarity about whether the Log simply reuses Ledger picks.
- Behaviour / decision: runs are grouped visually by slate date, but not merged; opening one date shows every run's own card and predictions. The latest date opens by default. Log repeat-only runs can carry earlier Ledger predictions as reference rows; these are labelled, excluded from Ledger statistics and not counted as new picks. Tonight's Board uses an explicit `pregameMoneylineSnapshot()` helper so pregame prices remain visible after kickoff/final, using saved quotes only and never relabelling a live quote. No DB, API, engine, selection, staking or grading changes. A partial current quote is never combined with a saved opposite side; incomplete pairs remain unavailable.
- Verified: run the focused test / syntax / packaging checks recorded in `LAST_DELIVERY.json`; full app suite, app/test typechecks, Next build and ESLint remain `NOT RUN` because local dependencies are unavailable.
- Actions extraction: `PASS` — the subsequent public-main baseline used for v5.8.0 includes this v5.7.0 delivery. The owner also reported using the corresponding UI and identified the follow-up issues addressed in v5.8.0.
- Vercel: the owner confirmed the corrected Vercel configuration deployment passed; the v5.7.0 application build itself was not independently inspected in that session.
- Live / phone acceptance: owner-reported use exposed the need for the full-market and single-open-date follow-up now addressed in v5.8.0.
- Release: v5.7.0 candidate · engine v5 unchanged · playbook v6 unchanged.
- Remaining: follow-up market-history work is documented under v5.8.0 / K-31; no remaining v5.7.0 code change is recorded.

### 2026-12-09 — Project record continuity and next-session verification (no app release)
- Base main SHA: `2d60d7da595deddcda618aa6d8a2719add6e587d` (public `main` commit patch used for the continuity-record delivery).
- Changed: `AGENTS.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/README.md` · `docs/operations/SESSION_RECORDS.md` (new) · `docs/operations/LAST_DELIVERY.json` (new) · `docs/operations/OWNER_GUIDE.md` · `docs/operations/UPDATE_PROCESS.md` · `docs/decisions/001-phone-first-release-flow.md`.
- Why: the owner wants each session to leave the repository's project memory updated in the same ZIP as code, with the following chat verifying the applied files from public `main` before continuing.
- Behaviour / decision: documentation-only. `HANDOFF.md` remains the short snapshot; `PROJECT_BIBLE.md` remains the full append-only project record; `LAST_DELIVERY.json` provides a machine-readable list of exact expected paths and the base SHA. No application code, betting behaviour, engine, prompt or playbook version changes.
- Verified: manifest JSON parses; manifest file list matches this ZIP; Markdown links / local documentation references and ZIP paths checked; full changed files packaged. Application tests/build not run because no application code changed.
- Actions extraction: included in the later v5.7.0 source baseline on public `main`; the continuity records are present in that baseline.
- Vercel: corrected deployment is owner-confirmed passed; this documentation-only package is expected to be skipped by the ignore helper, but that exact live skip has not yet been observed.
- Live / phone acceptance: not run.
- Release: no app release; v5.5.1 / engine v5 / playbook v6 unchanged.
- Remaining: next chat must resolve current `main`, compare against the manifest base SHA, verify every listed file and extraction commit, and then proceed. K-28's live skip/build checks remain open.

### 2026-12-09 — Fix Vercel ignoreCommand schema limit (no app release)
- Changed: `vercel.json` · `scripts/vercel-ignore-build.sh` (new) · `HANDOFF.md` · `PROJECT_BIBLE.md` · `PROJECT_MAP.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/operations/OWNER_GUIDE.md` · `docs/operations/UPDATE_PROCESS.md`
- Why: the first Vercel deployment after the repository-organization extraction rejected the 424-character inline `ignoreCommand`; Vercel allows no more than 256 characters.
- Behaviour: `vercel.json` now calls `bash scripts/vercel-ignore-build.sh` (35 characters). The helper preserves the prior watched-path policy: skip upload/docs/workflow-only commits; build on application, dependency, build-config, Vercel config or helper changes; fail open (build) if Git history / diff cannot be evaluated. The daily cron remains unchanged.
- Verified: JSON parse · command length below 256 · `bash -n` · temporary-Git tests for documentation-only skip, app/config changes build, and missing history / diff errors fail open · ZIP path / contents check. The ZIP was extracted in commit `2d60d7d`. The owner confirmed the corrected Vercel deployment passed. Application tests/build were not run because this was deployment-configuration-only. Live docs-only skip and app-change build cases remain unverified.
- Release: none (application source unchanged) · engine v5 · playbook v6
- Left open: verify the real upload-only/docs-only skip and application-change build decisions. K-28 remains partially open until those live checks pass.

### 2026-12-09 — Repository organization and phone-first delivery infrastructure (no app release)
- Changed: `.github/workflows/unpack-update.yml` (separate protected companion) · `vercel.json` (inside the ZIP; ignored-build filtering, daily cron retained) · `HANDOFF.md` · `AGENTS.md` · `PROJECT_MAP.md` · `PROJECT_BIBLE.md` · `README.md` · `docs/README.md` · architecture/product/operations/quality/decision documentation
- Why: the owner works from a phone and needs one ZIP upload; the repository needed a maintainable structure, a single comprehensive project reference and removal of unsafe, unreferenced patch scripts.
- Behaviour: ZIPs uploaded to `uploads/` are validated and extracted by GitHub Actions; workflows are protected from archive writes; upload-only and docs-only commits are intended to skip the Vercel build; app/build-source changes proceed to build. No betting-engine behaviour changed.
- Source baseline: public `main` resolved to `7978ed2fcd1808985b8bc2b04637aee9e3ec691d`; application source baseline `d8286d666e153d845a2f6f64c72752902504d23a`. The two intervening commits installed / updated the upload workflow and created `uploads/.gitkeep`.
- Verified for this candidate: workflow YAML structure, Python syntax, deletion-manifest acceptance/rejection cases, archive traversal / protected path cases, atomic preflight, Vercel ignore-command path behaviour against a temporary Git repository, JSON validity, documentation links and ZIP integrity. Application tests/build are not claimed as freshly run; the v5.5.1 baseline is historical. First run of the replacement workflow and live Vercel filtering remain unverified until installed.
- Release: no application release bump · engine v5 · playbook v6 (unchanged)
- Left open: owner must replace the protected workflow, add the `NEONSLIP_GITHUB_TOKEN` Actions secret and upload the organization ZIP (which installs `vercel.json`). Confirm all 23 deletions, then verify the Vercel skipped/build decision. K-28 remains open until live evidence is recorded.

### 2026-12-04 — Ledger export, v5.5.1
- Changed:   `src/lib/ledger-export.ts` (new, pure) · `src/app/api/ledger/export/route.ts` (new) · `src/components/ledger-export.tsx` (new) · `src/components/runs-view.tsx` (renders the button) · `src/lib/release.ts` · `tests/ledger-export.test.ts` (new) · `tests/ledger-export.integration.test.ts` (new) · `README.md` · `HANDOFF.md`
- Why:       the owner wanted to hand over the Ledger so the released plays could be read against break-even, from a phone. The ledger payload is too big to paste and the screen has no odds. Also recorded: the owner's first real Scoreboard output and what it implies (§17, K-18, K-27)
- Behaviour:  additive and read-only — nothing about how picks are made, graded or credited changed; the engine, ratings and playbooks are untouched
- Corrected:  my 5.5.0 notes said "18 test files"; it was 19 (21 now)
- Verified:  tests 275/275 (before: 257) · typecheck · typecheck:tests · `next build` on a fresh clone with the zip applied · lint unchanged (4 errors + 1 warning) · 8 deliberate breakages of the export each caught · the button exercised in a simulated browser (15 checks; 4 fail with the fallback removed) · the export's profit formula is pinned to the Ledger screen's source by a test
- Release:   5.5.1 (playbook v6, engine v5)
- Left open: K-26 (the export covers more than the screen's 50-run window), K-27 (the Scoreboard can't validate an anchored model quickly), K-18 (the daily job still off), roadmap #19 (Today board, awaiting the owner) and #20; nothing run on real Vercel / ESPN / a phone

### 2026-11-30 — Playbook Lab, v5.5.0
- Changed:   `src/lib/playbook.ts` (new) · `src/lib/roster.ts` (new) · `src/lib/agents.ts` (rewritten) · `src/db/schema.ts` · `src/lib/schema.ts` · `src/lib/engine.ts` · `src/lib/team-model.ts` · `src/lib/mma-picks.ts` · `src/lib/selection.ts` · `src/lib/health.ts` · `src/lib/daily.ts` · `src/app/api/agents/route.ts` · `src/components/agents-view.tsx` · `src/components/types.ts` · `src/components/app-shell.tsx` · `src/lib/release.ts` · `tests/playbook.test.ts` (new) · `tests/playbooks.integration.test.ts` (new) · `tests/playbooks.pipeline.test.ts` (new) · `tests/schema-upgrade.test.ts` · `tests/pipeline.integration.test.ts` · `tests/daily-job.test.ts` · `README.md` · `HANDOFF.md`
- Why:       the owner: playbooks don't self-improve or change, a new prompt doesn't restart its win / loss / void and %, and the prompts lack purpose, function, usefulness and accuracy. Audit: 8 of 17 "prompts" reached no model; the other 9 were 2–3 lines that ran only with LLM review on and were never measured. Built what the owner approved (§17) — and kept §20's rule: no model rewrites a prompt
- Behaviour changes made on purpose (the first two meant updating existing tests; the others got new ones): (1) the playbook version is 6 and the upgrade log says `upgraded to v6`; (2) the agents-API test now hand-tunes `expert-nba` (a reviewer) — `scout-quant` is deterministic and is refused with a 400; (3) a void now reaches the record; (4) a win % is kept to four decimals (a UI check found 58.49 % showing as 59 %)
- Verified:  tests 257/257 (before: 202) · typecheck · typecheck:tests · `next build` · lint unchanged (4 errors + 1 warning) · 12 deliberate breakages each caught (§15) · the Roster rendered from the real `/api/agents` payload (27 checks; 23 fail against the old view) · specs checked against the engine's real constants by test · the upgrade run on a real v4-shaped database (the old record is archived as playbook 1)
- Release:   5.5.0 (playbook v6)
- Left open: K-21 … K-25 (crowd-out, uncalibrated thresholds, reviewers only matter with LLM review, bookkeeping edges, phone layout unseen); roadmap #14–#18; nothing run on real Vercel / ESPN / a real LLM

### 2026-11-28 — Daily forecast + grade job, v5.4.0
- Changed:   `src/lib/daily.ts` (new) · `src/app/api/cron/daily/route.ts` (new) · `vercel.json` (new) · `src/lib/engine.ts` (`storeForecasts` extracted) · `src/app/api/scoreboard/route.ts` · `src/components/scoreboard-view.tsx` · `src/components/types.ts` · `src/components/app-shell.tsx` · `src/lib/release.ts` · `tests/daily-job.test.ts` (new) · `README.md` · `HANDOFF.md`
- Why:       the Scoreboard needs 30+ paired games per sport, and forecasts only existed for slates someone ran (K-18); the owner said "Continue" to a scheduled daily run
- Verified:  tests 202/202 (two consecutive full runs) · typecheck · typecheck:tests · `next build` (the route registers) · lint unchanged (4 errors + 1 warning) · mutation checks caught: failing open without a secret, accepting any token, accepting any owner id as admin, and 24-hour date steps (that last one first slipped past a test that used the wrong instants — fixed) · UI rendered against real payloads (admin button, results, warnings, heartbeat, the full shell)
- Release:   5.4.0
- Left open: the owner must set `CRON_SECRET` and redeploy (nothing ran on real Vercel or real ESPN); K-17, K-20; the hygiene bundle

### 2026-11-26 — Forecast every game + Scoreboard, v5.3.0
- Changed:   `src/lib/forecast.ts` (new) · `src/lib/team-model.ts` · `src/lib/mma-picks.ts` · `src/lib/engine.ts` · `src/lib/schema.ts` · `src/db/schema.ts` · `src/app/api/forecasts/route.ts` (new) · `src/app/api/scoreboard/route.ts` (new) · `src/app/api/grade/route.ts` · `src/components/forecast-panel.tsx` (new) · `src/components/scoreboard-view.tsx` (new) · `src/components/types.ts` · `src/components/app-shell.tsx` · `src/components/war-room.tsx` · `src/lib/release.ts` · `tests/forecast.test.ts` (new) · `tests/team-model.test.ts` · `tests/mma-picks.test.ts` · `tests/schema-upgrade.test.ts` · `tests/pipeline.integration.test.ts` · `README.md` · `HANDOFF.md`
- Why:       the owner wants predictions for every game and to be "nearly perfect". Built the first honestly (a forecast per priced game, no stake) and a Scoreboard that grades them against results *and the market*, because the second cannot be promised — it can only be measured
- Verified:  tests 189/189 (five consecutive full runs after hardening) · typecheck · typecheck:tests · `next build` · lint unchanged (4 errors + 1 warning; the new components add none) · mutation checks (the frozen-once-graded guard, the result mapping, the BET labelling, the scoring helpers) all caught · real API payloads rendered in a simulated DOM: forecast panel, Scoreboard (every verdict, from the real scoring code), full app shell, War Room · a deliberate test failure no longer cascades
- Release:   5.3.0
- Left open: K-18 (feed the Scoreboard — roadmap #1), K-17 (intermittent test failure, unproven cause), K-02/K-07 repository cleanup (now packaged), K-04/K-05/K-08/K-16 hygiene; layout and colour on a phone not seen; nothing run against real ESPN

### 2026-11-24 — Ledger / Log UI, v5.2.0
- Changed:   `src/components/ledger.ts` (new) · `src/components/runs-view.tsx` · `src/components/types.ts` · `src/components/app-shell.tsx` · `src/components/war-room.tsx` · `src/lib/release.ts` · `tests/ledger.test.ts` (new) · `tests/pipeline.integration.test.ts` · `HANDOFF.md`
- Why:       finish the UI half of the 2026-11-11 ledger-aware re-runs (K-01), reconcile exposure with the headline (K-03), bump the release (K-06)
- Verified:  tests 160/160 · typecheck · typecheck:tests · `next build` · lint unchanged (4 errors + 1 warning) · a real `/api/runs` payload rendered in a simulated DOM (20 Ledger/Log checks + 12 War Room checks; the Ledger checks fail against the old view) · new tests fail when the helper is deliberately broken
- Release:   5.2.0
- Left open: K-02, K-04, K-05, K-07, K-08 hygiene; new K-16 (failed run blanks the War Room); layout/colour on a phone not seen

### 2026-11-23 — Handoff document created
- Changed:   `HANDOFF.md` (new); `README.md` (one pointer line under the title — nothing else changed; optional upload)
- Why:       so any new chat can continue correctly: how it works, rules, known issues, roadmap, where we left off
- Verified:  baseline `ba40a22` — tests 153/153 · typecheck clean · typecheck:tests clean · `next build` OK · lint 4 errors + 1 warning
- Release:   none (still 5.1.0)
- Left open: K-01 (Ledger/Log UI) is the next task; K-02 cleanup; owner to confirm roadmap priorities (§19)
- Revised:   same day, per the owner's instruction — chats deliver **one zip** (changed files + the updated `HANDOFF.md`), `HANDOFF.md` is refreshed with **every** delivery, the staleness check is keyed to a *base commit*, and the kickoff text is now the owner's own wording (§1, rules 3 and 10)


### 2026-12-09 — Pregame Forecast Quote Integrity, v5.9.1

- Changed: `src/lib/team-model.ts` · `tests/team-model.test.ts` · `src/lib/release.ts` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: Vercel build source `beb268936388d42f128b0b5a518e6d3a89ce1f7d` completed Next.js compilation but failed TypeScript at `team-model.ts:447`: the team `GameForecast` omitted required `homeML`, `awayML` and `oddsProvider` fields.
- Behaviour: `forecastTeam()` copies the original two-sided sportsbook moneylines and their provider from one `GameInfo.odds` quote into the forecast record. It does not reconstruct posted prices from de-vigged probability. Forecast probabilities and all betting decisions remain unchanged. MMA forecast construction already satisfied the contract.
- Verified: `tests/team-model.test.ts` and `tests/forecast.test.ts` pass 45/45; the new test pins the `-165 / +145` raw quote and provider. The full strict app typecheck / Next production build could not run in the sandbox because Drizzle / Next dependencies and project type declarations are absent; the direct `tsc` attempt reports those missing dependencies. Vercel verification is pending.
- Release: v5.9.1; engine v6, prompt v6 and playbook v6 unchanged.
- Left open: upload extraction, Vercel full TypeScript check and production build, live forecast-row / Scoreboard provenance verification.

### 2026-12-10 — Shadow Lab Drizzle Timestamp Insert Fix (v5.10.1 candidate)
- Base main SHA: `3a5322a` (the supplied Vercel log provides only this 7-character commit prefix; GitHub / Git transport could not resolve its full 40-character SHA in this sandbox. The v5.10.0 package source was reconstructed and all 21 of its recorded payload hashes matched before this correction.)
- Changed: `src/lib/shadow-evaluation.ts` · `tests/shadow-evaluation.test.ts` · `src/lib/release.ts` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SHADOW_EVALUATION.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner reported Vercel's v5.10.0 build reached the TypeScript phase, then failed at `src/lib/engine.ts:598`: `NewShadowEvaluation[]` was not assignable to Drizzle's insert input because `startTime` was typed `Date | string`, whereas the `timestamp(..., { withTimezone: true })` insert field accepts `Date`.
- Behaviour / decision: narrow only the database insert type `NewShadowEvaluation.startTime` to `Date`; keep `ShadowEvaluationRecord.startTime` as `Date | string` for persisted / serialized records. The Vercel failure exposed a second latent type mismatch: the public endpoint deliberately returns `ShadowAuditRecord`, but three aggregator helpers had required the full private `ShadowEvaluationRecord`. Those helpers now accept the narrow aggregate type, without adding private candidate fields to the public query. The engine row factory already builds a `Date`; no runtime conversion, SQL migration, data rewrite, shadow grading, live selection, probabilities, pricing, thresholds, staking, prompts or playbook behavior change. Add a `@ts-expect-error` compile-time regression assertion. Engine v6 / prompt v6 / playbook v6 unchanged.
- Verified: v5.10.0 payload source hashes match 21/21 before changes; `tests/shadow-evaluation.test.ts` passes 9/9 with Node 22.16 native TypeScript stripping using a temporary import-extension-adjusted runner copy; three changed TS files pass `transpileModule` syntax checks with zero diagnostics; an isolated strict typecheck of the shadow aggregation module and Date-only insert assertion passes with only the external DB `GradeSpec` type stubbed; archive CRC / path / payload hashes checked. Full semantic app/test typecheck, Next production build, PGlite/Drizzle integration, full suite and ESLint are NOT RUN because project dependencies are unavailable in the sandbox.
- Actions extraction: PENDING owner upload and Actions success.
- Vercel: v5.10.0 OWNER-PROVIDED FAIL at TypeScript (`engine.ts:598`); v5.10.1 PENDING new TypeScript check and production build.
- Live / phone acceptance: PENDING production shadow schema / first capture / grading / Roster review; no live sample claimed.
- Release: v5.10.1 Shadow Lab Drizzle Timestamp Insert Fix; application release marker only. Engine / prompt / playbook versions unchanged.
- Remaining: upload v5.10.1; confirm Actions extraction; verify Vercel typecheck + Next build; then verify `/api/version` and first production shadow capture / settlement.

### 2026-12-12 — Shadow Lab type correction carried forward + Prediction Ledger carried-reference cleanup (v5.10.2 candidate)
- Base main SHA: `3a5322a` (owner-provided Vercel log prefix; full 40-character SHA could not be independently resolved because GitHub / Git transport is unavailable in the sandbox. The v5.10.0 manifest source was reconstructed with 21/21 hashes matching, and the v5.10.1 correction package's 9/9 hashes matched that reconstructed tree.)
- Changed: `src/lib/shadow-evaluation.ts` · `tests/shadow-evaluation.test.ts` · `src/lib/release.ts` · `src/components/ledger.ts` · `src/components/runs-view.tsx` · `tests/ledger.test.ts` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SHADOW_EVALUATION.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/operations/SESSION_RECORDS.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner asked to continue Shadow Lab validation after v5.10.0's Vercel failure and to remove gray carried-reference prediction rows from the daily-grouped Prediction Ledger.
- Behaviour / decision: include the v5.10.1 fix to narrow the Drizzle insert timestamp to `Date` and type public aggregators against `ShadowAuditRecord`; in Prediction Ledger, hide `carried: true` rows and exclude them from Ledger per-run visible summary calculations while preserving original run records and the Log's carried-reference display / explanation. No SQL migration, actual prediction deletion, bet / P&L mutation, betting strategy change or automatic threshold update. Engine v6 / prompt v6 / playbook v6 unchanged.
- Verified: focused Shadow Lab tests 9/9 and focused Ledger tests 9/9 (18/18 combined); pure Ledger helper strict `tsc`; six changed TS / TSX files pass `transpileModule` with zero diagnostics; 27 test files / 317 direct `test()` calls; manifest / ZIP CRC / SHA-256 checks. The v5.10.1 Shadow Lab Date-only insert contract and narrow aggregate type fix are carried forward unchanged from the prior isolated strict audit. Full suite, full application / test typecheck, PGlite / Drizzle integration, Next build and ESLint are NOT RUN because project dependencies are unavailable.
- Actions extraction: PENDING owner upload to `uploads/` and successful Actions confirmation.
- Vercel: v5.10.0 OWNER-PROVIDED FAIL at Drizzle insert TypeScript check; v5.10.2 PENDING full TypeScript + production build.
- Live / phone acceptance: PENDING `/api/version` = v5.10.2; confirm Shadow Lab schema / capture / settlement; confirm Prediction Ledger hides carried rows while Log retains them.
- Release: v5.10.2 Ledger Carry Reference Visibility; application release marker only.
- Remaining: upload, confirm Actions extraction and Vercel; collect prospective shadow outcomes before any strategy tuning.

### 2026-12-12 — Daily Ledger W–L / units + Strict Shadow variant (v5.10.3 candidate)
- Base main SHA: `3a5322a` (abbreviated owner-provided Vercel source prefix; full 40-character SHA was not independently available. This package carries forward the v5.10.1 and v5.10.2 source corrections recorded in the previous delivery chain.)
- Changed: `src/components/ledger.ts`, `src/components/runs-view.tsx`, `tests/ledger.test.ts`, `src/lib/shadow-evaluation.ts`, `src/lib/engine.ts`, `src/components/agents-view.tsx`, `src/db/schema.ts` (variant comment only), `tests/shadow-evaluation.test.ts`, `src/lib/release.ts`, `docs/architecture/INVARIANTS.md`, `docs/architecture/SHADOW_EVALUATION.md`, `docs/architecture/SOURCE_INVENTORY.md`, `docs/architecture/SYSTEM_OVERVIEW.md`, `docs/architecture/AGENT_ACTIVITY.md`, `docs/decisions/003-date-grouped-ledger-and-log-references.md`, `docs/decisions/007-prospective-shadow-evaluation.md`, `docs/quality/TESTING_AND_ACCEPTANCE.md`, `docs/operations/SESSION_RECORDS.md`, `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/README.md`, `docs/operations/LAST_DELIVERY.json`.
- Why: the owner requested date-level W–L / units in Prediction Ledger and asked which discipline to run because the Shadow Lab previously showed only Standard and Loose; v5.10.3 adds Strict for a three-way comparison.
- Behaviour / decision: aggregate daily results across date-grouped but separate runs; display the signed result as NET units; count only unique first-released positive-unit picks, exclude carried references / zero-unit leans, report pending / push / void separately, and calculate losing units as negative stake. Fix run-level units P&L to use the same signed helper. Add Strict as a third no-stake shadow replay and Roster card; do not alter the operator-selected live discipline or any release thresholds.
- Recommendation: keep Standard live for now. Strict is more selective and newly added to shadow comparison; Loose is more permissive. Neither has a settled production shadow sample yet. Do not choose a mode based on volume alone.
- Verified: focused Ledger and Shadow tests, pure Ledger strict typecheck, changed-file syntax transpilation, archive and payload hash checks recorded in `LAST_DELIVERY.json`. Full application typecheck / Next build / full tests / PGlite / ESLint not run in this sandbox; Vercel and live phone acceptance pending.
- Actions extraction: PENDING owner upload / workflow result. Vercel: PENDING. Live / phone acceptance: PENDING.
- Release: v5.10.3 Daily Ledger Performance and Three-Discipline Shadow Comparison; engine v6, prompt v6 and playbook v6 unchanged; no migration.
- Remaining: verify v5.10.3 extraction and production build, then confirm daily header W–L / units and all three shadow cards on phone.

### 2026-12-12 — Collapsible War Room Commissioner Summary (v5.10.4 candidate)
- Base source SHA: `3a5322a` (only the abbreviated prefix from the owner-provided Vercel log was available; full 40-character SHA and current remote `main` were not independently resolved. Working source reconstructed from `Sports-main.zip` plus the ordered v5.10.0–v5.10.3 complete-file packages. This is recorded as a partial prefix, not a full SHA.)
- Changed: `src/components/war-room.tsx` · `src/lib/war-room-summary.ts` (new) · `tests/war-room-summary.test.ts` (new) · `src/lib/release.ts` · `docs/architecture/INVARIANTS.md` · `docs/decisions/008-collapsible-war-room-commissioner-summary.md` (new) · `docs/README.md` · `PROJECT_MAP.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/architecture/SYSTEM_OVERVIEW.md` · `docs/operations/SESSION_RECORDS.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`; the ZIP also carries forward the 22 complete v5.10.3 package files so the prior Shadow Lab type fix, Ledger carry cleanup, daily W–L / NET summary and three-discipline shadow replay remain present if their extraction has not occurred.
- Why: the owner asked to collapse the block immediately above the War Room picks, using the Agent Transcript disclosure pattern, so visitors can focus on prediction cards without losing the commissioner reasoning.
- Behaviour / decision: the commissioner memo / headline, metrics, repeat references, funnel and near-miss / risk notes now sit inside a native `<details>` disclosure that starts collapsed and is keyboard accessible. The visible line reports only fresh positive-unit play count and newly risked units; carried references are excluded. Expanding preserves all existing information. Pick cards / controls remain outside the disclosure and visible. A pure helper and tests enforce fresh-count / risk calculation and source immutability. No DB/API/engine/selection/price/staking/grading/transcript change; engine v6, prompt v6 and playbook v6 unchanged.
- Verified: `tests/war-room-summary.test.ts` passes 5/5 under Node 22.16 native TypeScript stripping using a temporary test copy with `.ts` import extension; all changed TS / TSX files pass TypeScript `transpileModule` syntax checks with zero diagnostics; targeted UI structure assertions, archive CRC, exact path and SHA-256 checks recorded in `LAST_DELIVERY.json`. Full application / test typecheck, full suite, Next production build, ESLint and PGlite are NOT RUN because the reconstructed source tree has no installed project dependencies.
- Actions extraction: PENDING owner upload to `uploads/` and successful workflow run.
- Vercel: PENDING; last owner-confirmed pass remains v5.9.1. Do not treat v5.10.4 as deployed until full TypeScript check and Next production build pass.
- Live / phone acceptance: PENDING `/api/version` = v5.10.4 and phone review that the summary starts collapsed, picks remain immediately visible, details expand / collapse, and the count excludes carried picks.
- Release: v5.10.4 Collapsible War Room Commissioner Summary; application marker only. Engine v6 / prompt v6 / playbook v6 unchanged.
- Remaining: resolve the full main SHA and verify the prior v5.10.3 extraction if possible; upload, confirm Actions and Vercel; verify first production Shadow Lab capture / grading and review the new War Room UI on phone.



### 2026-12-12 — Prediction Ledger Commissioner Analysis Disclosure (v5.10.5 candidate)
- Base main SHA: `3a5322a` (partial 7-character prefix from the owner-provided v5.10.0 Vercel log; full current `main` SHA could not be resolved through Git clone / `ls-remote` or the public commit patch in this sandbox. Do not treat this as a full SHA.)
- Changed: `src/components/runs-view.tsx` · `src/lib/war-room-summary.ts` · `tests/war-room-summary.test.ts` · `src/lib/release.ts` · `docs/decisions/009-prediction-ledger-commissioner-disclosure.md` (new) · `docs/README.md` · `PROJECT_MAP.md` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`; package carries forward all 27 complete v5.10.4 package files, including prior v5.10.0–v5.10.4 application / documentation corrections.
- Why: the owner clarified that the previous collapsible summary had only been added in the War Room renderer; the date-grouped Prediction Ledger still displayed each run's commissioner memo and risk notes expanded above its picks.
- Behaviour / decision: each independent run inside an expanded Prediction Ledger date panel now has its own native `<details>` disclosure immediately above its pick table. Its compact label reports only fresh, positive-unit picks and newly risked units, excluding carried references, leans and invalid stakes. Expanding reveals that run's commissioner headline / memo, summary metrics, repeat references, funnel, data gaps and avoided / risk notes. The summary is per run, not merged across the date. Pick table / bet controls stay visible outside the disclosure. The Log's existing context and War Room disclosure are unchanged. No DB / API / schema / selection / pricing / staking / grading change.
- Verified: `tests/war-room-summary.test.ts` passes 6/6 under Node 22.16 native type stripping using a temporary runner copy with an explicit `.ts` import extension; four changed TS / TSX files pass TypeScript `transpileModule` syntax checks with zero diagnostics; static UI contract check confirms the Ledger-only disclosure appears before the pick table and starts closed; prior v5.10.4 archive CRC / exact 27-path set / 26 payload hashes verified before edits; new archive CRC / manifest path / payload hashes verified after packaging. An `npm install --ignore-scripts --no-save --package-lock=false --no-audit --no-fund` attempt timed out and left no `node_modules`, so full app typecheck / full suite / PGlite / Next build / ESLint are NOT RUN.
- Actions extraction: PENDING owner upload to `uploads/` and successful workflow confirmation.
- Vercel: PENDING; last owner-confirmed pass recorded remains v5.9.1. Must complete the full Next TypeScript check and production build after extraction.
- Live / phone acceptance: PENDING `/api/version` = v5.10.5; verify each run card shows a collapsed summary inside the correct date, each date with multiple runs has separate summaries, expanded memo / repeats / funnel / notes match that run, pick tables and bet controls remain visible, and Log / War Room remain unchanged.
- Release: v5.10.5 Prediction Ledger Commissioner Summary Disclosure; application marker only. Engine v6 / prompt v6 / playbook v6 unchanged.
- Remaining: resolve a full base SHA when GitHub access is available; upload, confirm Actions and Vercel; complete phone acceptance.

### 2026-12-12 — Neutral Gray Prediction Ledger Disclosure (v5.10.6 candidate)
- Base main SHA: `3a5322a` (partial seven-character prefix from the owner-provided v5.10.0 Vercel log only; full 40-character SHA / current remote `main` were not independently resolved in this sandbox. Working source was verified against the exact v5.10.5 package: 28 paths, CRC pass, 27 payload hashes matched.)
- Changed: `src/components/runs-view.tsx` · `src/lib/release.ts` · `docs/decisions/009-prediction-ledger-commissioner-disclosure.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/operations/SESSION_RECORDS.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Why: the owner noted the magenta commissioner disclosure border / chevron looked like a warning or error and requested the neutral gray styling used by the Agent Transcript.
- Behaviour / decision: restyle only the Prediction Ledger per-run disclosure chrome to the dark `#05080f` surface, subtle `border-white/8`, muted gray chevron (`#5f7089` to `#d7e3f0` when open) and gray memo marker (`#8fa3bd`). Preserve collapsed-by-default behavior, the visible play count, expanded analysis content, semantic cyan / amber accents, prediction table / bet controls, Log and War Room. No API / database / selection / pricing / staking / grading / engine behavior changes. Application marker v5.10.6; engine v6 / prompt v6 / playbook v6 unchanged.
- Verified: v5.10.5 package exact 28-path / CRC / 27 SHA-256 checks; focused shared summary tests 6/6; TSX syntax transpilation; static UI style contract confirms no magenta accent remains in the Ledger disclosure component and the neutral Agent Transcript palette is used; JSON / archive / manifest / payload hash checks. Full app typecheck / full suite / Next build / ESLint NOT RUN because dependencies are unavailable in the reconstructed sandbox.
- Actions extraction: PENDING owner upload and successful workflow run.
- Vercel: PENDING; no post-v5.9.1 owner-confirmed deployment is recorded in this session.
- Live / phone acceptance: PENDING `/api/version` = v5.10.6; verify the Ledger disclosure is visually neutral gray and still expands / collapses independently per run.
- Release: v5.10.6 Neutral Gray Prediction Ledger Disclosure; application marker only. Engine v6 / prompt v6 / playbook v6 unchanged.
- Remaining: upload; verify Actions extraction, full TypeScript / Next production build on Vercel, `/api/version`, then confirm gray styling on phone.


### 2026-12-12 — Automatic scroll to selected Prediction Ledger date (v5.10.7 candidate)
- Base source: `3a5322a` remains a seven-character prefix only from the owner-provided v5.10.0 Vercel log. The current source is reconstructed from the saved base archive and ordered v5.10.0–v5.10.6 packages. Prior v5.10.6 ZIP validation passed at 28 exact paths, ZIP CRC and 27/27 recorded hashes. GitHub raw `main` HANDOFF retrieved in this session was stale at v5.9.1, so no full current remote SHA is claimed.
- Changed: `src/components/ledger.ts` adds `shouldAutoScrollToExpandedDate(previous, next)`; `src/components/runs-view.tsx` stores date header refs and scrolls the newly selected date header after React layout commit; `tests/ledger.test.ts` covers switch / open / close transitions; `src/lib/release.ts` advances the app marker to v5.10.7; the handoff, Bible, map, source inventory, invariants, acceptance docs, decision index, session records and delivery manifest are updated.
- Behavior: when a different non-null date becomes expanded, schedule `scrollIntoView({ block: "start" })` on that date's header using `requestAnimationFrame`. Apply `scroll-mt-24` and respect `prefers-reduced-motion`. No scroll on initial mount or when collapsing. This is a UI-only change and does not alter the date accordion, source data, statistics or betting logic.
- Verified: focused Ledger tests 13/13; pure Ledger helper strict typecheck; TS syntax transpilation for four changed TypeScript / TSX files with zero diagnostics; prior v5.10.6 ZIP verified at 28 paths / CRC / 27 hashes. Final archive checks recorded in `LAST_DELIVERY.json`.
- Not run: full app typecheck, full test suite, Next production build and ESLint because `node_modules` is absent.
- Actions / Vercel / live phone acceptance: pending owner upload, successful extraction, Vercel full TypeScript + production build, `/api/version` v5.10.7 and on-phone verification that switching dates scrolls to the selected date header while respecting reduced motion.
- Release: v5.10.7 application marker only; engine v6 / prompt v6 / playbook v6 unchanged.
