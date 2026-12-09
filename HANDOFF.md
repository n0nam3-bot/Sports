# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. It is the short operating snapshot; `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-09 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Application | v5.5.1 **Playbook Lab**; engine v5; playbook v6. See `src/lib/release.ts`. |
| Last verified `main` before this delivery | `7978ed2fcd1808985b8bc2b04637aee9e3ec691d` (ZIP-workflow update and `uploads/.gitkeep` initialization are newer than the app source baseline). |
| Application source baseline | `d8286d666e153d845a2f6f64c72752902504d23a`; app release code has not changed since the recorded v5.5.1 build. |
| Upload inbox | `uploads/` exists. The currently installed workflow extracts complete files but does not yet support file deletions. A replacement workflow is supplied separately with this delivery. |
| Vercel | Public `vercel.json` still has the daily `/api/cron/daily` schedule only. The organization ZIP includes the replacement with `ignoreCommand`; the filter becomes active after extraction. |
| Recorded app checks | At v5.5.1: 275/275 tests, app and test typechecks, and `next build` passed; lint had 4 errors + 1 warning (K-04). Historical baseline only, not freshly rerun for this documentation/automation update. |

## Read these project records

1. `AGENTS.md` — mandatory AI/contributor rules and owner workflow.
2. `PROJECT_MAP.md` — repository and source navigation.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` and `SOURCE_INVENTORY.md` — critical behaviour and file/test ownership.
5. `PROJECT_BIBLE.md` — complete product, architecture, data model, API, testing, issue register, roadmap, decisions and historical changelog.

## Start-of-session protocol

1. Resolve the current full `main` SHA. Try public Git clone / `git ls-remote`; if Git transport fails, use a cache-busted `https://github.com/n0nam3-bot/Sports/commit/main.patch` to identify the SHA, then fetch complete SHA-pinned files from `raw.githubusercontent.com` or the GitHub web UI. A clone failure is **not** a reason to ask for a repository ZIP.
2. Read this file and the project records above. Compare current `main` and its commit history with this snapshot and the newest `PROJECT_BIBLE.md` entry. Inspect unrecorded commits before changing anything.
3. The owner works from a phone using GitHub's web UI only. Do not require local Git, terminal commands, a desktop unzipper, or the GitHub extension. Give concise, phone-friendly click steps only for owner actions.
4. When the owner gives a clear task, proceed within scope. When no task is given, report current state (8 lines or fewer), the top roadmap item, related known issues and decisions needed; do not change files until directed.
5. Never ask the owner to upload the repository archive or re-upload a previous delivery ZIP. Public repository / raw-file retrieval is the normal source.

## Delivery contract

- Deliver one delta-only ZIP with complete changed files at exact repo-relative paths. Include updated `HANDOFF.md`, `PROJECT_BIBLE.md`, and affected docs/maps.
- The owner uploads the ZIP itself into `uploads/`; GitHub Actions extracts it. Do not ask the owner to unzip it or upload its contents one by one.
- For deletions, include a root-level `NEONSLIP_DELETE.txt` inside the ZIP. Put one exact repo-relative file path per line; blank lines and lines beginning with `#` are ignored. The extractor validates the entire package before applying writes or deletions. The manifest is consumed by the workflow and is **not** copied into the repository.
- Never include `.github/workflows/`, `uploads/`, `.git/`, secrets, `.env` values, dependencies or build output in an ordinary ZIP. Workflow changes are supplied separately for direct GitHub web-UI installation.
- Run applicable project checks. Clearly separate checks actually run, historical results, Actions success, Vercel deployment and live API/phone acceptance.
- Update the app release marker only when application code / behaviour warrants an application release. Documentation and automation-only changes do not bump `src/lib/release.ts`, `ENGINE_VERSION` or `PROMPT_VERSION`.

## Current infrastructure update

The repository-organization package is prepared against the public source baseline above. It removes 23 obsolete root-level one-shot patch/fix scripts that the existing handoff identifies as unreferenced and unsafe, replaces the oversized/stale README with a short landing page, and installs a structured documentation set. It does not change application source or betting behaviour.

Before uploading that package, the owner must:
1. Replace `.github/workflows/unpack-update.yml` with the separately supplied workflow companion.
2. Add the repository Actions secret `NEONSLIP_GITHUB_TOKEN` using a fine-grained token limited to this repository with **Contents: Read and write**. This makes the extraction commit a normal authenticated push so downstream Git integrations, including Vercel, can react.
3. Upload the organization ZIP to `uploads/` and confirm the Actions run succeeds. The ZIP includes the updated `vercel.json` (preserving the daily cron and adding `ignoreCommand`), so this first extraction is expected to trigger one build.

After setup, future updates require only uploading the supplied ZIP into `uploads/`. App-source or build-input changes trigger a Vercel build; upload-only, docs-only and workflow-only commits are intended to be skipped. NEONSLIP is a Next.js/Vercel app, not a GitHub Pages project.

See `docs/operations/OWNER_GUIDE.md`, `docs/operations/UPDATE_PROCESS.md`, and `PROJECT_BIBLE.md` for the full detail. The first use of the replacement workflow and the live Vercel ignore decision remain unverified until the owner completes the steps above.
