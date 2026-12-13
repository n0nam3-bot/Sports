# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-12 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Current public base | `3a5322a` — abbreviated commit from the owner-provided Vercel build log. The sandbox could not independently resolve the 40-character SHA; the v5.10.0 source was reconstructed and all 21 recorded payload hashes matched. |
| Last deployed release | v5.9.1 **Pregame Forecast Quote Integrity** remains the last owner-confirmed successful Vercel deployment. The v5.10.0 extraction reached Vercel but failed TypeScript at `src/lib/engine.ts:598`; do not treat v5.10.0 as deployed. |
| Current package | v5.10.3 **Daily Ledger Performance and Three-Discipline Shadow Comparison** candidate. It carries the v5.10.1 Shadow Lab type repair and v5.10.2 carried-reference cleanup forward, then adds daily date-group W–L / units and Strict shadow replay. Base is the Vercel-reported prefix `3a5322a`; not deployed until Actions extraction and a passing Vercel build. |
| Engine / prompt / playbook | Engine v6, prompt v6 and playbook v6 remain unchanged. v5.10.0 adds evidence collection; the v5.10.1 type repair is included in this package; v5.10.2 hides carried rows in the daily-grouped Prediction Ledger while retaining them in Log. |
| Pregame markets | `/api/slate` and `runDailyJob()` use the shared snapshot writer. Field-by-field merging preserves sportsbook odds and the separate combat projection after kickoff/final. The team forecast stores raw two-sided moneyline values and provider from the same quote. |
| War Room safeguards | Injury lookups are sampled across the slate; unavailable injury data is not treated as a clean report; spread / total sportsbook prices must be real and two-sided; SHARP is not counted as an independent directional total signal. Standard / Strict gates and sizing remain intact. |
| Agent activity | `/api/agents` aggregates run-level participation separately from released-pick W–L. Public notes are fixed status text and aggregate counts; arbitrary provider/LLM text and candidate details are not exposed. Playbook eligibility is evaluated even on no-pending grading cycles. |
| Shadow Lab | v5.10.3 captures no-stake Strict / Standard / Loose counterfactual cards and valid reviewer TRIM / VETO observations; grades them with production settlement helpers in a separate `shadow_evaluations` table. It never changes actual Ledger, P/L, agent ratings, health or playbooks. No production shadow sample exists yet. |
| Upload inbox | `uploads/` and the deletion-capable `.github/workflows/unpack-update.yml` are active. The workflow uses `NEONSLIP_GITHUB_TOKEN`; owner uploads the ZIP directly into `uploads/` from GitHub's phone UI. Ordinary update ZIPs must not include workflows. |

## v5.10.3 changes in this package

- Prediction Ledger date headers now show the combined daily W–L and explicitly labelled NET suggested-stake unit P&L across the date's separate runs. Fresh positive-unit picks are deduplicated by `dedupeKey` / ID. Carried references and zero-unit leans are excluded; pending, push and void counts are surfaced separately. The result follows official/community, sport and engine filters.
- Correct the run-level units display so losses subtract the full stake instead of contributing zero. Wins continue to use stored American prices. These are suggested-stake figures; actual placed stakes / prices remain in My Bets.
- Strategy Shadow Lab now shows Strict, Standard and Loose as separate no-stake variants run against the same pre-review slate. The live War Room still uses only the operator-selected setting; Shadow Lab never auto-switches it.
- Recommended live setting while data accumulates: **Standard**. Strict and Loose are now both included as no-stake counterfactuals; neither is a proven improvement. Wait for settled book-priced samples before choosing an alternative.

## Current package notes (v5.10.3 candidate)

- Prediction Ledger now filters `carried: true` references from the rendered pick tables and their per-run summary counts. The daily date accordion remains combined and original run records are not merged or mutated. The Log continues to display carried references and its explanatory callout, preserving repeat-run context. Ledger stats exclude carried references explicitly.
- Replays `selectCard()` for Strict, Standard and Loose against the same pre-review candidate slate, frozen run context, saved health / playbook settings and Ledger limits. Team candidates are cloned before reviewer mutation; combat candidates are regenerated because MMA floors and deviations depend on discipline. Shadow units are hypothetical only.
- Captures only validated candidate-specific reviewer TRIM / VETO decisions. A veto outcome is included in reviewer W–L-style counts only if the veto was actually applied **and** the candidate was on the initial pre-review selected card. A veto against an already rejected near miss is activity, not a saved loss or missed win.
- TRIM Brier compares the original probability with a one-review-at-a-time adjustment. Only confirmed applied, non-zero trims enter the diagnostic; unapplied attempts remain activity only. It is not proof of causal improvement.
- `gradeShadowEvaluations()` uses `settleTeam()` / `settleMma()` and writes only to `shadow_evaluations`. It is invoked even when there are no pending forecast rows. Book-priced rows with positive hypothetical units alone contribute to yield; model-priced rows contribute to calibration only. Pending, push and void outcomes remain separately reported.
- The public `/api/agents` projection selects only aggregate-required columns and returns aggregate counts / metrics. It does not return matchup, pick, line, grade payload, run ID, owner ID, prompts, free-form reviewer text or credentials.
- Shadow results never tune probabilities, discipline, EV / confirmation thresholds, stake sizes, prompts or playbooks automatically. Standard / Strict and current production release rules remain unchanged. Passing remains valid.
- The source inventory contains 27 `*.test.ts` files and 321 direct `test()` AST call expressions. This is an inventory count, not a claim that the full suite ran.
- The v5.10.0 Vercel failure was a Drizzle insert-type mismatch: `NewShadowEvaluation.startTime` allowed `Date | string`, while `shadow_evaluations.start_time` accepts `Date` for inserts. The row factory already emits `new Date(...)`; the v5.10.1 repair included here narrows the insert-only type to `Date`. The same repair changes aggregate helpers to accept the narrow `ShadowAuditRecord` selected by `/api/agents`. No SQL / schema migration or runtime data conversion is required.

## Verification in this package (v5.10.3 candidate)

- The supplied Vercel log confirms that v5.10.0 compiled with Next.js and then failed TypeScript at `src/lib/engine.ts:598` because the insert array type allowed `startTime: string | Date` while the Drizzle timestamp insert type requires `Date`.
- `src/lib/engine.ts` already creates `startTime: new Date(c.game.startTime)`. this package includes the v5.10.1 repair, which narrows only `NewShadowEvaluation.startTime` to `Date`; the wider persisted / serialized `ShadowEvaluationRecord.startTime` remains `Date | string`.
- Pure `tests/shadow-evaluation.test.ts`: **10/10 passed** with Node 22.16 native TypeScript stripping using a temporary copy with `.ts` appended to the extensionless import. A compile-time `@ts-expect-error` assertion was added to the repository test file to ensure a string cannot be assigned to the Drizzle insert timestamp type. An isolated strict typecheck of the full shadow aggregation module and the Date-only insert contract passed with only the external database `GradeSpec` type stubbed; this is not a full application typecheck.
- Global TypeScript `transpileModule` syntax check: **9 changed TS / TSX files, zero syntax diagnostics**. The pure `src/components/ledger.ts` helper also passes a standalone strict `tsc` check. This is not a full application typecheck.
- Focused Ledger tests: **12/12 passed**; focused Shadow Lab tests: **10/10 passed**; combined: **22/22 passed**. Test source inventory: **321 direct test calls across 27 files**. Full TypeScript check, PGlite / Drizzle integration, full suite, Next production build and ESLint were not run because project dependencies are not installed in this sandbox. Vercel must rerun the full TypeScript check and production build after upload.
- No database migration or runtime conversion is required. The v5.10.1 correction changes only the compile-time insert contract; the v5.10.3 Strict shadow variant uses the existing plain-text variant column. Daily Ledger summaries are presentation-only and do not alter stored picks or grades.
- ZIP paths, CRC and payload SHA-256 values are recorded in `docs/operations/LAST_DELIVERY.json`. Actions extraction, v5.10.3 Vercel build, live Neon table creation / first shadow capture / postgame grading and phone acceptance remain pending.

## Read these project records

1. `AGENTS.md` — mandatory AI/contributor rules and owner workflow.
2. `PROJECT_MAP.md` — repository and source navigation.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` and `SOURCE_INVENTORY.md` — critical behaviour and file/test ownership.
5. `docs/architecture/SHADOW_EVALUATION.md` — shadow experiment interpretation, grading and privacy constraints.
6. `PROJECT_BIBLE.md` — complete product, architecture, data model, API, testing, issue register, roadmap and history.
7. `docs/operations/SESSION_RECORDS.md` and `docs/operations/LAST_DELIVERY.json` — delivery-record rules and the exact package the next chat must verify.

## Start-of-session protocol

1. Resolve the current full `main` SHA. Try public Git clone / `git ls-remote`; if Git transport fails, use a cache-busted `https://github.com/n0nam3-bot/Sports/commit/main.patch` to identify the SHA, then fetch complete SHA-pinned files from `raw.githubusercontent.com` or the public GitHub web UI. A clone failure is not a reason to ask for a repository ZIP.
2. Read this file and the project records above. Compare current `main` and its commit history with this snapshot and the newest Bible changelog.
3. Verify the previous delivery before new work: use `LAST_DELIVERY.json` to check base SHA, expected paths and content hashes against current `main`; confirm the extraction commit and that updated docs/code are present. Check Actions / Vercel status separately where evidence is available. Repair an incomplete delivery before unrelated work.
4. The owner works from a phone using GitHub's web UI only. Do not require local Git, terminal commands, a desktop unzipper, or a GitHub extension. Never ask for the repository archive or a previous delivery ZIP.
5. When the owner gives a clear task, proceed. When no task is given, report current state in 8 lines or fewer, the top roadmap item, related known issues and decisions needed.

## Delivery contract

- Deliver one delta-only ZIP with complete files at exact repo-relative paths. Include updated `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json`, and affected docs/maps.
- The owner uploads the ZIP itself into `uploads/`; GitHub Actions validates, extracts and commits it. Do not ask the owner to unzip it or upload contents individually.
- For approved deletions, include root-level `NEONSLIP_DELETE.txt` inside the ZIP with one exact repo-relative path per line; the workflow consumes but does not copy it into the repository.
- Never include `.github/workflows/`, `uploads/`, `.git/`, secrets, `.env` values, dependency folders or build output in an ordinary ZIP. Workflow changes are installed separately through GitHub.
- Run applicable checks. Separate checks run now from Actions extraction, Vercel deployment, live API/database and phone acceptance. Never invent a future extraction SHA; record only the source base SHA.
- Update `src/lib/release.ts` when application code or behaviour changes. Do not change engine / prompt / playbook versions unless their behaviour changes.

## Continuity and operating limits

The v5.9.1 quote-integrity release is owner-confirmed as deployed. The v5.10.0 Shadow Lab extraction reached Vercel but failed TypeScript because the insert type widened a timestamp to `Date | string`; v5.10.1 corrected that and the narrow public aggregate projection. This v5.10.3 package carries that repair and the v5.10.2 Ledger display cleanup forward, then adds daily W–L / units and Strict shadow replay. The daily cron still depends on `CRON_SECRET` and redeployment; a daily snapshot writer does not activate the scheduler by itself.

The next acceptance sequence is: upload and confirm Actions extraction; confirm Vercel TypeScript + Next production build; confirm `/api/version` reports v5.10.3; inspect additive Neon schema creation; complete a new War Room run and confirm Strict / Standard / Loose / reviewer observations are stored; after games finish, confirm shadow outcomes grade; inspect `/api/agents` to verify aggregate-only output; review the Ledger (date-level W–L / units shown, no carried rows) and Log (carried references retained) on phone. Do not interpret first small samples as evidence of skill or profitability.
