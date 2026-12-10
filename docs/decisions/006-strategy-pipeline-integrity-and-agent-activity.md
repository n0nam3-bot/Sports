# Decision 006 — Strategy Pipeline Integrity and Agent Activity

**Date:** 2026-12-09  
**Release:** v5.9.0 candidate · `ENGINE_VERSION = 6` · `PROMPT_VERSION = 6` · playbook v6.

## Context

The audit found that large slates could over-serve early games with capped injury lookups; missing injury reports were conflated with no injuries; team spread / total models could use a synthetic -110 when a posted side price was missing; SHARP price-quality validation was easy to misread as a second directional total signal; sport reviewers were credited on same-sport candidates even when not called; the Roster exposed only pick credit, not participation; and no-pending grading cycles skipped playbook review.

## Decisions

1. **Distribute enrichment, preserve honest uncertainty.** Injury lookups are sampled evenly across the slate within existing request/time budgets. A fetched empty report is different from an unavailable report. Unknown reports contribute no MEDIC adjustment; eligible team candidates remain market-anchored but receive a 1.5 percentage-point EV hurdle and 25% trust haircut. No claim of team health is made.
2. **Use real sportsbook prices.** Team spread and game-total candidates require an actual line and both actual side prices. Missing quotes suppress only that affected market; a valid moneyline can remain. No synthetic -110 is substituted. Model-priced derivative markets remain separately flagged.
3. **Keep directional confirmation honest.** SHARP checks price quality, not direction. It cannot satisfy the second directional signal for a total. Standard / Strict minimum signal counts are unchanged. No global threshold is lowered to create more picks.
4. **Credit actual reviewer decisions.** Sport reviewer backing is added only on valid explicit KEEP. Trim / veto are activity counts, not backing. STRATEGA and CONTRARIAN retain distinct deterministic convergence / underdog rules.
5. **Add safe participation telemetry.** Per-run activity counts/statuses live in optional `runs.council.agentActivity` JSONB; no schema migration. `/api/agents` aggregates the last 50 runs. Payload excludes workspace ids, matchups, picks, odds, prompts, credentials and arbitrary provider / reviewer text; public notes use fixed templates and aggregate counts. Old runs display `not_seen`, never inactive. Activity is not W–L.
6. **Run playbook review on no-pending cycles.** `gradePending()` attempts the scheduled eligibility review even if no wagers need grading. It preserves the existing evidence thresholds, minimum age and stricter-only playbook ladder.
7. **Versioning.** Engine behaviour changes, therefore engine version is 6. Prompt version and playbook version remain 6 so no prompt archive / playbook reset occurs. Health and Scoreboard queries continue selecting the market-anchored `engineVersion >= 5` family.

## Consequences

The War Room can retain more games for market-anchored analysis when injury data is missing, but release gates become more conservative for those candidates. Spread / total count may decrease where ESPN lacks real juice; this is correct price integrity, not a regression. Standard / Strict totals may continue to pass when no two independent directional signals exist; SHARP must not be miscounted to make them pass. The Roster can now show agents that ran but did not back a wager. Reviewer records become more honest but need time to accumulate explicit KEEP-backed settled plays.

## Deferred evidence phase

Shadow grades for vetoed / trimmed candidates and parallel Standard-vs-Loose counterfactual cards are not included. They need immutable pregame price capture and consistent settlement semantics. Do not claim improved accuracy, profitability or agent skill from activity volume alone; evaluate later by CLV, calibration, expected value, ROI, drawdown and sample size.

## Verification status

42 dependency-light tests pass across the focused activity, injury-sampling, reviewer and team-model suites. A PGlite integration test for no-pending playbook reevaluation was added but not run because project dependencies are unavailable in the preparation sandbox. Full typecheck, test suite, Next build, ESLint, Actions extraction, production DB, Vercel and phone acceptance remain pending.
