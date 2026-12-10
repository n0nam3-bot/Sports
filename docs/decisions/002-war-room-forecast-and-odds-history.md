# Decision 002 — War Room forecast cards and pregame odds history

**Date:** 2026-12-09  
**Status:** Refined in the v5.7.0 candidate; owner upload, Vercel deployment of this candidate and phone acceptance remain pending.

## Context

The War Room had a standalone All Games forecast section separate from Tonight's Board. That repeated information and made each forecast harder to associate with its game. The Scoreboard's Latest Results also did not show the pregame odds that were available when a forecast was saved.

## Decision

1. Remove the standalone All Games forecast section. Load the selected date/sports' stored forecasts and place each forecast inside the matching Tonight's Board card using `sport|eventId`.
2. Keep the forecast analysis and original two-way pregame moneyline outside the faded pregame-context wrapper. Both are historical snapshots and remain readable after kickoff / at final; only time-sensitive pregame card context fades.
3. Save both raw pregame American moneylines and the odds provider with each new forecast when a complete two-way quote is available. The fields are nullable and added idempotently (`home_ml`, `away_ml`, `odds_provider`). The UI must treat the two prices as one quote: never combine one current side with one saved side.
4. Display these exact captured lines in Scoreboard → Latest Results and retain the complete saved two-way pregame quote on Tonight's Board after kickoff. Older forecast rows have no raw historical quote, so derive no-vig fair American equivalents from the stored `p_market` (probability of the picked side) and `side`, and label them as fair reconstructions—not original book odds. Never backfill from current prices.

## Constraints

- Forecast probability, engine selection, bet sizing, grading and playbook lifecycle do not change.
- A forecast remains a prediction, not a bet.
- Graded forecast rows remain frozen under the existing pending-only upsert guard.
- Historical source gaps must stay visible in the UI and Project Bible.

## Verification

Focused unit / integration assertions and schema-upgrade coverage are included. The session's dependency install timed out, so full tests, typechecks, build and lint are not claimed as run. Production DB migration, Vercel deployment and real-phone visual acceptance remain pending.
