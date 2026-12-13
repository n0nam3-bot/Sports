# NEONSLIP — Architecture & Product Invariants

These rules are mandatory. See PROJECT_BIBLE §§0, 5–13, 18 and 20 for full reasoning and examples.

## Product and selection
1. Passing is a valid result. Never force picks, pad a card, or lower release thresholds without explicit owner approval and a dated changelog entry.
2. A forecast is not a bet. A forecast has no stake; only a selected BET receives units.
3. A lean is exactly `units === 0`. A play must have positive units; a lean must never affect the Ledger record, P/L, agent ratings or track-record gates.
4. Market probability is the prior. Do not replace the market-anchored process with an unconstrained model.
5. LLMs are bounded reviewers, never pickers or the source of truth. The deterministic core must function without any user LLM key.
6. Preserve price provenance: sportsbook-posted price and model-derived price must remain distinguishable.
7. Preserve fractional-Kelly sizing, unit rounding, daily / per-game / per-bet caps, correlation guards and sport-specific validation.

## Ledger and data integrity
8. One wager is one Ledger row. `dedupeKey` is the identity; never duplicate a wager or count it twice in records.
9. Re-runs must respect existing wagers / ledger identity. Log-only runs must not contaminate the Ledger.
10. Forecast grading and bet grading remain distinct. Do not grade or count an unpriced game as a market-comparable forecast.
11. Database changes are additive and idempotent. Update both `src/db/schema.ts` and `src/lib/schema.ts`; use `ADD COLUMN IF NOT EXISTS` / equivalent safe DDL and cover upgrades in `tests/schema-upgrade.test.ts`.
12. Do not lower stored playbook settings below built-in safety bounds. Playbook upgrades archive prior versions; do not reset records accidentally.

## Security and privacy
13. Visitor LLM keys travel only in the `x-neonslip-keys` header for one request. Never persist, echo or log them.
14. Never serialize `ownerId` / workspace ID; use `scrub()` before output. Treat workspace IDs as credentials.
15. Never expose server environment variables. `CRON_SECRET` is a credential. Keep `/api/cron/daily` fail-closed (503 if neither `CRON_SECRET` nor approved admin path is configured).
16. Preserve request validation, admin gating, workspace isolation and secret redaction.

## Versions and delivery
17. `PROMPT_VERSION` changes can archive/reset playbook lifecycle state; change only with explicit scope and migration/test coverage. `ENGINE_VERSION` changes must be deliberate and tied to actual engine behaviour.
18. Bump `src/lib/release.ts` when application code or user-visible application behaviour changes. Documentation / workflow / deployment-only work does not create an application release; do not change engine / playbook versions unless their behaviour changes.
19. Every release updates HANDOFF, PROJECT_BIBLE changelog/status, relevant docs and path inventories. Source commit, Actions result, Vercel deployment and live API are distinct proof points.
20. Deliver complete repo-relative files in one delta-only ZIP. Owner uploads it directly into `uploads/`; no local extraction. Never include `.github/workflows/`, secrets, generated folders or the whole repository in an ordinary package.

## Protected automation
21. The ZIP extractor may not write `.git/`, `uploads/`, `.github/workflows/`, `.env` secrets, dependency folders, build output, symlinks or unsafe archive paths.
22. Workflow changes are installed separately using GitHub's web UI. The repo is a Next.js/Vercel application; do not add a GitHub Pages deployment workflow.
23. Vercel ignored-build logic must fail open (build) if Git history or the path comparison cannot be resolved. Upload-only / docs-only commits may skip; app / dependency / build-config changes must build.

## Forecast history and presentation
24. A saved forecast is a pregame snapshot keyed by `sport|eventId`. Render it only inside its matching Tonight's Board game card; do not restore a duplicate standalone All Games forecast list.
25. When a game becomes live or final, fade only pregame-only context. Keep the saved forecast analysis fully readable; it is historical analysis, not a live refresh.
26. Snapshot both sportsbook moneylines and their provider only when a complete two-sided pregame quote is available. Never present a partial quote as a complete book snapshot, and never backfill a current price into historical rows.
27. Historical rows without raw two-way quotes may show no-vig fair American equivalents derived from stored picked-side `p_market` and `side`, but the UI must label them as fair-price estimates, not original sportsbook odds.


## Ledger presentation and historical odds
28. Tonight's Board must retain the saved pregame moneylines after kickoff and at final. Use only a complete two-sided quote from one source; never stitch partial prices or substitute an in-game quote and label it pregame. When no complete saved snapshot exists, show an honest unavailable state. Fade only supporting pregame context.
29. Prediction Ledger date grouping is presentation-only. Group on `slateDate`, but preserve each original run ID, ownership, sport, predictions, dedupe identity, grading state and transcript; never merge run records or recompute ledger stats from the visual groups.
30. Prediction Ledger and Log have distinct row-visibility rules. In the daily-grouped Prediction Ledger, hide every prediction flagged `carried` because that pick is already visible under its first-release run for the slate date. In Log, retain carried rows as explicitly labelled reference-only context. Never delete or mutate source predictions, dedupe keys, grading, bet controls, Ledger W-L / P&L or run history to achieve this presentation change.


## Pregame odds, combat snapshots and bet calibration (v5.8.1)
31. Capture pregame sportsbook markets from **both** `/api/slate` and `runDailyJob()` through `storePregameSnapshots()`. Store by `slateDate|sport|eventId` in `pregame_odds_snapshots`. Merge each populated field independently so a later partial response cannot erase a known spread, price, moneyline, total, over/under price or team total. Preserve provider and `teamTotalsDerived` provenance.
32. Preserve the separate `GameInfo.combat` projection (scheduled rounds, fight/finish probabilities, expected rounds and round totals) in the existing snapshot JSONB as `__pregameCombat`; restore it to `game.combat` after kickoff/final. Keep legacy rows readable and do not add a schema migration solely for this payload.
33. After kickoff or final, display only the saved pregame market snapshot and combat projection. Never substitute live odds under a pregame label. Legacy forecast rows may supply moneyline only; do not invent or retroactively backfill historical spread / total / team-total / fight-market lines. If snapshot persistence fails, emit a warning and keep the current request usable; persistence across kickoff is then not guaranteed.
34. Forecast calibration continues to include **all** graded forecasts, whether or not a wager was released. The separate actual BET record queries public Ledger `predictions` only, includes positive-unit `moneyline` and `fight_ml` rows, deduplicates by `dedupeKey`, and never reads private `user_bets` entries. Leans (`units === 0`), other markets, pushes, voids and pending rows do not inflate the settled W-L hit rate; pushes / voids / pending remain separately visible. BET calibration bins use settled W/L rows with a valid `modelProb` only.
35. Scoreboard sport rows are compact forecast comparisons (average predicted probability vs actual forecast win rate) with counts of graded forecasts; they are not a betting record. The cyan result bar and amber probability marker share the same semantics as the all-forecast calibration graph. Retain overall Brier and same-game market comparison. Samples with fewer than 10 observations are descriptive noise, not evidence of skill.
36. Prediction Ledger date accordion has at most one open date. Grouping remains presentation-only and must not merge run records or affect dedupe, grading or counts.

37. Scoreboard forecast-accuracy visuals use one shared colour meaning: cyan = actual forecast win rate, amber marker = average predicted probability, violet = actual settled BET win rate only. Sport sample counts say graded forecasts; probability / outcome values and legends use plain-language labels. The sport chart remains forecast-only and must never imply betting profitability.

38. Injury lookup coverage is bounded but spread evenly across the slate. A fetched empty report (`injuriesChecked === true`) and an unavailable report (`false`) are different states. Unknown injury data must not erase a market-anchored game or create a MEDIC signal; it adds the explicit 1.5 percentage-point EV hurdle and 25% candidate-trust reduction. Never infer that teams are healthy from a missing report.
39. Sportsbook spread and game-total candidates require the posted line and both actual side prices. Missing side prices skip only the affected market; a separate valid moneyline remains eligible. Never substitute a synthetic `-110` for missing sportsbook prices. Model-priced derivatives remain explicitly marked and separately gated.
40. Directional confirmation counts independent direction signals only. SHARP checks posted-price quality and cannot be counted as a second directional signal for a game total. Standard / Strict minimum-confirmation thresholds do not change merely to increase card volume.
41. A reviewer backs a candidate only on a valid explicit `KEEP`. A trim or veto is recorded as reviewer activity and is not backing credit. Sport membership alone must never stamp a reviewer on a pick. STRATEGA convergence and CONTRARIAN underdog rules are separate deterministic contributions.
42. Agent activity is separate from agent performance. Store aggregate run counts / statuses / decision counts in existing `runs.council` JSONB; do not store or expose workspace IDs, matchup names, picks, prices, prompts or keys in the activity payload. Runs predating telemetry must show `not_seen`, not inactive. W–L still credits only a released positive-unit pick that later grades.
43. Playbook eligibility review is a scheduled lifecycle task and must run even when there are zero pending wagers to grade. Existing evidence thresholds, cooldown and stricter-only ladder remain unchanged.
44. A higher forecast / reviewer activity count is not proof of accuracy or profitability. Veto / trim skill and alternative-discipline outcomes require prospective shadow grading at recorded pregame prices; do not automatically tune live thresholds from activity-only data.
45. Public agent activity notes must use fixed status text and aggregate counts only. Never copy arbitrary LLM commentary, provider exception strings, matchup names, picks, odds, prompts or credentials into the public activity payload.

46. Every `GameForecast` writer must preserve the original pregame two-sided sportsbook moneylines and provider from the same quote when available (`homeML`, `awayML`, `oddsProvider`); otherwise those fields are null. `pMarket` remains a de-vigged probability and must never be used to reconstruct or label an original posted price. Team and MMA forecast constructors must satisfy the same data contract.



47. Strict / Standard / Loose Shadow Lab rows are no-stake counterfactuals captured from the same pre-review candidate slate and ledger snapshot. They must use the existing selection / sizing functions and never call `finishRun()` or insert into predictions / leans. Passing remains valid; do not lower live thresholds to create shadow observations.
48. `shadow_evaluations` is separate from `predictions` and `user_bets`. Shadow capture / grading must never update actual Ledger outcomes, P/L, health buckets, agent W–L / Elo, playbook records or auto-upgrade state. Shadow grading reuses `settleTeam` / `settleMma` but writes only to the shadow table.
49. Shadow ROI / yield includes only settled book-priced observations with positive hypothetical units. Model-priced candidates may inform calibration but never hypothetical monetary return. Pending, push and void results are separately reported and excluded from decisive W–L / yield denominators. Freeze the original candidate price and price-source metadata before settlement.
50. Reviewer trim Brier includes only confirmed applied non-zero trims and is a one-review-at-a-time probability diagnostic, not causal proof. Reviewer veto W–L outcomes count only when the veto was applied and the candidate was on the initial pre-review selected card. A veto of an already-rejected near miss is activity, not a saved loss or missed win. Never store raw reviewer reasons or prompts in shadow rows.
51. The public Roster API may return only aggregate Shadow Lab metrics. Its database query must select only fields required for aggregation; no matchup, pick, line, grading payload, run id, owner id, prompt, free-form reviewer text or credential may reach the browser.
52. Shadow evidence never automatically changes model probabilities, disciplines, EV / confirmation thresholds, stake sizes, reviewer prompts or playbooks. Any strategy adjustment requires a separate owner-directed decision supported by settled samples, verified book prices, calibration and price-based performance.

53. Drizzle inserts into `shadow_evaluations.start_time` require a JavaScript `Date`. Keep `ShadowEvaluationRecord.startTime` flexible (`Date | string`) for persisted / serialized data, but `NewShadowEvaluation.startTime` must be narrowed to `Date`; never bypass the insert contract with a cast.

54. Shadow aggregate helpers must accept the narrow `ShadowAuditRecord` projection selected by the public Roster API. Do not widen it to `ShadowEvaluationRecord` or add private matchup / pick / grade fields merely to satisfy helper signatures; aggregation uses only the allow-listed counters and metrics.
55. `predictionsForSection()` is the only section-specific visibility filter for prediction rows: Ledger returns only fresh rows (`carried !== true`); Log retains all rows, including carried references. Apply the same Ledger-only exclusion to displayed row summaries. The filter must return a new array and must not mutate API data or change source-run counts, grading, dedupe, export or personal-bet associations.

56. Date-level Prediction Ledger W–L / units aggregate across the original runs in that slate-date group without merging them. Include only unique first-release (`carried !== true`) positive-unit picks; deduplicate by `dedupeKey` with prediction ID fallback. Wins and losses form W–L; pushes, voids and pending are excluded from decisive W–L and reported separately. Suggested-stake unit P&L uses the stored American odds (win payout, loss = negative stake); actual placed stake / price remains in My Bets. Zero-unit leans never enter daily W–L / units. Respect active view, sport and engine filters.

57. The Shadow Lab captures Strict, Standard and Loose as separate no-stake counterfactual variants from the same pre-review candidate pool and frozen context. The live War Room uses only the selected discipline. Shadow variants never enter actual predictions, user bets, P&L, agent W–L or playbooks; do not auto-switch the live mode based on shadow results. Keep Standard as the live baseline until all three variants have sufficient settled, book-priced evidence.

58. The War Room commissioner summary above the released pick cards is collapsed by default using a keyboard-accessible native disclosure. Its always-visible summary must report only newly released positive-unit plays and their newly risked units; carried picks are context and must not inflate those figures. Expanding reveals the existing commissioner memo, exposure / probability metrics, repeats, funnel and near-miss / data-gap notes. The pick cards, bet controls, selection, sizing, staking and transcript remain unaffected.

59. In the Prediction Ledger, each independent run inside a slate-date group may show its own native commissioner-analysis disclosure directly above its pick table. It starts collapsed; the compact label counts only that run’s fresh positive-unit picks and new risk, excluding carried references and zero-unit leans. Expanded memo, repeat references, funnel metrics and near-miss notes must come from that same run’s persisted council data. Do not merge council summaries across runs or dates. Keep picks / bet controls visible outside the disclosure, preserve the Agent Transcript, and leave Log context unchanged. This is presentation-only and must not mutate runs, predictions, grading, dedupe, export, staking or My Bets.

60. When a user opens a different date in the single-open Prediction Ledger accordion, automatically scroll the newly expanded date header into view after React commits the collapsed/expanded layout. Use a top scroll margin for the app header and respect `prefers-reduced-motion`. Do not scroll on initial mount, when the current date is collapsed, or when the same date remains open. The effect is presentation-only: it must not alter group ordering, open-date state, run records, prediction data, counts, filters, grading, dedupe or bet controls.
