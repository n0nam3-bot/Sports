# Decision 005 — Pregame combat snapshots and Scoreboard BET calibration

**Date:** 2026-12-09  
**Release:** v5.8.1 — Pregame Market Recovery + BET Calibration  
**Base `main` SHA:** `73b8469fcd580dd23e530d2a22ba1b27e3677b1e`

## Context

The v5.8.0 snapshot writer ran only when the interactive `/api/slate` route was requested. The unattended daily forecast job loaded the same pregame ESPN data but did not persist its sportsbook prices. In addition, `GameInfo.combat` (scheduled rounds, finish/decision projections, expected rounds and round-total model) is a separate object from `GameInfo.odds`, so it was not frozen with the sportsbook snapshot. As a result, a game that was known before kickoff could lose last-known pregame values on the live/final War Room board.

The Scoreboard also presented forecast calibration and a large per-sport forecast record, but did not separately show the results of released moneyline bets. Forecasts and bets answer different questions and must never be combined into one denominator.

## Decision

1. Introduce `storePregameSnapshots()` as the single writer used by both `/api/slate` and `runDailyJob()`. This makes the daily job a background capture path even when the owner never opens the War Room.
2. Persist combat projection data under `__pregameCombat` inside the existing `pregame_odds_snapshots.odds` JSONB payload. No new database column or migration is needed. Legacy rows remain valid.
3. Merge each market field independently, preferring a newer populated value and retaining saved values omitted by partial feeds. Apply the same preservation rule to combat-model properties and arrays. Never source a saved pregame value from an in-play feed.
4. Restore the saved combat projection to `GameInfo.combat` after kickoff/final so the existing War Room presentation can continue to show rounds, finish and totals. The existing sportsbook pregame selector remains responsible for prices.
5. Extend `/api/scoreboard` with an anonymous aggregate over the public Ledger `predictions` table, restricted to positive-unit `moneyline` and `fight_ml` rows. Dedupe by `dedupeKey`; exclude leans, non-moneyline markets and the personal `user_bets` tracker. Count W/L as the decided hit-rate denominator; report pending, push and void separately.
6. Keep forecast calibration over all graded forecasts. Overlay a distinct actual-BET result bar by probability band only for settled moneyline BETs with valid `modelProb`. Replace large sport cards with compact rows showing forecast average probability, forecast hit rate and sample size.

## Consequences and limits

- Previously live games are not retroactively populated with missing spread, totals or combat lines. The new capture path protects future events only when at least one pregame ingestion runs before kickoff and database persistence succeeds.
- Snapshot persistence errors are logged and do not make the slate route or forecast job fail; an event without a successful write is not guaranteed to retain data after kickoff.
- The public Scoreboard shows aggregate released Ledger results but selects no owner/workspace identifiers and exposes no individual private tracker rows.
- Small per-band and per-sport samples remain noisy; fewer than 10 observations are explicitly cautioned.
- Engine version, prompt version, selection thresholds, staking and release decisions are unchanged.

## Verification required

Focused helper tests cover combat capture, partial-market preservation, legacy compatibility, wager category/stake filtering, deduplication, settlement states and BET calibration. Database integration, full suite, application/type test checks, Next build, lint, Actions extraction, Vercel deployment and phone acceptance remain separate checks and must not be inferred from the focused tests.


## Follow-up presentation refinement (v5.8.2)

The per-sport comparison uses the same visual language as the probability-calibration chart: a cyan bar represents actual win rate and an amber vertical marker represents average predicted probability. The legend and values use the plain-language labels **Actual win rate** and **Avg predicted probability**; sample counts explicitly say **graded forecasts**. The calibration chart reuses those same cyan / amber meanings, while violet remains reserved for the distinct actual settled BET win rate. This is display-only: forecast aggregation, calibration, BET qualification and scoring are unchanged.
