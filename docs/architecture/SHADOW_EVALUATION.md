# NEONSLIP — Prospective Shadow Evaluation Lab

## Purpose

The Shadow Lab measures decisions that are not actual bets: how Strict, Standard and Loose would have selected from the same run, and what valid reviewer TRIM / VETO decisions would look like after settlement. It is prospective because candidate prices, probabilities and grading instructions are frozen before the outcome is known.

The Lab is an evidence tool, not a bet generator and not an automatic optimizer.

## Experiments captured per War Room run

### Strict, Standard and Loose selection comparison

- Replays `selectCard()` once for each of Strict, Standard and Loose against the same pre-review candidate slate, saved run / Ledger snapshot, health data, playbook knobs, market filter and per-game limits.
- Team candidates are copied before reviewer mutation. MMA candidates are regenerated using the target discipline because the combat candidate floors and deviations are discipline-specific.
- The replay uses the existing selection and stake-sizing functions, but the resulting `shadowUnits` are hypothetical only.
- Captures selected candidates, exact available price, `priceSource`, model and market probabilities, push probability, grading specification, whether the same wager was selected by the real run, and the counterfactual discipline.
- The replay does not call `finishRun()` and cannot insert a prediction, lean or personal bet.

### Reviewer TRIM / VETO observations

- Captures only validated, candidate-specific TRIM and VETO decisions that reached `applyReviews()`.
- TRIM records compare the original candidate probability with a one-review-at-a-time probability adjustment. Only non-zero trims confirmed as applied enter the before / after Brier diagnostic; unapplied attempts remain activity only. This is an isolated calibration simulation, not proof that the reviewer caused an outcome or that the complete card would have changed in the same way.
- VETO records preserve whether the veto was actually applied and whether the candidate was on the initial pre-review card. The “would win / would lose” counts include only applied vetoes against initially selected candidates. A veto against an already-rejected near miss is activity, not a saved loss or missed winner.
- Raw reviewer reasons, prompts and free-form provider text are never stored in shadow rows or returned by the public Roster API.

## Discipline variants

All three discipline choices are replayed as no-stake counterfactuals on the same pre-review candidate pool and saved Ledger snapshot:

- **Strict**: higher EV / probability thresholds, two-signal confirmation, maximum three picks and five daily units.
- **Standard**: baseline EV / probability thresholds, two-signal confirmation, maximum six picks and eight daily units.
- **Loose**: lower EV / probability thresholds, one-signal confirmation, maximum ten picks and twelve daily units.

The real War Room run still uses only the operator-selected discipline. These three shadow cards never place stakes. The Roster's side-by-side results are initially empty and should not be interpreted until prospective games settle. Keep Standard as the live baseline while comparing the alternatives; a higher pick count alone is not evidence of better results.

## Settlement and metrics

- Shadow rows are graded by the same `settleTeam()` / `settleMma()` settlement functions used for actual bets, with the same final-score and player / fight-stat lookups.
- Pending, push and void observations are shown separately and excluded from decisive W-L hit rate.
- Model-priced candidates contribute to probability calibration only. They are excluded from hypothetical net units, risk units and yield because the stored model price is a price floor, not a verified book fill.
- Book-priced candidates contribute to hypothetical return only when the counterfactual selection has positive `shadowUnits`; profit uses the frozen American price and the candidate's hypothetical units.
- The API deduplicates the same slate candidate to its newest observation in the sampled run window, so rerunning a slate does not multiply its sample count.
- Small samples are descriptive. No automatic probability, discipline, stake, reviewer prompt or playbook changes are made from Shadow Lab results.

## Persistence and privacy

- `shadow_evaluations` is separate from `predictions` and `user_bets`. It has no `owner_id` field and is linked to its run with a cascading foreign key.
- `src/db/schema.ts` and `src/lib/schema.ts` define the table and indexes. The runtime bootstrap is additive and idempotent; `pre_review_selected` is added with `ADD COLUMN IF NOT EXISTS` for existing installations.
- Drizzle timestamp columns require `Date` values on insert. `ShadowEvaluationRecord` may accept `Date | string` for persisted / serialized records, but `NewShadowEvaluation.startTime` is intentionally narrowed to `Date` so the full candidate array matches the database insert contract.
- `gradeShadowEvaluations()` updates only `shadow_evaluations`. It never updates Ledger outcomes, P/L, agent ratings, playbook evidence or auto-upgrade state.
- `/api/agents` selects only the aggregate-required columns and sends only `ShadowAuditSummary` counts / metrics to the browser. It does not load or serialize matchup names, picks, lines, grading payloads, run IDs, owner IDs, prompts, reviewer text or credentials.
- `aggregateShadowAudit()`, its discipline summarizer and reviewer summarizer accept `ShadowAuditRecord`, the same restricted projection shape. Do not widen these helpers to the full persisted record to resolve a type mismatch; the public projection intentionally omits private candidate fields.
- Capture and grading are best-effort. A shadow write or provider failure must never block an actual War Room card, Ledger write, bet grading or forecast grading.

## Interpretation and acceptance

Treat the first release as instrumentation. It requires prospective runs and completed games before the roster has useful outcome evidence. The Roster must visibly say when it is awaiting data and must not imply that a shadow candidate was wagered.

Before recommending a discipline change, compare Strict / Standard / Loose on settled book-priced samples, probability calibration, price-based return, and consistency by sport / market. A positive raw win rate alone is insufficient. Reviewer vetoes are informative only when the candidate would otherwise have been selected; TRIM Brier includes only confirmed applied non-zero trims and remains an isolated, non-causal diagnostic.

Required checks: schema bootstrap and PGlite idempotency; pure aggregate tests for duplicate suppression, W-L / pushes / voids, model-price exclusion, hypothetical return and reviewer eligibility; production Next / TypeScript build; then live DB grading and phone acceptance. None of the metrics authorize forced picks or threshold relaxation.
