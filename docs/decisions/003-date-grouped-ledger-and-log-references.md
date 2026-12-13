# Decision 003 — Date-grouped Ledger and explicit Log references

**Date:** 2026-12-09
**Status:** Implemented in v5.7.0 candidate; owner upload, deployment and phone acceptance pending.
**Source baseline:** `2d60d7da595deddcda618aa6d8a2719add6e587d`.

## Context

The owner runs different sports independently. Showing each run as a separate top-level panel makes a single slate date feel fragmented. The owner also asked whether Log is just another view of the Ledger.

## Decision

- Group the already-filtered, already-sorted run cards by `slateDate` in the UI. One date panel contains every run for that date, including separate runs for different sports. The newest date opens by default.
- Add a date-level W–L and suggested-unit P&L summary across that date’s original runs. Count each fresh positive-unit `dedupeKey` once; hide carried references and zero-unit leans from the daily result. Wins/losses form W–L, while pending/push/void remain separate. Keep each run as its own record and child card. Preserve the run ID, owner / community identity, sports, created time, predictions, grading, transcript, duplicate markers, personal bet controls, and all existing Ledger statistics / export rules. Grouping is visual only.
- The Log remains its own run-record collection. The API can attach previous prediction rows to repeat-only runs with `carried: true`; those rows are contextual references to an earlier Ledger release, not newly released picks. The Log UI explains this at the run level and labels the carried row.
- Keep saved pregame two-way moneylines visible after kickoff on Tonight's Board using the snapshot logic shipped in v5.6.0. Do not display an in-game quote as pregame.

## What does not change

No API, database schema, prediction engine, selection threshold, stake sizing, grading, run classification, Ledger/Log partition, or export semantics change. The date-level summary is a presentation-only aggregation of existing graded Ledger rows; actual placed bets remain in My Bets. The `groupRunsByDate()` helper preserves input order and does not merge run objects.

## Verification

See `docs/operations/LAST_DELIVERY.json` for exact source checks and limitations. Live Vercel and phone acceptance remain pending until the package is uploaded and deployed.
