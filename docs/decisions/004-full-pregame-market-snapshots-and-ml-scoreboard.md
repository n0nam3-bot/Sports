# Decision 004 — Full pregame market snapshots and ML scoreboard

**Date:** 2026-12-09  
**Status:** Implemented in v5.8.0 candidate; live database / phone acceptance pending.

## Context

The War Room already preserved the two sportsbook moneylines in forecast rows, but spread, game total and team totals were read from the current ESPN slate response. When ESPN changed a game to live, those current market fields disappeared and the board rendered dashes. The Ledger also allowed more than one date group to remain open, and the Scoreboard did not expose its already-computed average model probability by sport.

## Decision

1. Add `pregame_odds_snapshots`, an additive global table keyed by `slate_date + sport + event_id`, storing the complete `OddsInfo` quote as JSONB, matchup, start time and capture timestamp. `GET /api/slate` writes useful quotes only while a game is `pre`, and returns the saved quote as `pregameOdds`. The table is created by `ensureSchema()`; `src/db/schema.ts` and `src/lib/schema.ts` stay in sync.
2. Compare quote completeness before upserting. A sparse later feed response must not replace a richer saved quote. After kickoff / final, UI selection ignores `game.odds` and uses only the saved pregame quote. Existing forecast rows remain a legacy two-sided-moneyline fallback only. Never infer historical spreads or totals from live prices.
3. Keep the Ledger's existing date grouping, but use one `expandedDate` value instead of a `Set`, so opening another date closes the previous one. The underlying run records remain separate.
4. Make the Scoreboard explicit about moneyline predictions: display average stated ML win probability, observed ML hit rate and actual-minus-predicted percentage-point gap overall and for each sport. Preserve Brier and same-game market comparison; the new hit-rate visibility is descriptive, not a claim of statistical skill.
5. Use compact per-sport cards instead of a wide table so the breakdown remains readable on a phone.

## Consequences and limitations

- Full snapshots begin when the deployed application sees a game before kickoff. Already-live / historical games cannot be reconstructed with old spread / total / team-total values; they may only have the historic ML retained in forecast rows.
- If DB persistence fails during the pregame request, the board still returns the current feed quote for that response and logs a warning, but it may not persist through kickoff.
- No pick generation, selection, stake sizing, grading, engine version or playbook version changes.

## Verification

`tests/pregame-odds.test.ts` pins source selection / completeness / no-live-substitution; `tests/ledger.test.ts` covers the single-open toggle; `tests/forecast.test.ts` checks avg probability and hit rate by sport; `tests/schema-upgrade.test.ts` verifies the new table and stored JSONB fields. The dependency-free focused runner passed 29/29 tests and 14 TypeScript / TSX files passed syntax transpilation. The PGlite integration test and full project checks still require dependency installation.
