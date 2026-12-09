# ADR 001 — Phone-first update and deployment flow

- **Status:** Adopted; extraction and corrected Vercel deployment confirmed (Vercel pass owner-reported); live path-filter skip/build cases remain pending.
- **Date:** 2026-12-09.
- **Scope:** Repository maintenance and deployment automation only. No application behaviour or betting logic changes.

## Context

The owner maintains NEONSLIP from a phone and uses GitHub's web UI. Downloading a ZIP, extracting it locally, and uploading many individual files is error-prone. The repository also accumulated 23 obsolete one-shot patch/fix scripts in its root. Vercel should not rebuild the Next.js application for commits that only publish an update ZIP or change project documentation.

## Decision

1. The owner uploads one complete delta ZIP to the tracked `uploads/` inbox.
2. `.github/workflows/unpack-update.yml` validates and stages all package contents before applying changes.
3. A root `NEONSLIP_DELETE.txt` in the ZIP carries explicit repo-relative deletions. The workflow consumes the manifest; it is not extracted into the repository.
4. Workflow definitions remain protected and are installed / replaced separately through GitHub's web UI. The ordinary ZIP includes `vercel.json` so the Vercel filter is installed by the first successful extraction.
5. The extraction workflow commits the resulting changes using a fine-grained repository token (`NEONSLIP_GITHUB_TOKEN`) with Contents read/write permission, so the push is a normal authenticated repository event for connected Git integrations. The commit author is the GitHub actor who uploaded the ZIP / started the run, not `github-actions[bot]`, so Vercel can apply Git-author access checks.
6. `vercel.json` keeps the existing daily cron and uses `ignoreCommand` to skip upload-only, documentation-only and workflow-only changes. App source, dependencies and build configuration changes still trigger a deployment. If Git comparison fails, the command fails open and Vercel builds.
7. NEONSLIP remains a Next.js + Vercel app. No GitHub Pages deployment workflow is added.
8. Root Next.js and tool configuration files remain at their conventional paths. Product code stays under `src/`, tests under `tests/`, and project documentation under `docs/` with concise root entrypoints.

## Consequences

- Routine updates require only a phone upload of one ZIP and checking the Actions result.
- Deletions can be reviewed explicitly without a second manual phone workflow.
- ZIP validation failures leave the package in `uploads/` and apply no contents.
- GitHub token setup is a one-time owner action. The PAT is stored only as an Actions secret.
- The first Vercel build after the extraction installs the changed `vercel.json` is expected; later docs/upload commits should be skipped.
- A passing extraction run, a Vercel deployment, live ignore/build path checks, and runtime API acceptance are separate verification points. The owner confirmed the corrected Vercel deployment passed; docs-only skip and app-change build behaviour still require direct verification.
- Every delivery updates the Handoff, Project Bible and latest-delivery manifest together. The next chat verifies the manifest against public `main` before proceeding; see [`../operations/SESSION_RECORDS.md`](../operations/SESSION_RECORDS.md).

## Revisit when

- Vercel is no longer the deployment provider.
- The owner changes from phone-only GitHub UI uploads.
- A package requires a workflow change (still a separately installed protected file).
