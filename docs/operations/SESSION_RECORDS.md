# NEONSLIP — Session Records and Continuity Protocol

## Purpose
Every development session must leave the public repository self-explanatory. A later session should verify previous deliveries from public `main`, not chat history, and must never ask the owner to re-upload a repository archive or old delivery ZIP.

## Record authority
- `HANDOFF.md` — current operational snapshot and next-session entrypoint.
- `PROJECT_BIBLE.md` — product / technical reference, known issues, roadmap and changelog. Earlier full history remains linked to the immutable v5.10.7 source base.
- `AGENTS.md` — permanent contributor / AI rules.
- `PROJECT_MAP.md` and focused `docs/` pages — navigation and topic-specific rules.
- `LAST_DELIVERY.json` — base SHA, exact paths, payload SHA-256, checks and pending verification.
- Source code, tests, Git history and current public `main` are authoritative when a record is stale.

## Historical record archive
The full session-record history through v5.10.7 remains available at the immutable base revision used for this package: [SESSION_RECORDS.md at `45ae2003dffe782c9f41a54c2a499312077a9397`](https://github.com/n0nam3-bot/Sports/blob/45ae2003dffe782c9f41a54c2a499312077a9397/docs/operations/SESSION_RECORDS.md). The entry below records this package.

## Before changing code
1. Resolve the current full 40-character `main` SHA. Prefer clone / `git ls-remote`; if Git transport is unavailable, use the public commit patch and complete SHA-pinned raw files.
2. Read HANDOFF, AGENTS, PROJECT_MAP, docs index, invariants, source inventory, this document, LAST_DELIVERY and relevant Bible / focused docs.
3. Compare current `main` with the manifest's base SHA; inspect commits after it and identify upload extraction commits.
4. Verify all expected files, deletions, archive cleanup and changelog state. Treat Actions extraction, Vercel deployment and live runtime as separate checks.
5. Fix incomplete or inconsistent deliveries before unrelated work. Never ask for the repository ZIP or a previous delivery ZIP.

## Every delivery is one documentation-and-code transaction
1. Record the exact full base main SHA used. Never invent the future extraction commit SHA.
2. Update HANDOFF, PROJECT_BIBLE and LAST_DELIVERY.
3. Update affected focused docs; update PROJECT_MAP / SOURCE_INVENTORY when paths, modules, routes, tests or ownership change.
4. Include complete copies of every changed / new file at its exact repo-relative path in one delta-only ZIP.
5. Hash every payload file except `LAST_DELIVERY.json` (self-reference is excluded); verify archive CRC and exact manifest paths.
6. Never include `.github/workflows/`, secrets, dependency folders, build output, the full repository or unrelated files in ordinary packages. Workflow changes are installed separately.

## Evidence labels
- `PASS`: directly observed or reproduced in this session.
- `FAIL`: directly observed failure, with cause.
- `OWNER-CONFIRMED`: owner reports success; provider state not independently inspected.
- `PENDING`: owner / external check not yet completed.
- `NOT RUN`: not performed; state why.
- `HISTORICAL`: carried forward from an earlier run, not repeated now.

A successful ZIP extraction is not proof of a Vercel deployment. A passing Vercel build is not proof that all app APIs, database connectivity, ESPN, provider services or phone layout work.

## Owner upload flow
The owner uses a phone and GitHub web UI. Deliver one ZIP with exact repository-relative paths; owner uploads the ZIP into `uploads/` and commits it. GitHub Actions extracts and commits the files. Do not ask the owner to unzip it or upload individual source files. Workflow definitions remain protected and are installed separately.

## Grouping and accounting safety
Grouping runs for display is non-destructive: preserve original run records, IDs, ownership, predictions and grading. `carried: true` rows are hidden from the first-release Prediction Ledger and retained as labelled references in Log; they are never new wagers. Forecasts are not bets. Actual shared Ledger BET statistics read positive-unit eligible rows from `predictions`, deduplicate by `dedupeKey`, and exclude personal `user_bets`. Never use legacy `runs.isPublic` as Ledger visibility.

## 2026-12-13 — Scoreboard Sport and Ledger Reconciliation (v5.10.8 candidate)
- **Base main SHA:** `45ae2003dffe782c9f41a54c2a499312077a9397`.
- **Changed:** `src/lib/scoreboard-accounting.ts` (new); `src/app/api/scoreboard/route.ts`; `src/components/scoreboard-view.tsx`; `src/lib/release.ts`; `tests/scoreboard-accounting.test.ts` (new); `HANDOFF.md`; `PROJECT_BIBLE.md`; `PROJECT_MAP.md`; `docs/README.md`; `docs/architecture/INVARIANTS.md`; `docs/architecture/SOURCE_INVENTORY.md`; `docs/quality/TESTING_AND_ACCEPTANCE.md`; `docs/decisions/011-scoreboard-sport-and-ledger-reconciliation.md`; `docs/operations/SESSION_RECORDS.md`; `docs/operations/LAST_DELIVERY.json`.
- **Why / behavior:** owner reported incorrect Scoreboard sports and win/loss information. Canonical sport aliases / forecast event duplicates are reconciled at read time. Actual shared Ledger BET W–L is calculated separately, by canonical sport and overall, from positive-unit moneyline / fight-winner rows only. `runs.isPublic` is ignored for Ledger visibility; `user_bets` remains excluded.
- **Verified:** focused accounting tests 5/5; strict pure-helper TypeScript check passed; changed-file TS / TSX syntax and API/UI contract checks passed; archive CRC, paths and payload hashes passed.
- **Not run:** full suite, full application / test typecheck, PGlite / Neon integration, Next production build and ESLint because project dependencies are not installed in this sandbox.
- **Actions:** pending owner upload / extraction confirmation. **Vercel:** pending full TypeScript / production build. **Live / phone:** pending `/api/version` v5.10.8 and actual Ledger vs Scoreboard comparison.
- **Release:** v5.10.8 application marker only; engine v6 / prompt v6 / playbook v6 unchanged.
- **Next:** upload, verify extraction and deployment, then reconcile live counts. Continue daily-forecast coverage checks separately.
