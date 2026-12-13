# NEONSLIP — Testing and Release Acceptance

## Local project checks

Run in the sandbox (not on the owner's phone):

```bash
npm install
npm test
npm run typecheck
npm run typecheck:tests
npx next build
npx eslint .
```

`package.json` defines `test`, `typecheck`, `typecheck:tests`, `build` and `lint` (the `lint` script is `eslint .`). No lockfile is present in the recorded repository snapshot; do not invent `npm ci` instructions until a lockfile exists.

## Recorded baseline at v5.5.1

- 275 / 275 tests passed (roughly 120 seconds).
- Application TypeScript and test TypeScript checks passed.
- `next build` passed on the recorded clean source snapshot.
- ESLint had 4 pre-existing errors and 1 warning (K-04); avoid adding new lint issues.
- Tests use fake ESPN and PGlite; they do not validate the live ESPN feed, live Neon database, Vercel deployment or real phone layout.

These are historical results. Each delivery must report commands actually run in the current sandbox and any environment limitation. Never label a historical baseline as freshly verified.

## Which tests to extend

- Pricing / edge / gates / staking: `edge.test.ts`, `selection.test.ts`, `team-model.test.ts`, `mma-model.test.ts`, `mma-picks.test.ts`.
- Grading / ledger / reruns: `grading.test.ts`, `ledger.test.ts`, `ledger-export.test.ts`, integration pipeline tests.
- Schema: `schema-upgrade.test.ts`, `schema-retry.test.ts`.
- Daily job / secret guard / dates: `daily-job.test.ts`.
- Forecasts / Scoreboard: `forecast.test.ts` plus pipeline integration coverage. Confirm raw two-sided pregame moneylines and provider are saved, migration adds nullable columns to an existing database, exact book prices take priority, the `side` field orients historical no-vig fair fallback correctly, and Latest Results labels the fallback as fair rather than original book odds. Verify a live/final Tonight's Board card keeps its saved forecast visually undimmed while the pregame context is faded.
- Agent specs / playbook lifecycle: `playbook.test.ts`, `playbooks.integration.test.ts`, `playbooks.pipeline.test.ts`.
- ESPN parsing: `espn-parse.test.ts` and fake ESPN fixtures.

See PROJECT_BIBLE §15 for scenario details and mutation-testing lessons.

## v5.8.1 Scoreboard TypeScript build correction

- The first Vercel deployment attempt for source commit `742f303a38475eb1f8ca109d7736885941e645e8` completed the Next.js production compilation, then failed TypeScript at `src/components/scoreboard-view.tsx:52:32` with `Cannot find name 'MoneylineBetSummary'`.
- The component uses the exported `MoneylineBetSummary` interface in two helper signatures. It must import the type explicitly from `@/lib/scoreboard-bets`; `src/components/types.ts` importing the same type for `ScoreboardC` does not place that identifier in the component's scope.
- The correction is an `import type` only, erased from the runtime bundle. It must not alter scoreboard data, rendering, Ledger queries, forecast calibration or betting behaviour.
- Targeted validation in the preparation sandbox: strict no-emit type check of the actual exported `MoneylineBetSummary` contract passed; `scoreboard-view.tsx` syntax transpilation passed with zero diagnostics.
- Full `npm run typecheck`, `npm test`, `npm run typecheck:tests`, `npm run build` and `npm run lint` were not run locally because the project dependencies are unavailable. A fresh Vercel build after extraction is the required full application TypeScript / production-build verification. Do not treat the original failed build as a pass.

## v5.8.2 Scoreboard forecast-accuracy visual clarity

- In **Forecast accuracy by sport**, use one cyan horizontal bar for the actual win rate and an amber vertical marker for average predicted probability. Use the exact labels **Actual win rate** and **Avg predicted probability** in both the legend and the displayed values.
- Show the sample as a count of **graded forecasts**, not bets or generic games. Visually de-emphasize sports with fewer than 10 forecasts and retain the explicit small-sample warning.
- Keep the calibration chart's visual semantics identical: cyan = actual forecast win rate, amber = average predicted probability, violet = actual settled BET win rate. The accompanying text must explain that all forecasts count regardless of whether a bet was placed, while violet is only qualifying settled Ledger BETs.
- Verify that the marker is omitted when average predicted probability is null, all displayed widths / marker positions stay within 0–100%, and mobile rows remain readable without horizontal overflow.
- This is a presentation-only release. Forecast values, sample counts, calibration calculations, Ledger BET W–L, scoring, API and betting behaviour must remain unchanged.

## Infrastructure acceptance

Before shipping an update-pipeline change:
- Parse `vercel.json` and preserve the cron schedule.
- Validate workflow YAML structure and confirm trigger / branch / permission / concurrency.
- Test the ZIP extractor on valid repo-relative paths and hostile ZIP entries (traversal, absolute, protected workflow, secrets, symlink, duplicate, size / count).
- Test Vercel `ignoreCommand` against upload-only, docs-only, app-source, build-config and missing-parent cases.
- Verify archive paths exactly match the project tree and include complete files.
- Keep first Actions run, Vercel deploy, live API and phone acceptance marked unverified until actually checked.

## Current test inventory

- A TypeScript AST inventory currently counts 327 direct `test()` call expressions across 28 test files. This is a source inventory only, not a claim that the full suite ran in the current delivery. Report actual runner output separately.

## v5.6.0 War Room / Scoreboard acceptance

- Run `npm test`, `npm run typecheck`, `npm run typecheck:tests`, `npx next build` and `npx eslint .` after dependencies can be installed. The current delivery session could not run these commands because dependency installation timed out; do not treat proposed test edits as executed test results.
- On the phone after deployment, verify the old standalone All Games forecast section is gone; each forecast appears only in the matching Tonight's Board card; the analysis remains readable for live and final games; latest results show away/home odds and provider for new records; historical rows use the no-vig fair label.
- Verify the database bootstrap against an existing v5.5.x database: it must add `home_ml`, `away_ml`, and `odds_provider` without requiring a manual migration or changing existing rows.
- Live Vercel deployment, database migration and phone acceptance remain pending until observed.


## v5.10.2 Prediction Ledger carried-reference visibility acceptance

- A date-grouped Ledger run renders only fresh predictions (`carried !== true`). A row flagged carried must not appear faded, greyed, or otherwise in the Ledger table.
- A run that also carries earlier selections may still appear because it released fresh rows; its carried rows are omitted and its per-run visible counts are derived from fresh rows only.
- Repeat-only runs remain in Log. Their carried references and the “Earlier Ledger picks · reference only” notice remain visible there.
- Source run / prediction records are not deleted, rewritten, merged or reordered. Dedupe, grading, settled W-L / P&L, export and personal bet controls remain unchanged.
- Focused checks in this package: Ledger tests 9/9 and Shadow Lab tests 9/9 (18/18 combined). Pure Ledger helper strict typecheck and changed-file syntax checks pass. Full app typecheck, full suite, PGlite / Drizzle integration, Next production build and ESLint remain NOT RUN until dependencies / Vercel are available.
- Post-deploy phone acceptance: open Ledger and verify no carried rows; open Log and confirm repeat references remain; check a date containing multiple independent sport runs and confirm they remain separately identifiable.

## v5.7.0 Pregame Odds + Date-Grouped Ledger acceptance

- Runs with the same `slateDate` appear under one date panel even when NBA, NHL, NFL or other sports were run separately. Opening that panel shows all of its independent runs and prediction tables together.
- Each child run retains its own ID, Official / Community identity, sport labels, run time, council output, transcript, picks, grading and personal bet controls. Date grouping must not merge records or change Ledger statistics / export.
- The newest date panel opens by default; the date panel can be collapsed / reopened; sport, engine, section and ownership filters still filter the underlying runs before grouping.
- In Prediction Ledger, no row flagged `carried: true` may render; date groups continue to show each independent run and the pick only where it was first released. Ledger per-run row counts / record summaries must be based on visible fresh predictions, with no gray carried rows or carried-reference labels.
- In Log, repeat-only runs with `carried` predictions continue to show the explicit “Earlier Ledger picks · reference only” explanation and individual carried rows. Carried references do not become new picks and are not counted again. Passes / failures with no carried rows remain separately identified. Switching sections must not mutate the source `RunC` objects or change grading, dedupe, export or My Bets.
- Tonight's Board uses a complete two-sided current quote before kickoff, otherwise a complete saved pregame pair. Live / final cards use only the saved pair; never stitch partial quotes or substitute a live quote. Missing / incomplete snapshots remain unavailable rather than fabricated.
- Focused source tests: `tests/ledger.test.ts` date-grouping contract (7/7); `tests/forecast.test.ts` pregame snapshot / odds-selection contract (16/16). Full `npm test`, app/test typecheck, Next build and ESLint must be run after dependencies are available; do not infer them from syntax transpilation.


## v5.8.0 Full Pregame Markets + ML Scoreboard acceptance

- Load `/api/slate` while representative games are pregame and verify rows are written to `pregame_odds_snapshots` with provider, ML, spread / spread prices, game total / over-under prices, team totals and `teamTotalsDerived`. A later partial quote must not overwrite a fuller saved quote.
- After the same games go live and final, Tonight's Board must continue to show those original saved pregame lines; it must never show a live quote under a pregame label. Existing games without a full snapshot may show the stored forecast moneyline only, and must not invent spread / totals.
- The Prediction Ledger must have at most one expanded date. Opening a second date closes the first; tapping the open date closes it. Same-date runs remain separate.
- Scoreboard top-level and per-sport cards show average stated ML probability, ML hit rate, sample count and actual-minus-call pp gap; Brier and market comparison remain visible. Small samples are explicitly described as descriptive, not proof. Latest results identify each selected team/fighter and its ML probability.
- Automated checks added: `tests/pregame-odds.test.ts`, extended `tests/ledger.test.ts`, `tests/forecast.test.ts`, and `tests/schema-upgrade.test.ts`. In this preparation environment, 29 dependency-free forecast / odds / Ledger tests and TypeScript transpile syntax ran successfully. PGlite schema upgrade, full app suite, app/test typechecks, Next build and ESLint were not run because `node_modules` is absent.
- Owner phone acceptance is required after deployment; database snapshot creation is lazy on first `/api/slate` request through `ensureSchema()`.


## v5.8.1 Pregame Market Recovery + BET Calibration acceptance

- Verify both `GET /api/slate` and the scheduled/manual daily job call the shared snapshot writer while events are pregame. Confirm snapshots are keyed by date, sport and event ID; the daily capture path must work without a visitor opening the War Room.
- On the same pregame event, verify sportsbook provider, spread / spread juice, both moneyline sides, total / over-under prices, both team totals and the derived-team-total flag persist. A later partial feed must not erase any known populated field.
- For UFC / DWCS / PFL, verify saved `combat` values include scheduled rounds, finish / decision probabilities, expected rounds and round-total projections. Confirm a live/final `/api/slate` response restores the frozen values from `__pregameCombat` while current live odds are never labelled pregame.
- Existing v5.8.0 snapshot rows remain readable; no schema change is required for `__pregameCombat`. Games already live before any pregame capture remain unavailable for markets never previously stored.
- Scoreboard total moneyline BET W-L includes only positive-unit public Ledger `predictions` in `moneyline` or `fight_ml`, deduplicated by `dedupeKey`. Confirm zero-unit leans, spreads/totals/props, duplicate carried rows and personal `user_bets` do not count. Pending, push and void rows are displayed separately and excluded from hit-rate denominator.
- Scoreboard forecast calibration still counts every graded forecast regardless of betting status. Purple BET calibration bars count only settled W/L moneyline bets with valid saved `modelProb`; amber is stated probability and cyan is forecast actual. Samples under 10 remain explicitly cautionary.
- Sport summary uses compact rows comparing mean stated probability with actual forecast hit rate and sample size, not the old large per-sport cards.
- Focused source tests: `tests/pregame-snapshot.test.ts` and `tests/scoreboard-bets.test.ts`; full project tests / typechecks / build / lint and live Neon/Vercel/phone acceptance must be recorded separately.


## v5.9.0 Strategy Pipeline Integrity & Agent Activity acceptance

- Injury enrichment selects up to the configured lookup cap at evenly spaced positions across the full slate, not the earliest games only. A successful empty injury response sets `injuriesChecked=true`; failed / absent responses remain unknown. Verify unknown injury games still receive the market-anchored forecast, no MEDIC adjustment, a 1.5pp higher selection EV hurdle and a 25% candidate-trust reduction.
- Verify spread / total candidate generation requires the real line and both actual side prices. A missing price skips only that market and does not invent `-110` or suppress an independent valid moneyline. Model-priced derivative markets remain explicitly flagged.
- For total confirmation, verify SHARP price checks do not increment directional `agree`; Standard / Strict minimums remain unchanged and a rejected total explains the missing independent direction signal.
- Verify sport reviewer backing is recorded only for a valid `KEEP` for that candidate. `TRIM` / `VETO` affect the review and activity counts but do not claim that the reviewer backed the released wager. STRATEGA convergence / CONTRARIAN underdog heuristics remain separately attributed.
- `/api/agents` should show aggregate activity over the last 50 runs: status, reviewer calls, games/candidates reviewed, explicit candidate backing, keep/trim/veto and released-pick participation. Historical runs without activity should show `not_seen`. W–L and activity must remain distinct. Confirm the activity payload does not expose `ownerId`, workspace identifiers, matchups, picks, odds, prompts or credentials. Public notes must use fixed templates and aggregate counts, never arbitrary LLM commentary or provider exception strings.
- Confirm an otherwise eligible playbook can be reevaluated by `gradePending()` when there are no pending wagers; new playbook starts at 0-0 and archives the old record. Keep the 20 / 40 sample thresholds, seven-day minimum and stricter-only ladder.
- Focused tests run in this preparation sandbox: `agent-activity`, `espn-injury-selection`, `review`, `team-model` = 42/42. A PGlite integration test for no-pending reevaluation is added in `playbooks.pipeline.test.ts` but was not run; this environment lacks Drizzle / PGlite / project dependencies. The separate `playbook.test.ts` also could not be executed because its import of `drizzle-orm` cannot resolve in this sandbox. Full suite, app/test typecheck, Next production build and ESLint remain unrun.
- No database migration is expected: activity is an additive optional field in the existing `runs.council` JSONB. Engine version increments to 6; `PROMPT_VERSION` and playbook version remain 6 to preserve existing histories.
- Live acceptance after upload: inspect an NBA/NCAAB/NHL mixed slate with more games than the injury cap; verify reports are distributed through the full slate and unknowns carry guardrail note; inspect incomplete spread/total quote; inspect Roster on LLM-enabled and heuristic-only runs; confirm no-pending daily grade path triggers a scheduled playbook review. Validate real ESPN, Actions, Vercel, production DB and phone behaviour separately.
- Shadow grading for reviewer veto/trim candidates and alternate discipline card comparison is deferred. Activity counts must not be treated as skill or as proof that the model is more accurate.

## v5.9.1 Team forecast pregame moneyline provenance

- Every team-sport forecast must carry `homeML`, `awayML` and `oddsProvider` from the same original `GameInfo.odds` quote used to produce `pMarket`. The raw American prices are not de-vigged, recalculated or inferred from probabilities.
- Missing quote fields remain `null`; do not stitch two sources or add a synthetic quote. `pMarket` remains the selected side's vig-free probability and continues to drive the existing probability calculation.
- `tests/team-model.test.ts` pins an original `-165 / +145` quote and its `Verified Sportsbook` provider to the forecast record. MMA forecast construction must continue satisfying the same `GameForecast` contract.
- This fix changes only forecast metadata persistence / provenance, not forecast probabilities, selection, staking, bet release or the engine version.
- Targeted verification for the package: `tests/team-model.test.ts` + `tests/forecast.test.ts` = 45/45. The full app typecheck and Next production build remain mandatory on Vercel; the sandbox lacks the project dependencies required to run them.



## v5.10.0 Prospective Strategy Shadow Lab

- Verify `shadow_evaluations` is created on an existing database and `pre_review_selected` is added idempotently. The PGlite schema-upgrade test exercises insert / read / duplicate protection; it requires project dependencies.
- Verify Strict, Standard and Loose counterfactual cards replay the same pre-review team candidates, regenerate discipline-specific MMA candidates, and reuse the same run's health, knobs, market filter and ledger limits. Shadow candidates must never be sent through `finishRun()`.
- Verify reviewer trims / vetoes are captured only from validated review output, with no raw reason / prompt text. Veto outcomes count only applied vetoes against initially selected candidates.
- Verify shadow grading reuses the existing team / MMA settlement functions but updates only `shadow_evaluations`. It must not affect actual predictions, personal bets, P/L, agent ratings, playbook records or auto-upgrades.
- Verify the public Roster response contains only aggregate-required columns / metrics. Confirm no matchup, pick, line, grade payload, run id, owner id, reviewer text or credentials are serialized.
- Confirm model-priced observations are excluded from hypothetical yield; pending, pushes and voids are excluded from decisive hit rate / return; repeated slate candidates are counted once.
- Use prospective, settled book-priced samples to compare Strict, Standard and Loose. Treat under-20 book-priced decisions as provisional. No shadow statistic automatically changes live release rules.


## v5.10.1 Shadow Lab timestamp insert contract

- `NewShadowEvaluation.startTime` must be a JavaScript `Date` because Drizzle's `timestamp(..., { withTimezone: true })` insert value type accepts `Date`, not `Date | string`. Keep the broader `ShadowEvaluationRecord.startTime` type for rows that may be serialized / deserialized; do not reuse it as an insert type.
- `tests/shadow-evaluation.test.ts` includes a TypeScript `@ts-expect-error` assertion proving that a string cannot be assigned to `NewShadowEvaluation["startTime"]`. The actual row factory in `src/lib/engine.ts` already creates `new Date(c.game.startTime)`; the defect was the wider annotation, not a runtime timestamp conversion.
- Acceptance: strict application typecheck and `next build` must pass on Vercel. Focused shadow aggregation tests and changed-file syntax checks are supplemental and do not replace the full typecheck.

## v5.10.3 — Daily Ledger performance and three-discipline Shadow Lab

- In Prediction Ledger, each slate-date header displays combined W–L and explicitly labelled NET suggested-stake unit P&L across that date's separate runs. Duplicate `dedupeKey` rows count once; `carried` references, zero-unit leans and non-staked rows do not count. Pending, push and void counts appear separately; W–L includes only decisive wins/losses.
- Losses subtract the full suggested stake from unit P&L. Wins use the stored American price. The daily summary follows the active All / Official / Community, sport and engine filters. Actual placed stakes/prices remain in My Bets.
- Strategy Shadow Lab shows Strict, Standard and Loose as no-stake alternatives from the same pre-review slate. Each has separate sample / W–L / book-priced yield / Brier stats. The production-selected discipline is not changed by these shadow results.
- Focused acceptance: `tests/ledger.test.ts` daily summary, duplicate suppression, carried / lean exclusion, pending / push / void handling and positive / negative NET P&L; `tests/shadow-evaluation.test.ts` separate Strict / Standard / Loose aggregation; full Next TypeScript / production build and phone acceptance after Actions extraction.

## v5.10.4 War Room commissioner summary disclosure acceptance

- The commissioner analysis panel immediately above the pick cards is a native `<details>` disclosure and starts collapsed on initial render. The visible summary remains above the picks and reads the number of newly released positive-unit plays plus newly risked units (for example, `4 PLAYS · 2.5u RISKED`).
- Expanding the summary reveals the existing commissioner headline / memo, total exposure and probability metrics, earlier-ledger repeat references, candidate funnel and near-miss / data-gap notes. Collapsing it hides that analysis only; pick cards and bet controls remain visible and usable.
- The disclosure is keyboard accessible through the native `<summary>` control, exposes a descriptive accessible label, and shows a changing show / hide affordance. It has no `open` attribute by default.
- The compact count and risk amount exclude carried picks, zero-unit leans, non-finite stake values and non-positive stakes. Carried context does not inflate new plays or newly risked units. Summary generation does not mutate source predictions.
- No API, database, selection, discipline, staking, transcript, grading or Ledger behavior changes.
- Focused checks in this package: `tests/war-room-summary.test.ts` (5 tests) and TSX syntax transpilation. Full application typecheck, full suite, Next production build and ESLint remain separate acceptance gates.

## v5.10.5 Prediction Ledger commissioner disclosure acceptance

- Expand a date in Prediction Ledger. Each child run has its own collapsed commissioner disclosure immediately above its own pick table; a date with multiple sport runs shows separate summaries for each run.
- The compact summary displays `N PLAYS · Nu RISKED`, counting only new positive-unit rows for that run. Carried references, zero-unit leans, invalid values and picks belonging to another run do not increase its count or risk. A run with no fresh wager reads `NO NEW PLAYS · 0u RISKED`.
- The disclosure starts collapsed. Expanding it shows the matching run’s commissioner headline / memo, exposure and average probability when present, repeated standing picks, candidate funnel, data-gap counts and near-miss / risk notes. The run’s pick table, bet controls and Agent Transcript remain visible outside it.
- Ledger summaries are per run, not merged at the date level. Changing the Ledger section, sport / engine / ownership filters, or date accordion must not mutate the source runs or change W-L / unit P&L.
- Log behaviour remains unchanged, including expanded council context, carried-row labels and the earlier-Ledger-reference explanation. War Room disclosure remains unchanged.
- Focused formatting tests: `tests/war-room-summary.test.ts`; syntax / static disclosure contract and ZIP checks are recorded in `docs/operations/LAST_DELIVERY.json`. Full Next.js typecheck/build, full suite and phone acceptance must be checked separately.

## v5.10.6 Neutral Gray Prediction Ledger disclosure acceptance

- In Prediction Ledger, each run's commissioner disclosure keeps the same compact label and collapsed-by-default native `<details>` behavior introduced in v5.10.5.
- The disclosure frame uses a dark neutral surface and subtle gray border; the chevron and commissioner memo marker use muted gray tones matching the Agent Transcript. No magenta / pink warning accent is used for this neutral control.
- The visible play count, expanded memo / metrics / repeats / funnel / risk notes, pick table, bet controls and Agent Transcript remain unchanged. Cyan standing-pick references and amber risk notes retain their semantic meanings.
- The War Room disclosure and Log behavior are unchanged. No API, database, selection, price, stake, grading or playbook behavior changes.
- Static UI contract: assert the Ledger disclosure class contains the neutral surface / border tokens, the chevron uses gray tokens, and no `#ff3d81` remains within `LedgerCommissionerDisclosure`. Full Vercel typecheck / Next build and phone visual acceptance remain separate checks.


## v5.10.7 automatic Ledger date navigation

- With a long date expanded (including a commissioner disclosure or Agent Transcript), opening another slate date must automatically scroll the newly selected date header to the top of the viewport after the old date collapses. The scroll target must be the header for the selected date, not the run body or a transcript.
- The date header has a scroll margin that prevents it being hidden behind the application header. Use smooth scrolling unless `prefers-reduced-motion: reduce` is active.
- Initial page render with the most recent date already open must not jump. Collapsing the currently open date must not scroll. Re-opening a date after a section/filter reset must scroll to the newly opened date.
- Only one date remains open. Same-date run cards, their commissioner disclosures, pick tables, bet controls, Agent Transcripts and daily W–L / NET summaries remain unchanged.
- Focused Ledger tests: 13/13 pass; pure Ledger helper strict typecheck passes; changed-file TypeScript syntax transpilation reports zero diagnostics. Full app typecheck, Next production build and ESLint remain separate Vercel acceptance checks.
