# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. It is the short operating snapshot; `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-09 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Application | v5.6.0 **War Room Forecast Cards & Results Odds** candidate in this package; engine v5; playbook v6. Upload/deployment pending. See `src/lib/release.ts`. |
| Public `main` baseline for this delivery | `c56489fbe66d5df8505820d3fa81285deeba477b` (full `main` SHA resolved from the public commit patch; this is the base SHA, not a predicted post-upload SHA). |
| Application source baseline | Previous application baseline `d8286d666e153d845a2f6f64c72752902504d23a`; this package adds the v5.6.0 War Room / Scoreboard changes. |
| Upload inbox | `uploads/` and the deletion-capable `.github/workflows/unpack-update.yml` are active. The workflow uses the repository secret `NEONSLIP_GITHUB_TOKEN`; the organization ZIP was extracted successfully. |
| Vercel | The corrected `ignoreCommand` is `bash scripts/vercel-ignore-build.sh` (35 characters); the daily cron is preserved. The owner confirmed that the corrected Vercel deployment passed. Real skip/build behaviour for docs-only versus application changes remains unverified. |
| Recorded app checks | Current source tree contains 276 tests in 21 files (including the new odds-history coverage), but this session could not install dependencies; full tests/typechecks/build/lint were not run. Historical v5.5.1 baseline: 275/275 tests, app/test typechecks and `next build` passed; lint had 4 errors + 1 warning (K-04). |

## Read these project records

1. `AGENTS.md` — mandatory AI/contributor rules and owner workflow.
2. `PROJECT_MAP.md` — repository and source navigation.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` and `SOURCE_INVENTORY.md` — critical behaviour and file/test ownership.
5. `PROJECT_BIBLE.md` — complete product, architecture, data model, API, testing, issue register, roadmap, decisions and historical changelog.
6. `docs/operations/SESSION_RECORDS.md` and `docs/operations/LAST_DELIVERY.json` — delivery-record rules and the exact package the next chat must verify.

## Start-of-session protocol

1. Resolve the current full `main` SHA. Try public Git clone / `git ls-remote`; if Git transport fails, use a cache-busted `https://github.com/n0nam3-bot/Sports/commit/main.patch` to identify the SHA, then fetch complete SHA-pinned files from `raw.githubusercontent.com` or the GitHub web UI. A clone failure is **not** a reason to ask for a repository ZIP.
2. Read this file and the project records above. Compare current `main` and its commit history with this snapshot and the newest Bible changelog.
3. **Verify the previous delivery before new work:** use `docs/operations/LAST_DELIVERY.json` to check the recorded base SHA and exact expected paths against current `main`; confirm the extraction commit and that updated docs/code are present. Check Actions / Vercel status separately where evidence is available. If any expected file is missing or only partly applied, diagnose and repair before unrelated work. Never ask for the old ZIP; it is not needed.
4. The owner works from a phone using GitHub's web UI only. Do not require local Git, terminal commands, a desktop unzipper, or the GitHub extension. Give concise, phone-friendly click steps only for owner actions.
5. When the owner gives a clear task, proceed within scope. When no task is given, report current state (8 lines or fewer), the top roadmap item, related known issues and decisions needed; do not change files until directed.
6. Never ask the owner to upload the repository archive or re-upload a previous delivery ZIP. Public repository / raw-file retrieval is the normal source.

## Delivery contract

- Deliver one delta-only ZIP with complete changed files at exact repo-relative paths. Include updated `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json`, and affected docs/maps. The documentation and code for a session ship together.
- The owner uploads the ZIP itself into `uploads/`; GitHub Actions extracts it. Do not ask the owner to unzip it or upload its contents one by one.
- For deletions, include a root-level `NEONSLIP_DELETE.txt` inside the ZIP. Put one exact repo-relative file path per line; blank lines and lines beginning with `#` are ignored. The extractor validates the entire package before applying writes or deletions. The manifest is consumed by the workflow and is **not** copied into the repository.
- Never include `.github/workflows/`, `uploads/`, `.git/`, secrets, `.env` values, dependencies or build output in an ordinary ZIP. Workflow changes are supplied separately for direct GitHub web-UI installation.
- Run applicable project checks. Clearly separate checks actually run, historical results, Actions extraction, Vercel deployment and live API/phone acceptance. Never invent the future extraction commit SHA; record the source base SHA in the package and let the next chat resolve the actual post-upload SHA.
- Update the app release marker only when application code / behaviour warrants an application release. Documentation and automation-only changes do not bump `src/lib/release.ts`, `ENGINE_VERSION` or `PROMPT_VERSION`.

## Current infrastructure update

The repository-organization ZIP was extracted successfully at commit `5346bb297b928cfe8b2b186d73403b2085eb5bfd`. The 23 obsolete root-level one-shot patch/fix scripts were removed, the README was shortened, and the structured documentation / Project Bible were added. The deletion-capable upload workflow and `NEONSLIP_GITHUB_TOKEN` secret are active. No application source or betting behaviour changed.

The first Vercel attempt rejected the 424-character inline `ignoreCommand`. Commit `2d60d7da595deddcda618aa6d8a2719add6e587d` applied the correction: `vercel.json` calls `bash scripts/vercel-ignore-build.sh` (35 characters), and the daily cron remains unchanged. **The owner confirmed that the corrected Vercel deployment passed.** That confirms Vercel accepted and deployed the corrected configuration; it does not yet independently prove that docs/upload-only commits are skipped and application changes trigger builds. Those two live path-filter cases remain open under K-28.

**Continuity rule:** every delivery includes the updated project records in the same ZIP as its code changes. `PROJECT_BIBLE.md` keeps the complete history; `HANDOFF.md` gives the current snapshot; `docs/operations/LAST_DELIVERY.json` lists the exact package contents and base SHA. At the next chat, verify that manifest against public `main` before proceeding. See `docs/operations/SESSION_RECORDS.md`.

Normal updates require only uploading the supplied ZIP into `uploads/` from the phone. NEONSLIP is a Next.js/Vercel app; GitHub Pages is not its production host. See `docs/operations/OWNER_GUIDE.md`, `docs/operations/UPDATE_PROCESS.md`, and `PROJECT_BIBLE.md` for the full detail.

## Current application update (2026-12-09)

The v5.6.0 package moves each saved forecast into its matching Tonight's Board card. Pregame context fades after kickoff, but the saved forecast panel remains readable for live and final games. Scoreboard → Latest Results adds both sides' pregame moneylines and their ESPN odds-provider label. New forecast rows store `home_ml`, `away_ml` and `odds_provider`; historical rows without original quotes display explicitly labelled no-vig fair American prices derived from the stored picked-side probability and `side`. No live odds are backfilled into old records. The package is prepared for owner upload; extraction, Vercel deployment and live phone acceptance remain pending.
