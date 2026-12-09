# NEONSLIP — AI Engineering Rules

`HANDOFF.md` is the session entrypoint. `PROJECT_BIBLE.md` is the complete living reference. `PROJECT_MAP.md` and `docs/` are navigation and focused references. Source code and current public `main` win when a document is stale; reconcile the documents in the same delivery.

## Required at the start of every task
1. Resolve the current full `main` SHA. Prefer Git clone / `git ls-remote`; if Git transport fails, use a cache-busted GitHub `commit/main.patch`, then retrieve complete SHA-pinned files from `raw.githubusercontent.com` / GitHub. Never ask the owner for a repository ZIP or a previous delivery ZIP.
2. Read `HANDOFF.md`, this file, `PROJECT_MAP.md`, `docs/README.md`, `docs/architecture/INVARIANTS.md`, `docs/architecture/SOURCE_INVENTORY.md`, and the relevant sections of `PROJECT_BIBLE.md`.
3. Compare current `main` and its commit history with the latest Bible changelog. Inspect unrecorded commits, full files, imports/callers, tests and workflow contracts before editing.
4. The owner works from a phone using GitHub's web UI only. Never require local Git, terminal commands, a desktop unzipper or the GitHub extension. Give short click-by-click instructions only for owner actions.
5. Before starting new work, verify the prior package using `docs/operations/LAST_DELIVERY.json`: resolve current `main`, confirm the recorded base SHA is an ancestor, inspect the extraction commit, and verify every expected file / deletion is present. Check Actions, Vercel and live-app evidence separately. If the package is incomplete, diagnose it before unrelated work. Never ask for the prior ZIP.
6. If the owner gives a clear task, proceed within scope. If there is no task, report current state, top roadmap item, related known issues and decisions needed; wait for direction.

## Product and engineering invariants
- Passing is valid. Never force picks, increase pick volume, lower thresholds, turn forecasts into bets or change staking/selection behaviour without explicit approval and regression coverage.
- Keep sportsbook market probability as the anchor. LLMs are bounded, optional reviewers; deterministic logic must work without visitor AI keys.
- Preserve the distinction between sportsbook-posted prices and model-derived prices.
- A lean is exactly `units === 0`; it must not affect Ledger results, P/L, agent ratings or track-record gates.
- One wager equals one Ledger row, identified by `dedupeKey`. Re-runs must not create duplicate exposure or records.
- Schema changes are additive and idempotent in both `src/db/schema.ts` and `src/lib/schema.ts`; cover them in `tests/schema-upgrade.test.ts`.
- Never log / persist visitor LLM keys, server secrets or `CRON_SECRET`. Never expose workspace `ownerId`; use `scrub()`.
- Do not casually change `PROMPT_VERSION` or `ENGINE_VERSION`; see `docs/architecture/INVARIANTS.md` and the Bible for lifecycle effects.

## Changes and project records
- Make the smallest requested change. Every behaviour change needs focused tests. Preserve existing owner changes and do not perform unrelated refactors.
- Update `src/lib/release.ts` for an application release when application code / behaviour changes. Do **not** bump it for documentation or automation-only work; do not bump engine or playbook versions unless their behaviour changes.
- Every delivery updates `HANDOFF.md`, `PROJECT_BIBLE.md` (current state, known issues, roadmap and dated changelog), `docs/operations/LAST_DELIVERY.json`, and affected focused docs in the **same ZIP** as code changes. Follow `docs/operations/SESSION_RECORDS.md`. Update `PROJECT_MAP.md` / `SOURCE_INVENTORY.md` when paths or responsibilities change.
- Each Bible changelog entry records the 40-character base `main` SHA, exact changed / added / deleted paths, purpose and behaviour impact, checks actually run, Actions extraction status, Vercel status, live acceptance status, release impact, and remaining work. Preserve older entries; never overwrite history.
- Do not predict the post-extraction commit SHA. The last-delivery manifest records the base SHA and expected file paths; the next chat resolves the actual `main` SHA and verifies the extraction before proceeding.
- State separately what was verified in source, automated tests, GitHub Actions, Vercel and the live app. Never claim a deployment without evidence.
- Never create one-shot `patch_*.py` / `fix_*.py` files. The 23 historical root scripts are being removed; do not restore them or replace them with another pile of root scripts.

## Phone-first ZIP contract
- Deliver one delta-only ZIP containing complete copies of changed/new files at exact repository-relative paths, plus updated `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json`, and affected project records. No full-repo copy, wrapper folder, patch/diff scripts, dependencies, build output or secrets.
- The owner uploads the ZIP itself into `uploads/` through GitHub on a phone. Do not ask the owner to unzip it or upload inner files individually.
- Deletions use a root-level `NEONSLIP_DELETE.txt` inside the ZIP: one exact repo-relative file path per line; blank lines and `#` comment lines are ignored. The workflow consumes (does not extract) this manifest and validates every path before applying any write or deletion.
- Never put `.github/workflows/`, `uploads/`, `.git/`, `.env` values, credentials, key/certificate files, dependency folders or build output in an ordinary update ZIP. The workflow is protected and must be installed / replaced separately through GitHub's web UI.
- Do not add a GitHub Pages deployment workflow. NEONSLIP is a Next.js application hosted on Vercel.
- The Vercel `ignoreCommand` must fail open (build) if Git history or path comparison cannot be resolved. Upload-only / documentation-only changes may skip; app code, dependencies and build configuration must build.
