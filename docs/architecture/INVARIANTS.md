# NEONSLIP — Architecture & Product Invariants

These rules are mandatory. See PROJECT_BIBLE and the focused architecture / decision documents for reasoning.

## Product and selection
1. Passing is a valid result. Never force picks, pad a card or lower release thresholds without explicit owner approval and a dated changelog entry.
2. A forecast is not a bet. A forecast has no stake; only a selected BET receives units.
3. A lean is exactly `units === 0`. A play has positive units. Leans never affect Ledger W–L, P/L, agent ratings or track-record gates.
4. Market probability is the prior. Preserve the market-anchored process.
5. LLMs are bounded reviewers, never pickers or the source of truth. The deterministic core must work without a visitor LLM key.
6. Preserve price provenance: sportsbook-posted price and model-derived price must remain distinguishable.
7. Preserve fractional-Kelly sizing, unit rounding, exposure caps, correlation guards and sport-specific validation.

## Ledger and data integrity
8. One wager is one Ledger row. `dedupeKey` is the wager identity; never count the same wager twice.
9. Re-runs respect existing wager identity. A repeat / carried reference is not a new pick.
10. Forecast grading and bet grading remain distinct. Do not grade or count an unpriced game as a market-comparable forecast.
11. Database changes are additive and idempotent. Update both Drizzle schema and runtime SQL and cover upgrades when a migration is required.
12. Do not lower stored playbook settings below built-in safety bounds. Archive prior playbook versions; do not reset records accidentally.
13. Private `user_bets` rows never enter the shared Ledger, agent record or public Scoreboard.
14. `runs.isPublic` is a legacy public-run-feed flag (K-08), not the shared Prediction Ledger visibility rule.

## Versions and delivery
15. Prompt-version changes can reset playbook lifecycle state; change only with explicit scope and migration / test coverage.
16. Engine-version changes must be deliberate and tied to actual engine behaviour.
17. Bump `src/lib/release.ts` when application code or user-visible behaviour changes. Documentation / workflow-only changes do not create an app release.
18. Every release updates HANDOFF, PROJECT_BIBLE, relevant docs and path inventories. Source commit, Actions result, Vercel deployment and live API are distinct proof points.
19. Deliver complete repo-relative files in one delta-only ZIP. Upload it directly into `uploads/`; do not include `.github/workflows/` in ordinary packages.
20. Workflow changes are installed separately. NEONSLIP is a Next.js / Vercel app, not a GitHub Pages app.
21. Vercel ignored-build logic must fail open (build) when Git history or path comparison cannot be resolved.

## Forecast and Ledger presentation
22. A saved forecast is a pregame snapshot keyed by `sport|eventId`; render it only inside its matching Tonight's Board card.
23. After a game becomes live or final, fade only pregame-only context. Keep saved forecast analysis readable; never replace it with a live quote.
24. Only a complete two-sided pregame quote may be stored as an original sportsbook snapshot. Do not stitch partial quotes or backfill current prices into history.
25. Historical rows without raw two-way quotes may show a no-vig fair equivalent only when labelled as an estimate, not as the original book price.
26. Prediction Ledger date grouping is presentation-only. Preserve independent run IDs, ownership, picks, dedupe identity, grading and transcripts.
27. In the Prediction Ledger, hide `carried: true` references already shown under their first-release run. In Log, retain them as explicitly labelled context; do not mutate source rows.
28. Pregame market snapshots are written through the shared writer by both `/api/slate` and the daily job. Merge populated fields independently; later partial data must not erase a known field.

## Scoreboard accounting (v5.10.8)
29. Forecast accuracy includes every unique graded forecast, whether or not a bet was released. Forecast W–L is not actual betting W–L.
30. Canonicalize recognized sport aliases before forecast aggregation and display. Keep distinct leagues / promotions distinct (including UFC, DWCS and PFL).
31. Deduplicate forecast alias rows by canonical sport + event ID; use slate date + normalized matchup only when event ID is missing. Do not rewrite historical DB rows.
32. Actual Ledger BET accounting reads shared `predictions` rows only. Never gate it on legacy `runs.isPublic`, and never include private `user_bets`.
33. Actual BET accounting includes only `units > 0` with category `moneyline` or `fight_ml`; deduplicate on normalized `dedupeKey`. Canonicalize sport in the identity and normalize legacy fight segment `FIGHT` to `FULL`.
34. Keep overall and per-sport actual BET W–L separate from forecast W–L. W/L alone form decided hit rate; pending, pushes and voids remain separate.
35. BET calibration uses settled win/loss rows with a valid `modelProb`. Missing probability does not remove a qualifying BET from overall W–L.
36. Forecast calibration uses every graded forecast. Cyan = actual forecast win rate; amber = average stated probability; violet = actual settled BET result only.
37. Retain the Brier score and same-game market comparison. Small samples are descriptive, not evidence of skill.

## Owner experience
38. Mobile-first layout: keep tap targets clear, tabs usable and tables readable without horizontal overflow.
39. Use plain labels that distinguish forecast counts from actual Ledger BET counts and My Bets.
40. No app UI or copy may imply that an overall forecast win is a settled wager.
