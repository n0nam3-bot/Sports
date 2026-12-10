# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-09 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Current public base | `5456dacfe5b9d60571d628505190f928aa92e58e` — v5.9.1 extraction commit, resolved from the public GitHub commit patch. |
| Last deployed release | v5.9.1 **Pregame Forecast Quote Integrity**. The owner explicitly reported that its Vercel deployment passed; this is owner-confirmed, not independently verified against the Vercel dashboard. |
| Current package | v5.10.0 **Prospective Strategy Shadow Lab** candidate. It is not on `main` or deployed until this ZIP is uploaded, extracted by Actions and built by Vercel. |
| Engine / prompt / playbook | Engine v6, prompt v6 and playbook v6 remain unchanged. v5.10.0 changes evidence collection and presentation, not live strategy. |
| Pregame markets | `/api/slate` and `runDailyJob()` use the shared snapshot writer. Field-by-field merging preserves sportsbook odds and the separate combat projection after kickoff/final. The team forecast stores raw two-sided moneyline values and provider from the same quote. |
| War Room safeguards | Injury lookups are sampled across the slate; unavailable injury data is not treated as a clean report; spread / total sportsbook prices must be real and two-sided; SHARP is not counted as an independent directional total signal. Standard / Strict gates and sizing remain intact. |
| Agent activity | `/api/agents` aggregates run-level participation separately from released-pick W–L. Public notes are fixed status text and aggregate counts; arbitrary provider/LLM text and candidate details are not exposed. Playbook eligibility is evaluated even on no-pending grading cycles. |
| Shadow Lab | v5.10.0 captures no-stake Standard / Loose counterfactual cards and valid reviewer TRIM / VETO observations; grades them with production settlement helpers in a separate `shadow_evaluations` table. It never changes actual Ledger, P/L, agent ratings, health or playbooks. No production shadow sample exists yet. |
| Upload inbox | `uploads/` and the deletion-capable `.github/workflows/unpack-update.yml` are active. The workflow uses `NEONSLIP_GITHUB_TOKEN`; owner uploads the ZIP directly into `uploads/` from GitHub's phone UI. Ordinary update ZIPs must not include workflows. |

## Current package notes (v5.10.0 candidate)

- Replays `selectCard()` for Standard and Loose against the same pre-review candidate slate, frozen run context, saved health / playbook settings and Ledger limits. Team candidates are cloned before reviewer mutation; combat candidates are regenerated because MMA floors and deviations depend on discipline. Shadow units are hypothetical only.
- Captures only validated candidate-specific reviewer TRIM / VETO decisions. A veto outcome is included in reviewer W–L-style counts only if the veto was actually applied **and** the candidate was on the initial pre-review selected card. A veto against an already rejected near miss is activity, not a saved loss or missed win.
- TRIM Brier compares the original probability with a one-review-at-a-time adjustment. Only confirmed applied, non-zero trims enter the diagnostic; unapplied attempts remain activity only. It is not proof of causal improvement.
- `gradeShadowEvaluations()` uses `settleTeam()` / `settleMma()` and writes only to `shadow_evaluations`. It is invoked even when there are no pending forecast rows. Book-priced rows with positive hypothetical units alone contribute to yield; model-priced rows contribute to calibration only. Pending, push and void outcomes remain separately reported.
- The public `/api/agents` projection selects only aggregate-required columns and returns aggregate counts / metrics. It does not return matchup, pick, line, grade payload, run ID, owner ID, prompts, free-form reviewer text or credentials.
- Shadow results never tune probabilities, discipline, EV / confirmation thresholds, stake sizes, prompts or playbooks automatically. Standard / Strict and current production release rules remain unchanged. Passing remains valid.
- The source inventory contains 27 `*.test.ts` files and 316 direct `test()` AST call expressions. This is an inventory count, not a claim that the full suite ran.

## Verification in this package

- Pure `tests/shadow-evaluation.test.ts`: **9/9 passed** with Node 22.16 native TypeScript stripping. The runner used a temporary copy with `.ts` appended to one import because Node's native strip runner does not resolve the repository's extensionless TypeScript import; the repository test file is unchanged.
- Global TypeScript `transpileModule` syntax check: **10 changed TS / TSX files, zero syntax diagnostics**. This is not a semantic typecheck.
- Project dependencies could not be installed in the sandbox (`npm install --ignore-scripts --no-audit --no-fund` timed out; no `node_modules` were created). PGlite / Drizzle schema integration, full test suite, strict app/test typechecks, Next production build and ESLint were not run.
- The `shadow_evaluations` migration is additive and idempotent in `ensureSchema()`. `tests/schema-upgrade.test.ts` covers initial creation, `pre_review_selected`, indexes and a default-value round trip, but the PGlite test was not executed in this sandbox.
- Archive path/CRC/hash validation is recorded in `docs/operations/LAST_DELIVERY.json`. GitHub Actions extraction, v5.10.0 Vercel build, live Neon table creation / first shadow capture / postgame grading and phone acceptance are pending.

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

The v5.9.1 quote-integrity package is on `main` and the owner confirmed that Vercel passed. The v5.10.0 Shadow Lab package is the next upload candidate. The daily cron still depends on `CRON_SECRET` and redeployment; a daily snapshot writer does not activate the scheduler by itself.

The next acceptance sequence is: upload and confirm Actions extraction; confirm Vercel TypeScript + Next production build; confirm `api/version` reports v5.10.0; inspect additive Neon schema creation; complete a new War Room run and confirm Standard / Loose / reviewer observations are stored; after games finish, confirm shadow outcomes grade; inspect `/api/agents` to verify aggregate-only output; review Roster on phone. Do not interpret first small samples as evidence of skill or profitability.
