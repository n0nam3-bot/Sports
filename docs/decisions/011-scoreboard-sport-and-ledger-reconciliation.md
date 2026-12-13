# Decision 011 — Scoreboard sport and Ledger reconciliation

**Date:** 2026-12-13
**Release:** v5.10.8 candidate
**Base:** `45ae2003dffe782c9f41a54c2a499312077a9397`

## Problem

Scoreboard performance can be misread or fragmented when historical rows use inconsistent sport identifiers. Forecast results and actual wager results are separate populations, and the API must supply the Ledger aggregate expected by the UI. A legacy `runs.isPublic` flag belongs to the retired public-run feed and is not the Ledger visibility rule.

## Decision

1. Normalize recognized league aliases before forecast aggregation and before rendering per-sport results. Do not merge distinct competitions (for example UFC, DWCS and PFL).
2. Deduplicate forecast aliases by canonical sport plus event ID. When an event ID is absent, use slate date plus a whitespace-normalized, case-folded matchup. Prefer a graded row over a pending duplicate; never mutate historical source rows.
3. Calculate actual Ledger BET performance from the shared `predictions` table. Do not join or filter on `runs.isPublic`, and never read `user_bets`.
4. Include only positive-unit `moneyline` and `fight_ml` rows. Deduplicate by normalized `dedupeKey`; normalize the legacy fight segment `FIGHT` to `FULL` as the Ledger identity contract requires.
5. Keep W/L as the decided denominator. Show pending, pushes and voids separately. BET calibration uses only decided rows with valid `modelProb`; bets without a model probability still count in overall W/L.
6. Expose the actual BET record both overall and by canonical sport, separate from forecast accuracy by sport.

## Explicitly unchanged

No database migration, strategy / selection / release-threshold change, pricing, staking, market scope, grading rule, agent attribution, playbook, prompt or engine version change. UFC, DWCS and PFL remain independent sport rows. My Bets remains private and separate.

## Acceptance

`tests/scoreboard-accounting.test.ts` covers aliases, event deduplication, positive-unit market filtering, shared Ledger isolation, wager-key de-duplication, pending / push / void treatment and calibration bins. Full app tests/build, DB integration, deployment and phone checks remain separate gates.
