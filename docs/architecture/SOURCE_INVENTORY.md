# NEONSLIP — Source Inventory

Generated from the v5.10.8 candidate source delta against `45ae2003dffe782c9f41a54c2a499312077a9397`. Refresh when routes, modules, components or tests are added, moved or removed.

## App routes and pages
- `src/app/api/agents/route.ts` — roster, playbooks, participation telemetry and aggregate Shadow Lab view.
- `src/app/api/bets/route.ts` — private My Bets tracker.
- `src/app/api/cron/daily/route.ts` — protected daily forecasting and grading.
- `src/app/api/forecasts/route.ts` — saved game forecasts.
- `src/app/api/grade/route.ts` — settles pending wagers and grades forecasts.
- `src/app/api/ledger/export/route.ts` — privacy-safe shared Ledger text / CSV export.
- `src/app/api/runs/route.ts` — list shared Ledger / Log runs and launch pipeline runs.
- `src/app/api/scoreboard/route.ts` — forecast skill and market comparison; returns distinct overall and per-sport actual Ledger BET aggregates.
- `src/app/api/slate/route.ts` — game board and frozen pregame market snapshots.
- `src/app/api/version/route.ts` — public release marker.
- `src/app/api/runs/public/route.ts` — legacy public-run feed; not a Ledger visibility gate.

## Components
- `src/components/app-shell.tsx` — tabs and top-level workflow state.
- `src/components/agents-view.tsx` — agent roster, playbook history, activity telemetry and Shadow Lab summaries.
- `src/components/forecast-panel.tsx` — saved forecast analysis inside its matching Tonight's Board game card.
- `src/components/ledger.ts` — pure Ledger / Log classification, carried-reference visibility and date grouping.
- `src/components/runs-view.tsx` — date-grouped Prediction Ledger / Log UI, run-level analysis disclosures and selected-date scroll.
- `src/components/scoreboard-view.tsx` — forecast calibration, compact forecast sport rows, separate actual Ledger BET W–L / calibration and actual BET W–L by sport.
- `src/components/my-bets-view.tsx` — private personal bet tracker.
- `src/components/types.ts` — client-side API response type mirror.
- `src/components/war-room.tsx` — slate board, candidate cards, reviewer analysis and bet controls.

## Database
- `src/db/index.ts` — lazy PostgreSQL pool / Drizzle proxy.
- `src/db/schema.ts` — Drizzle table definitions and JSON types.
- `src/lib/schema.ts` — authoritative additive runtime SQL bootstrap.

## Domain and infrastructure modules
- `src/lib/agents.ts` — playbook lifecycle, grading credit and ladders.
- `src/lib/agent-activity.ts` — privacy-safe per-run participation aggregation.
- `src/lib/shadow-evaluation.ts` — no-stake Strict / Standard / Loose and reviewer TRIM / VETO counterfactual aggregation.
- `src/lib/war-room-summary.ts` — pure fresh-play / newly-risked summary.
- `src/lib/bets.ts` — private My Bets validation / settlement.
- `src/lib/daily.ts` — daily forecast / grade job and pregame snapshot capture.
- `src/lib/edge.ts` — de-vig, EV, Kelly, probability and stake calculations.
- `src/lib/engine.ts` — pipeline orchestration and forecast / pick persistence.
- `src/lib/espn.ts` — ESPN feed retrieval, sport parsing and injury / result data.
- `src/lib/forecast.ts` — forecast types, historical moneyline conversion, Brier, market comparison and calibration.
- `src/lib/grading.ts` — team / MMA wager settlement.
- `src/lib/pregame-odds.ts` — safe pregame / saved / legacy quote selection.
- `src/lib/pregame-snapshot.ts` / `pregame-snapshot-store.ts` — odds merge and shared snapshot persistence.
- `src/lib/scoreboard-bets.ts` — existing settled moneyline / fight-winner Ledger BET summary type and calibration behavior.
- `src/lib/scoreboard-accounting.ts` — v5.10.8 pure canonical sport aliases, forecast event dedupe, positive-unit shared Ledger filter, dedupeKey normalization, overall / sport W–L and calibration aggregation.
- `src/lib/release.ts` — version / feature manifest.

## Tests and fixtures
- The suite uses Node `node:test` via `tsx`; integration tests use PGlite and fake ESPN. The v5.10.7 baseline inventory records 328 direct `test()` expressions across 28 files; this package adds one new focused test file and five test cases. Source counts do not substitute for runner output.
- `tests/scoreboard-accounting.test.ts` — sport aliases, distinct promotion boundaries, forecast event dedupe, actual Ledger filtering, normalized duplicate wager keys, W/L denominator, pending / push / void and calibration.
- `tests/scoreboard-bets.test.ts` — prior positive-stake market filtering, Ledger de-duplication, settled W–L and BET calibration regression coverage.
- `tests/forecast.test.ts` — forecast scoring, fair moneyline conversion and pregame snapshots.
- `tests/ledger.test.ts` — Ledger / Log split, carried refs, date grouping and daily W–L / NET units.
- `tests/pipeline.integration.test.ts` — complete pipeline against PGlite and fake ESPN.
- `tests/grading.test.ts` — team and MMA settlement.
- `tests/shadow-evaluation.test.ts` — shadow variants, settlement and duplicate handling.
- `tests/schema-upgrade.test.ts` — additive schema upgrade and idempotence.
- Other tests cover selection, edge, team / MMA models, playbooks, providers and daily job.

## Scoreboard accounting data contract
- Forecast side: `forecasts` rows with `engineVersion >= 5` and outcome `win` / `loss`; aliases are normalized before scoring; one canonical game contributes once.
- Actual BET side: shared `predictions` table; `units > 0`; category `moneyline` or `fight_ml`; de-duplicate on normalized `dedupeKey`; never read `user_bets` or filter on `runs.isPublic`.
- `wins + losses` is `decided`; pushes, voids and pending are separate. Calibration bins require settled W/L and finite `modelProb` in `[0,1]`.
- API fields: `moneylineBets` is the overall `MoneylineBetSummary`; `moneylineBySport` is the array of `MoneylineBetSportSummary` rows.

## Navigation rule
Before editing a path, read the complete current file and trace imports, callers and tests from the current full commit. This inventory is a map, not proof that a symbol has no other runtime references.
