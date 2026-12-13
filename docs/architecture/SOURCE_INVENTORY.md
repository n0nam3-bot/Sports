# NEONSLIP — Source Inventory

Generated from the delivered source tree matching the recorded public `main` baseline. Refresh this file whenever routes, modules, components or tests are added, moved or deleted.

## App routes and pages

- `src/app/api/agents/route.ts` — GET roster / playbooks, last-50-run aggregate activity and privacy-safe Shadow Lab summary; PATCH reviewer prompt; POST reset / restore (admin-gated).
- `src/app/api/bets/route.ts` — Personal tracker GET / POST / PATCH / DELETE and CSV export.
- `src/app/api/cron/daily/route.ts` — Protected daily forecasts and grading; fail-closed.
- `src/app/api/diag/route.ts` — Runtime diagnostics across DB, ESPN, MMA and LLM providers.
- `src/app/api/forecasts/route.ts` — Read forecast rows for the requested date, including original two-sided pregame moneylines and provider when available.
- `src/app/api/grade/route.ts` — Settle pending plays and grade forecasts.
- `src/app/api/health/route.ts` — Health probe.
- `src/app/api/keys/test/route.ts` — Probe visitor-supplied LLM keys.
- `src/app/api/ledger/export/route.ts` — Privacy-safe Ledger text / CSV export.
- `src/app/api/runs/[id]/route.ts` — Fetch a run and picks for UI polling.
- `src/app/api/runs/public/route.ts` — Legacy public run feed; UI no longer calls its GET path.
- `src/app/api/runs/route.ts` — List runs and launch a new pipeline run.
- `src/app/api/scoreboard/route.ts` — Forecast skill / market comparison / calibration; latest results include pregame odds snapshots.
- `src/app/api/setup/route.ts` — Bootstrap schema and seed agent roster.
- `src/app/api/slate/route.ts` — Fetch game board and persist / attach full pregame market snapshots for selected date / sports.
- `src/app/api/version/route.ts` — Expose application release and feature marker.
- `src/app/globals.css` — Next.js page / layout / global application styling.
- `src/app/layout.tsx` — Next.js page / layout / global application styling.
- `src/app/page.tsx` — Next.js page / layout / global application styling.

## Components

- `src/components/agents-view.tsx` — Agent roster, playbook history, participation telemetry and aggregate Strict / Standard / Loose + reviewer Shadow Lab UI, shown separately from W–L pick credit.
- `src/components/app-shell.tsx` — Top-level state, tabs, launch / poll / grade flow and view coordination.
- `src/components/bet-control.tsx` — Personal bet controls.
- `src/components/forecast-panel.tsx` — `useForecastRows()` loader and compact saved forecast analysis rendered within the matching Tonight's Board card; not a standalone panel.
- `src/components/keys-modal.tsx` — Visitor AI key / workspace modal.
- `src/components/keys.ts` — Client key storage / request wrapper helpers.
- `src/components/ledger-export.tsx` — Ledger text copy control and clipboard fallback.
- `src/components/ledger.ts` — Pure Ledger / Log classification, section-specific carried-reference visibility, non-destructive slate-date grouping, and unique daily W–L / suggested-unit P&L aggregation.
- `src/components/my-bets-view.tsx` — Personal My Bets workspace view.
- `src/components/runs-view.tsx` — Prediction Ledger / Log grouped by slate date; Ledger hides carried-reference rows, shows date-level W–L / units, renders a collapsed commissioner-analysis disclosure per independent run immediately above its picks, and scrolls a newly opened date header into view after the previous expanded date collapses; Log retains carried references and its existing council context; original run records remain separate.
- `src/components/scoreboard-view.tsx` — Scoreboard with forecast calibration, compact per-sport forecast rows, separate settled moneyline BET W-L / calibration overlay, Brier / market comparison and admin daily-job action.
- `src/components/types.ts` — Client-side API response type mirror.
- `src/components/ui.tsx` — Shared UI primitives.
- `src/components/war-room.tsx` — Control deck, collapsed-by-default commissioner analysis disclosure, released plays / leans, and per-game frozen pregame markets plus saved analysis in Tonight's Board.

## Database

- `src/db/index.ts` — Lazy PostgreSQL pool / database proxy.
- `src/db/schema.ts` — Drizzle tables / JSON types, including `pregame_odds_snapshots` and no-stake `shadow_evaluations`.

## Domain and infrastructure modules

- `src/lib/agents.ts` — Database-backed reviewer playbook lifecycle, seeding, reset / restore, credit and automatic ladders.
- `src/lib/agent-activity.ts` — Pure aggregation of privacy-safe per-run agent activity across the most recent run window.
- `src/lib/shadow-evaluation.ts` — Pure aggregation of Strict / Standard / Loose selection counterfactuals and reviewer TRIM / VETO outcomes; excludes model-priced returns and de-duplicates repeated slate candidates.
- `src/lib/war-room-summary.ts` — Pure new-play / newly-risked summary for the compact War Room disclosure; carried picks and zero / invalid stakes are excluded.
- `src/lib/bets.ts` — Personal My Bets tracker validation, settlement and summary.
- `src/lib/candidate.ts` — Candidate types, clusters, buckets and formatting.
- `src/lib/combat.ts` — Shared fighter-strength helper.
- `src/lib/daily.ts` — Daily forecast / grade job, ET date handling and pregame snapshot capture for unattended upcoming slates.
- `src/lib/discipline.ts` — Strict / Standard / Loose selection configuration.
- `src/lib/edge.ts` — De-vig, EV, Kelly, probability and stake math.
- `src/lib/engine.ts` — End-to-end slate, candidate, review, selection, persistence and forecast orchestration.
- `src/lib/espn.ts` — ESPN site-API fetches and sports payload parsing.
- `src/lib/fighter-stats.ts` — ESPN core API fighter / bout / post-fight stats.
- `src/lib/forecast.ts` — Forecast types, historical moneyline conversion, Brier score, market comparison and calibration.
- `src/lib/pregame-odds.ts` — Pregame market presence / coverage and pregame / saved / legacy fallback selection.
- `src/lib/pregame-snapshot.ts` — Field-by-field odds merge, combat snapshot preservation and backward-compatible JSON payload helpers.
- `src/lib/pregame-snapshot-store.ts` — Shared persistence writer used by `/api/slate` and the daily job.
- `src/lib/scoreboard-bets.ts` — Pure settled moneyline / fight-winner Ledger BET aggregation, deduplication and calibration bins.
- `src/lib/grading.ts` — Team and MMA wager settlement.
- `src/lib/health.ts` — Track-record gates and statistical standing.
- `src/lib/ledger-export.ts` — Ledger text / CSV export with privacy-safe reporting.
- `src/lib/llm.ts` — Optional provider routing and per-request visitor key header.
- `src/lib/markets.ts` — Market catalogue and focus filters.
- `src/lib/mma-model.ts` — Joint MMA probability model and market functions.
- `src/lib/mma-picks.ts` — MMA candidate generation and market / base-rate floors.
- `src/lib/owner.ts` — Owner / workspace identity helpers.
- `src/lib/playbook.ts` — Playbook settings, standings and stricter-only ladder decisions.
- `src/lib/release.ts` — Public release marker and feature manifest.
- `src/lib/review.ts` — Bounded LLM reviewer constraints.
- `src/lib/roster.ts` — Agent roster, specs, prompts and PROMPT_VERSION.
- `src/lib/schema.ts` — Idempotent runtime SQL schema bootstrap / upgrades.
- `src/lib/scrub.ts` — Private owner / workspace data redaction.
- `src/lib/selection.ts` — Council selection, caps, sizing, leans and near-misses.
- `src/lib/team-model.ts` — Market-anchored team-sports probability and candidate model; `forecastTeam()` also preserves the original two-sided pregame moneylines and sportsbook provider on each forecast row.

## Tests and fixtures

The suite is Node `node:test` via `tsx`; integration coverage uses PGlite and fake ESPN. A TypeScript AST inventory currently counts 328 direct `test()` call expressions across 28 test files. This inventory count is not a substitute for runner output and does not claim that the full suite ran.

- `tests/bets.test.ts`
- `tests/daily-job.test.ts`
- `tests/edge.test.ts`
- `tests/agent-activity.test.ts` — participation aggregation is separate from W–L; pre-telemetry runs are not misreported as inactive; public notes exclude arbitrary reviewer / provider text.
- `tests/espn-injury-selection.test.ts` — bounded injury lookups are evenly sampled across the full slate.
- `tests/espn-parse.test.ts`
- `tests/fake-espn.ts`
- `tests/forecast.test.ts` — forecast scoring, exact/fair moneyline conversion, and moneyline snapshot display rules.
- `tests/pregame-odds.test.ts` — full-market snapshot selection, coverage preservation, and no live-price substitution.
- `tests/pregame-snapshot.test.ts` — odds/combat field retention, partial-feed merge and legacy snapshot compatibility.
- `tests/scoreboard-bets.test.ts` — positive-stake market filtering, Ledger deduplication, settled W-L and BET calibration.
- `tests/ledger.test.ts` — Ledger / Log classification, badge count, same-date grouping (no run merge), single-open date toggle, automatic scroll trigger only when a different date opens (not on initial render or collapse), Ledger-only hiding of carried references while Log retains them, and unique date-level W–L / unit-P&L summaries that exclude carried rows and leans.
- `tests/schema-upgrade.test.ts` — verifies full pregame snapshot and shadow-evaluation table bootstrap, additive column upgrade, idempotent identity indexes and JSONB persistence.
- `tests/shadow-evaluation.test.ts` — book-vs-model price accounting, W-L / push / void handling, repeated-run deduplication, actual-card overlap, reviewer trim Brier (applied, non-zero trims only), initially-selected veto eligibility and compile-time Date-only Drizzle insert contract.
- `tests/war-room-summary.test.ts` — shared War Room / Ledger compact label, newly released positive-unit count / newly risked units, carried-row exclusion, rounding, immutability, singular / plural and zero-play formatting.
- `tests/grading.test.ts`
- `tests/helpers.ts`
- `tests/ledger-export.integration.test.ts`
- `tests/ledger-export.test.ts`
- `tests/legacy-schema.ts`
- `tests/markets.test.ts`
- `tests/mma-model.test.ts`
- `tests/mma-picks.test.ts`
- `tests/pipeline.integration.test.ts`
- `tests/playbook.test.ts`
- `tests/playbooks.integration.test.ts`
- `tests/playbooks.pipeline.test.ts`
- `tests/preload-fake-espn.ts`
- `tests/review.test.ts`
- `tests/schema-retry.test.ts`
- `tests/schema-upgrade.test.ts`
- `tests/selection.test.ts`
- `tests/team-model.test.ts`

## Repository-level modules / scripts

- `package.json` — dev, build, lint, typecheck, test and test typecheck commands.
- `vercel.json` — Vercel daily cron and short ignored-build command.
- `scripts/vercel-ignore-build.sh` — changed-path filter for Vercel; skips upload/docs/workflow-only commits and fails open (build) if Git comparison is unavailable.
- `.github/workflows/unpack-update.yml` — protected ZIP inbox workflow (separate installation).
- `src/lib/release.ts` — release marker and features returned by `/api/version`.
- `HANDOFF.md`, `AGENTS.md`, `PROJECT_MAP.md`, `PROJECT_BIBLE.md` — operating records and project documentation.

## Navigation rule

Before editing any path, read the whole current file and trace imports/callers/tests from the current commit SHA. This inventory is a map, not proof that a symbol has no other runtime references.
