# NEONSLIP — ZIP Update and Deployment Process

## Repository flow

```text
Phone: upload complete delta ZIP to uploads/ and commit
        ↓
GitHub Actions validates every archive and deletion manifest
        ↓
Writes / replaces complete files + removes approved paths
        ↓
Actions removes processed ZIPs and commits the result to main
        ↓
Vercel runs `bash scripts/vercel-ignore-build.sh` to compare changed paths
        ├─ app / build input changed → build and deploy
        └─ upload / docs / automation only → skip build
```

The workflow is `.github/workflows/unpack-update.yml`. It watches `uploads/*.zip` on `main`; `workflow_dispatch` is available for controlled recovery. The upload directory is already initialised with `uploads/.gitkeep`.

## GitHub Actions permissions and push token

- The default Actions token is limited to `contents: read`. The fine-grained `NEONSLIP_GITHUB_TOKEN` secret supplies the required `Contents: Read and write` permission for extraction commits and processed-ZIP cleanup.
- Checkout / push uses the repository secret `NEONSLIP_GITHUB_TOKEN`: a fine-grained PAT limited to this repository with **Contents: Read and write**.
- This token is required before extraction. A normal authenticated push allows connected Git integrations to receive the extracted commit. GitHub documents that pushes made with the default `GITHUB_TOKEN` do not trigger new workflow runs; using the dedicated token avoids relying on that suppressed event for downstream deployment integration.
- The token must never appear in workflow output, source files, ZIPs or documentation. Store it only under **Settings → Secrets and variables → Actions**.
- Concurrency serialises processing so two phone uploads do not race.

## ZIP archive contract

- ZIP files contain complete new / edited files at exact repository-relative paths (`src/lib/example.ts`, `HANDOFF.md`, `docs/...`). There is no wrapper directory.
- Existing paths are replaced; missing paths are created.
- To delete files, include one root-level `NEONSLIP_DELETE.txt` in the ZIP. List exact repository-relative file paths, one per line. Empty lines and lines beginning with `#` are ignored. The manifest itself is consumed by the workflow and is never extracted into the repository.
- Deletions must name existing regular files. Duplicate paths, write/delete conflicts and unsafe paths fail validation.
- The entire set of archives is validated and staged before any payload is applied. If one archive fails, no archive payload is applied and the uploaded ZIPs remain available for diagnosis.
- Reject absolute paths, traversal (`..`), backslashes, duplicate / case-colliding paths, symlinks / special files, encrypted entries, oversized archives, excessive file counts, protected workflow paths, uploads, `.git`, environment values, credentials, private keys, dependencies and build output.
- Successful processing extracts files, removes manifest-only metadata from the worktree, deletes processed ZIPs, preserves `uploads/.gitkeep`, and commits added / replaced / deleted files.

## Vercel build filtering

The deployed `vercel.json` preserves the daily cron at `/api/cron/daily` (`0 14 * * *`) and sets `ignoreCommand` to `bash scripts/vercel-ignore-build.sh` (35 characters, below Vercel’s 256-character limit). The path-comparison logic lives in the tracked shell helper rather than in the JSON string.

- Exit code **0** from `ignoreCommand` tells Vercel to skip the build.
- Exit code **1** tells Vercel to continue with the build.
- The helper compares `HEAD^` with `HEAD`. It skips commits that only touch uploads, project docs, or GitHub automation. It builds when `src/`, `public/`, package / lock files, Next / TypeScript / CSS / lint / Drizzle configuration, `vercel.json` or the helper itself changes.
- The command first checks that `HEAD^` exists; if the parent or Git diff cannot be resolved, it exits non-zero so Vercel builds rather than silently skipping a potentially important change.
- The first correction changes `vercel.json` and adds the helper, so that deployment is expected to build. Subsequent upload-only and docs-only commits should skip.

The original inline command failed because its 424-character value exceeded Vercel’s 256-character schema limit. The owner confirmed that the helper-script correction deployed successfully, so Vercel accepted the corrected configuration. This does **not** independently verify both path-filter outcomes: a docs/upload-only commit must be observed skipping a build, and an application/build-input commit must be observed proceeding with a build. Until those separate checks are completed, record the helper policy as source-reviewed / locally tested and the live skip/build behaviour as pending.

## Protected workflow and Pages decision

`.github/workflows/` is deliberately blocked from ordinary update packages. Workflow changes must be installed separately through GitHub's web UI. NEONSLIP is a Next.js application with server API routes and deploys through Vercel; it does not use GitHub Pages, so no `pages.yml` is needed.

## Runtime deployment checks

A green extraction run proves only that GitHub applied the package. A Vercel deployment proves the build/deploy stage. The live endpoints provide runtime evidence:

- `/api/version` — running release marker and feature set.
- `/api/health` — service health.
- `/api/diag` — database, ESPN, MMA and LLM diagnostics.

Do not put a deploy-hook URL, PAT, API key or any other credential in the repository or an update ZIP.

## Project-record continuity

Every delivery updates `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json` and affected focused docs in the same ZIP as code changes. `PROJECT_BIBLE.md` is the full historical record; `HANDOFF.md` is the short current-state entrypoint; `LAST_DELIVERY.json` records the exact file paths and 40-character base `main` SHA for the most recent package.

At the start of the next chat, resolve current public `main`, compare it with the manifest's base SHA, inspect the intervening commits, and verify every listed path / deletion and the extraction commit before proceeding. If the package is incomplete, diagnose it first. Never ask the owner for the repository ZIP or a prior update ZIP. The full rules and changelog template are in [`SESSION_RECORDS.md`](SESSION_RECORDS.md).
