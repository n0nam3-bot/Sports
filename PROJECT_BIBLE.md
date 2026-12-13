# NEONSLIP — Project Bible

> Comprehensive current product, architecture, engine, data, API, testing, operations, known-issue and roadmap reference. Permanent contributor rules are in `AGENTS.md`; the current session entrypoint is `HANDOFF.md`; the current source map is `PROJECT_MAP.md`.
>
> **Historical preservation:** the complete 964-line Bible and all release entries through v5.10.7 remain available at the immutable source revision used for this update: [PROJECT_BIBLE.md at base SHA `45ae2003dffe782c9f41a54c2a499312077a9397`](https://github.com/n0nam3-bot/Sports/blob/45ae2003dffe782c9f41a54c2a499312077a9397/PROJECT_BIBLE.md). The current file consolidates the live technical contract; earlier entries remain accessible in Git history rather than being silently rewritten.

| | |
|---|---|
| **Project** | NEONSLIP — multi-agent sports-betting intelligence and shared prediction ledger. |
| **Repository** | https://github.com/n0nam3-bot/Sports · public · `main`. |
| **Current candidate** | v5.10.8 — Scoreboard Sport and Ledger Reconciliation. |
| **Source base** | `45ae2003dffe782c9f41a54c2a499312077a9397`. |
| **Stack** | Next.js App Router, React, TypeScript, Tailwind, PostgreSQL / Neon, Drizzle, Node `test`. |
| **Production target** | https://sports-silk-rho.vercel.app · deployment for v5.10.8 pending. |
| **Engine / prompt / playbook** | Engine v6 · prompt v6 · playbook v6. |

## 0. Product stance

NEONSLIP is a decision-support and recordkeeping application. It evaluates sports markets, produces forecasts, selects a conservative card under explicit discipline limits, stores released picks in a shared Prediction Ledger and tracks personal placed wagers separately. Passing is a valid result. The application must never manufacture action to fill a card or present a forecast as a placed bet.

## 1. Operating principles

- Market-implied probability is the prior. Deterministic model components adjust that prior using relevant team / fighter information.
- LLMs are bounded reviewers, not pick generators or the source of truth. The core works without visitor-supplied AI keys.
- Preserve sportsbook price provenance separately from model-derived fair prices.
- Keep positive-stake BETs, zero-unit leans, no-stake forecasts, Shadow Lab counterfactuals and private My Bets separate.
- Keep fractional-Kelly sizing, stake rounding, per-game / daily exposure limits, correlation protection and sport validation.
- Never loosen discipline or promote a playbook based solely on volume. Require prospective settled evidence.

## 2. User workflow

1. The War Room loads a slate and full pregame markets.
2. Candidate generation and deterministic pricing run before bounded reviewer input.
3. Selection enforces the active discipline, exposure and deduplication constraints.
4. New positive-unit picks are persisted once in the shared `predictions` table. Zero-unit leans are not wagers.
5. Forecast snapshots are captured independently for eligible games, even when the council passes.
6. `/api/grade` settles eligible pending picks and separately grades forecasts.
7. The Prediction Ledger shows first-released picks grouped by slate date without merging independent runs. Log retains idle / carried context. My Bets contains manually tracked personal wagers and remains private.
8. The Scoreboard separates forecast accuracy from actual shared Ledger BET performance.

## 3. Architecture and ownership

- `src/app/api/*`: HTTP validation, authorization, data retrieval and response shaping.
- `src/lib/engine.ts`: slate → candidates → bounded review → selection → persistence / forecast storage.
- `src/lib/team-model.ts`, `mma-model.ts`, `mma-picks.ts`, `edge.ts`, `selection.ts`: market pricing, sports models, candidate construction, risk and selection.
- `src/lib/grading.ts`: team / MMA settlement rules.
- `src/lib/forecast.ts`: forecast types, scoring, Brier comparison and calibration.
- `src/lib/daily.ts`: unattended forecast capture and grading, with a bounded execution budget.
- `src/lib/ledger-export.ts`: shared Ledger text / CSV export.
- `src/lib/bets.ts`: private My Bets validation and settlement.
- `src/lib/scoreboard-bets.ts`: existing shared BET summary / calibration type and behavior.
- `src/lib/scoreboard-accounting.ts`: v5.10.8 pure sport canonicalization, forecast deduplication and actual BET accounting.
- `src/components/ledger.ts`: Ledger / Log classification, date grouping and daily W–L / NET summaries.
- `src/components/scoreboard-view.tsx`: forecast metrics and separate actual Ledger BET summaries.

## 4. Core data model

The Drizzle model is in `src/db/schema.ts`; `ensureSchema()` in `src/lib/schema.ts` is the authoritative additive runtime SQL bootstrap.

| Table | Purpose | Important contract |
|---|---|---|
| `runs` | One row per pipeline execution. | `is_public` is a legacy public-run-feed flag (K-08), not Ledger visibility. `carried` holds references to existing prediction IDs. |
| `predictions` | Shared Ledger; one row per unique wager. | `dedupe_key` is the wager identity; `units = 0` means lean; outcomes are pending / win / loss / push / void. |
| `user_bets` | Personal My Bets. | Private workspace-scoped overrides / actual placed stakes. Never used by the public Scoreboard. |
| `forecasts` | One pregame forecast per game. | Unique `(slate_date, sport, event_id)`; frozen after grading; no stake. |
| `agents` | Current house playbook record and parameters. | Agent W–L is not forecast W–L or aggregate Ledger W–L. |
| `agent_playbooks` | Archived playbook runs. | Late credits belong to the playbook active when the wager was released. |
| `shadow_evaluations` | Prospective no-stake counterfactuals. | Not wagers and do not change actual Ledger / agent records. |

`dedupeKey` is the stable ledger wager identity and includes slate date, sport, event, category, side, line and any market-specific team / player / stat / segment identifiers. Legacy fight keys normalize the `FIGHT` segment to `FULL`. Never infer wager identity from display text alone.

## 5. Forecast lifecycle and scoring

A forecast is the model's probability for the selected side of a game, recorded alongside the market's no-vig probability where available. It is not a bet: it has no stake and exists whether or not the council releases a play.

Forecasts are recorded pregame for eligible priced team games and eligible bouts. Later pregame runs update pending rows; once graded, the forecast is frozen. `gradeForecasts()` asks whether the selected team / fighter won; draws, ties and no-contests are void and excluded from the decisive forecast W–L.

Scoreboard forecasts use market-anchored engine rows (`engineVersion >= 5`) and preserve the latest 5,000 graded forecast observations. Metrics include W–L / hit rate, average stated probability, Brier score, same-game market comparison, calibration bins and latest results. Forecast sample size counts games, not bets.

## 6. Actual Ledger BET lifecycle

A Ledger BET is a shared row in `predictions` with positive units. Re-runs must respect global `dedupeKey` identity; earlier standing picks are references, not new rows. A zero-unit lean is not a wager. The shared Ledger and private `user_bets` are separate sources with separate ownership / privacy.

`gradePending()` uses the production team / MMA settlement functions. W/L, pending, push and void are separate states. Wins and losses are the only outcomes in the decided hit-rate denominator. Pushes / voids do not become wins or losses.

## 7. Scoreboard contract — v5.10.8

The Scoreboard has two independent populations:

### 7.1 Forecast accuracy

- Include every unique graded forecast, whether or not a BET was placed.
- Normalize known sport aliases before `scoreForecasts()` groups the rows.
- Deduplicate historical alias duplicates by canonical sport + event ID. If event ID is absent, use slate date + normalized matchup. Prefer a graded row over a later pending duplicate. Do not rewrite the database.
- Do not merge distinct leagues / competitions: NBA, NFL, NCAAF, NCAAB, MLB, NHL, UFC, DWCS and PFL remain separate.
- Keep Brier / market comparison, average predicted probability and actual forecast win rate.

### 7.2 Actual Ledger BET performance

- Read the shared `predictions` table only. Never join/filter by `runs.isPublic`; that field is legacy K-08 run-feed metadata and does not define the shared Ledger.
- Never query private `user_bets`.
- Include positive-unit rows only, and only categories `moneyline` and `fight_ml` (team moneyline / fight winner).
- Deduplicate by canonicalized `dedupeKey`, including sport alias normalization and legacy fight `FIGHT` → `FULL` normalization.
- Provide overall and per-sport wins, losses, decided W–L, hit rate, pending, pushes and voids.
- `decided = wins + losses`; hit rate = `wins / decided`, or null when there are no decisions. Pending, push and void do not inflate W/L.
- Overall W–L includes every qualifying settled row even if `modelProb` is unavailable. BET calibration uses only settled W/L rows with finite `modelProb` in `[0,1]`.

### 7.3 API / UI shape

`GET /api/scoreboard` returns the forecast score object, `moneylineBets` as the overall actual BET summary, and `moneylineBySport` as the per-sport actual BET summaries. The client labels forecast and BET rows independently. Cyan is forecast actual win rate, amber is average stated probability, violet is actual settled BET rate only. My Bets never appears in these aggregates.

## 8. Sport identity

`canonicalSport()` normalizes recognized provider / legacy aliases, including NBA, NFL, NCAAF, NCAAB, MLB, NHL, UFC, DWCS and PFL variants. It preserves unknown labels in uppercase rather than forcing them into a known league. Generic labels that could refer to more than one competition must not be collapsed (for example generic `MMA` must not automatically become UFC).

## 9. Ledger / Log presentation

Date grouping is presentation-only. One date may contain multiple separate runs; do not merge their IDs, predictions, owner attribution or transcripts. Only one date accordion may be open. Prediction Ledger hides carried references that were first released elsewhere; Log may retain them as explicitly labelled reference-only context. Neither view may mutate source rows. Daily W–L / NET uses unique first-release positive-unit picks; pending, pushes and voids appear separately; losses subtract the full suggested stake and wins use stored American odds.

## 10. War Room, agents and Shadow Lab

War Room analysis preserves candidate funnel and reviewer attribution. The collapsed commissioner summaries report fresh positive-unit plays and newly risked units only; carried references and leans do not inflate the number. Agent participation telemetry is not agent W–L credit. Strict / Standard / Loose and reviewer TRIM / VETO Shadow Lab outcomes are prospective, no-stake counterfactuals; they do not alter the live selected discipline. Standard remains the live baseline until settled book-priced evidence supports a change.

## 11. Pregame odds and results integrity

Capture a complete two-sided sportsbook quote and provider before kickoff. `/api/slate` and the daily job share the snapshot writer. A later partial response must not erase known fields. After kickoff / final, show only the saved pregame quote / combat context; never relabel live odds as pregame. Historical no-vig fair equivalents must be labelled as estimates, never original sportsbook prices.

## 12. API surface

Key endpoints:

| Path | Purpose |
|---|---|
| `GET /api/slate` | Game board and pregame snapshot persistence. |
| `GET /api/runs` / `POST /api/runs` | Shared Ledger / Log run list and pipeline launch. |
| `GET /api/runs/[id]` | One run and its picks. |
| `POST /api/grade` | Settle bets and grade forecasts. |
| `GET /api/forecasts` | Forecast analysis for date / sport. |
| `GET /api/scoreboard` | Forecast scoring plus separate actual Ledger BET records. |
| `GET /api/ledger/export` | Privacy-safe shared Ledger export. |
| `GET/POST /api/cron/daily` | Secret- or admin-protected daily forecast / grade job. |
| `GET /api/version` | Release marker and feature metadata. |
| `GET /api/health` / `GET /api/diag` | Runtime / provider checks. |
| `GET/POST/PATCH/DELETE /api/bets` | Private My Bets operations. |

## 13. Privacy and security

There are no accounts; the browser workspace ID acts as a bearer credential and is sent through request headers. The server scrubs owner IDs from shared responses. My Bets is scoped to a private workspace ID and must not leak into public Ledger / Scoreboard summaries. Do not serialize API keys, workspace IDs, arbitrary reviewer text, full candidate rows or secrets into public aggregate endpoints.

## 14. Runtime and deployment

Production target: `https://sports-silk-rho.vercel.app`. `DATABASE_URL` is required at runtime. `CRON_SECRET` enables Vercel daily cron after redeploy; `ADMIN_OWNER_ID` enables admin controls. Optional AI provider keys do not affect deterministic core operation. Verify `/api/version`, `/api/health`, `/api/diag` and `/api/scoreboard` after deployment. GitHub Actions extraction, Vercel deployment, live API and phone behavior are separate proof points. Never include workflow files in ordinary update ZIPs.

## 15. Testing

Run `npm install`, `npm test`, `npm run typecheck`, `npm run typecheck:tests`, `npx next build` and `npx eslint .` when dependencies are available. Focused pure helper tests and syntax transpilation are supplemental, not substitutes for the full suite or production build. PGlite / Neon / ESPN / Vercel / phone checks require separate validation.

v5.10.8 focused test: `node --experimental-strip-types --test tests/scoreboard-accounting.test.ts` (5/5 pass). Strict helper typecheck passes. Full suite, full typechecks, Next build and ESLint were not run because the repository dependency tree was not available in the preparation sandbox.

## 16. Known issues and operational follow-up

- **Daily forecast coverage:** confirm `CRON_SECRET` is configured and the production cron is active. A missing secret leaves the scheduled job unavailable; ESPN outages may appear as an empty board despite warnings.
- **Historical Scoreboard reconciliation:** v5.10.8 normalizes aliases and duplicate identities at read time. It does not mutate historical database records. Review the post-deploy counts against Ledger / forecast rows before treating the corrected totals as audited history.
- **Deployment evidence:** v5.10.7 Vercel status and live `/api/version` are not independently confirmed in the current session. v5.10.8 requires fresh Actions extraction and Vercel build.
- **Full validation:** full test suite, app/test typechecks, Next build, ESLint and live Neon / ESPN checks remain pending.

## 17. Roadmap priorities

1. Verify this v5.10.8 release on Actions, Vercel and the live API; compare forecast and actual Ledger W–L by sport against source rows.
2. Confirm daily forecast cron coverage and surface source failures distinctly from genuinely empty slates.
3. Continue the v5.9 strategy-engine audit using prospective settled evidence: injury coverage, sportsbook quote integrity, total-market confirmation, agent activity and playbook evaluation. Preserve conservative release thresholds.
4. Resolve remaining data-quality issues only with regression tests and without mutating valid historical records.

## 18. Historical continuity

The detailed release-by-release log through v5.10.7, including earlier v5.8 Scoreboard calibration, v5.9 strategy safeguards, v5.10 shadow evaluation, Commissioner disclosures, Ledger carry-reference handling and selected-date auto-scroll, is preserved in the immutable base revision linked at the top of this document. The v5.10.8 entry below records the current delta.

### 2026-12-13 — Scoreboard Sport and Ledger Reconciliation (v5.10.8 candidate)

- **Base main SHA:** `45ae2003dffe782c9f41a54c2a499312077a9397`.
- **Changed:** `src/lib/scoreboard-accounting.ts` (new); `src/app/api/scoreboard/route.ts`; `src/components/scoreboard-view.tsx`; `src/lib/release.ts`; `tests/scoreboard-accounting.test.ts` (new); `HANDOFF.md`; `PROJECT_BIBLE.md`; `PROJECT_MAP.md`; `docs/README.md`; `docs/architecture/INVARIANTS.md`; `docs/architecture/SOURCE_INVENTORY.md`; `docs/operations/SESSION_RECORDS.md`; `docs/quality/TESTING_AND_ACCEPTANCE.md`; `docs/decisions/011-scoreboard-sport-and-ledger-reconciliation.md` (new); `docs/operations/LAST_DELIVERY.json`.
- **Why:** the owner reported that Scoreboard sports and W/L statistics did not reconcile. The corrected design makes the two record populations explicit and exposes actual shared Ledger moneyline / fight-winner results by sport.
- **Behavior:** normalize sport aliases before forecast grouping; deduplicate duplicate forecast identities; compute actual Ledger BET W–L from shared `predictions`, with positive-unit / eligible-market filtering and normalized `dedupeKey`; return overall and per-sport BET records. No database migration, My Bets access, selection / pricing / staking / grading / strategy change.
- **Verified:** five focused accounting tests pass; strict helper typecheck passes; changed-file TS / TSX syntax transpilation and API/UI static contract checks pass; ZIP CRC / path / SHA-256 checks recorded in LAST_DELIVERY.
- **Not run:** full npm test, app/test TypeScript checks, PGlite / Neon integration, Next production build and ESLint because project dependencies are unavailable in this sandbox.
- **Actions extraction:** pending owner upload of this ZIP.
- **Vercel:** pending extraction and full production build; no deployment is claimed.
- **Live / phone acceptance:** pending `/api/version` v5.10.8 and reconciliation of sample sports against actual Ledger / forecast rows.
- **Release:** v5.10.8 application marker; engine v6 / prompt v6 / playbook v6 unchanged.
- **Remaining:** complete deployment checks; investigate daily forecast job and confirm historical source coverage.
