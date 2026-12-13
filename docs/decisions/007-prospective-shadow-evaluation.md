# Decision 007 — Prospective strategy shadow evaluation

**Date:** 2026-12-09
**Status:** Implemented in application release v5.10.0 candidate; production validation pending.

## Context

The War Room and agent roster showed participation and released-pick records but could not answer whether a stricter / looser discipline would have selected better candidates, or whether reviewer trims and vetoes were useful. Increasing card volume or lowering thresholds without that evidence would risk forcing weak bets.

## Decision

Capture no-stake prospective counterfactuals in a separate `shadow_evaluations` table:

1. Replay Strict, Standard and Loose selection on the same pre-review slate and Ledger snapshot for each run.
2. Capture validated reviewer TRIM / VETO decisions, including whether a veto was applied and whether its candidate was on the initial pre-review card.
3. Grade outcomes with the existing team / MMA settlement functions.
4. Expose aggregate results only in the Roster. Keep candidate-level data server-side.

## Guardrails

- Shadow rows never enter `predictions`, `user_bets`, Ledger stats, actual P/L, agent Elo / W-L, playbook records or automatic upgrades.
- Book prices alone are eligible for hypothetical return metrics. Model-priced rows can contribute to calibration but not ROI / yield.
- Pushes, voids and pending rows are not decisive wins or losses.
- Reviewer veto outcome counts include only applied vetoes against candidates that would have made the initial card. A veto of an already-rejected near miss is not a saved loss.
- Reviewer trim Brier includes only confirmed applied non-zero trims and is a one-review-at-a-time diagnostic, not causal proof of the complete card's outcome.
- No shadow metric automatically changes the live discipline, model probabilities, thresholds, stake sizes or prompts.
- Passing remains valid. Standard / Strict release criteria are not relaxed to generate more observations.

## Consequences

The first deployment starts collecting evidence; the dashboard will initially be sparse. The existing schema bootstrap adds the table and indexes idempotently. A new nullable-to-existing-data migration field `pre_review_selected` defaults to zero. The public agent route selects only fields required for aggregation and returns no candidate-level information.

## Acceptance

Verify focused pure aggregate tests, PGlite schema creation / idempotency, full Vercel TypeScript and production build, live shadow capture / grading in Neon, privacy-safe `/api/agents` response, and phone Roster readability. Use sufficient settled book-priced samples and price-based return before making any strategy changes.
