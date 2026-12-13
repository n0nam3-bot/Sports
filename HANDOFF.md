# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the full project reference; source code and the current public `main` are authoritative when documentation disagrees.

## Current state

| Item | State recorded 2026-12-12 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main`. |
| Source base used for this package | `3a5322a` — only the 7-character prefix from the owner-provided v5.10.0 Vercel log is available. `git ls-remote` / clone cannot resolve GitHub in this sandbox, and public raw `main` handoff data was stale at v5.9.1. The source tree was reconstructed from the saved base archive and ordered v5.10.0–v5.10.6 packages; the v5.10.6 ZIP was verified at 28 exact paths, ZIP CRC pass and 27/27 recorded payload hashes. Do not represent this prefix as a full SHA or claim the latest remote `main` was independently resolved. |
| Last owner-confirmed Vercel deployment | v5.9.1 passed. No v5.10.0–v5.10.4 extraction / deployment result has been independently confirmed in this context; the v5.10.0 build failure and v5.10.1 repair remain recorded in the history. v5.10.6 carries forward the 28-file v5.10.5 package and applies neutral-gray Ledger disclosure styling. v5.10.7 carries forward all 28 v5.10.6 paths and adds selected-date auto-scroll so the newly expanded day returns to its header after the previous long day collapses. |
| Application package | v5.10.7 **Automatic Scroll to Selected Ledger Date** candidate, carrying forward the complete 28-file v5.10.6 package. Opening a different date now scrolls its header to the top after the accordion layout changes. |
| Engine / prompt / playbook | Engine v6, prompt v6 and playbook v6 unchanged. No database schema or API change. |
| War Room / Shadow Lab | Injury / quote / market-confirmation safeguards remain in place. Shadow Lab compares Strict, Standard and Loose without stakes; Standard remains the recommended live baseline until settled book-priced evidence supports another choice. |
| Ledger | Daily W–L / NET suggested-stake units remain date-grouped; carried rows are hidden in Prediction Ledger and retained as reference-only rows in Log. Switching the open date automatically scrolls the newly selected date header into view. |
| Upload workflow | `uploads/` extraction workflow remains protected and is not included in ordinary packages. Upload this ZIP itself into `uploads/`; do not unzip it. |

## v5.10.5 behaviour

- The War Room commissioner panel immediately above the pick cards is a native HTML `<details>` disclosure, closed by default and keyboard accessible.
- Its always-visible summary reads the number of newly released positive-unit plays and the units newly risked, for example `4 PLAYS · 2.5u RISKED`. Carried picks are not counted as new plays or new risk. A repeat-only slip reads `NO NEW PLAYS · 0u RISKED`.
- Expanding restores the complete existing commissioner headline / memo, total exposure and average probability, carried-pick references, funnel diagnostics and near-miss / data-gap notes. Pick cards and bet controls stay outside the disclosure and visible.
- Prediction Ledger: each independent run inside the date-group accordion now has a native `<details>` disclosure immediately before that run’s pick table. The compact label is `N PLAYS · Nu RISKED`; its count and units come only from fresh, positive-unit predictions. The expanded panel shows the persisted commissioner headline / memo, risk and probability metrics, earlier-standing picks, candidate funnel, data gaps and near-miss / risk notes. The disclosure starts closed and does not hide or move the pick table or Agent Transcript.
- The Ledger disclosure is per run, not a merge of all runs for a date. Dates with multiple independent runs retain separate summaries that stay attached to their own picks. The Log keeps its existing full commissioner context and carried-reference explanations.
- The shared label formatter is also covered by tests; it excludes carried picks, leans and invalid stakes. No run records or council data are mutated.
- v5.10.5 carries forward all 27 files from the v5.10.4 package (which itself includes the v5.10.3 changes and v5.10.1 / v5.10.2 repairs) because no extraction / Vercel confirmation for v5.10.4 has been supplied in this context.

## Verification in this package

- Focused shared-summary tests: 6/6 passed using Node 22.16 native type stripping with a temporary test copy that adds the explicit `.ts` helper import; the committed test file is unchanged.
- TypeScript `transpileModule` syntax validation: `runs-view.tsx`, `war-room-summary.ts`, `release.ts` and `war-room-summary.test.ts` produced zero diagnostics. A static UI contract check confirms the Ledger disclosure is rendered before its pick table, has no `open` attribute, and is only added in the Ledger section.
- Attempted `npm install --ignore-scripts --no-save --package-lock=false --no-audit --no-fund`; it timed out, leaving no `node_modules`. Full application typecheck, full test suite, PGlite / Drizzle integration, Next production build and ESLint were therefore NOT RUN. Vercel remains the full-build acceptance gate.
- GitHub Actions extraction, `/api/version`, Vercel, live UI and phone acceptance remain pending. Do not claim v5.10.5 deployed until observed.

## v5.10.6 behavior

- The Prediction Ledger per-run commissioner disclosure now uses a neutral dark surface, subtle gray border, muted gray chevron and gray memo marker to match the Agent Transcript. The magenta / pink alert styling is removed from the disclosure chrome so the control does not imply an error or negative status.
- The fresh-play count, newly risked units, memo, metrics, repeats, funnel, data gaps and risk notes are unchanged. The disclosure remains collapsed by default; the prediction table, bet controls and transcript remain visible.
- Semantic colors inside the analysis remain where they communicate meaning (for example, cyan standing-pick references and amber risk notes). The separate War Room disclosure is unchanged.
- No database, API, selection, pricing, staking, grading, Shadow Lab or playbook behavior changes. Application marker advances to v5.10.6; engine v6, prompt v6 and playbook v6 remain unchanged.

## Verification in this package

- Prior v5.10.5 ZIP: 28 member paths and ZIP CRC verified; all 27 non-self-referential hashes in its manifest matched.
- Focused commissioner summary helper tests: 6/6 passed. TypeScript TSX syntax transpilation and static disclosure-style assertions passed; the Ledger disclosure contains no magenta alert accent and matches the neutral Agent Transcript palette.
- Full application typecheck, full test suite, Next production build and ESLint were not run because project dependencies are not installed in the reconstructed source tree. Vercel remains the full-build acceptance gate.
- GitHub Actions extraction, `/api/version`, Vercel and live phone acceptance remain pending for this candidate.


## v5.10.7 behavior

- The date-grouped Prediction Ledger now tracks the rendered header button for each slate date. When the user opens a different date, a post-render effect scrolls that date header to the top of the viewport with a 6rem scroll margin, so collapsing a long prior day does not leave the user halfway down the newly opened day.
- The scroll uses smooth behavior unless the device requests reduced motion. The initial default-open date does not cause an initial page jump; collapsing the current date does not scroll; re-opening after a filter reset scrolls to the selected date.
- No date grouping, daily W–L / NET, per-run commissioner disclosures, prediction rows, transcript content, carried-reference behavior, bet controls, grading, selection, price, staking, API or database logic changes.

## Verification in this package

- Prior v5.10.6 package: 28 exact manifest paths, ZIP CRC pass and all 27 recorded non-self-referential SHA-256 payload hashes matched.
- Focused Ledger tests: 13/13 passed under Node 22.16 native type stripping using a temporary runner copy with an explicit `.ts` helper import; committed tests remain unchanged.
- Pure `src/components/ledger.ts` strict typecheck passed. TypeScript syntax transpilation produced zero diagnostics for `runs-view.tsx`, `ledger.ts`, `release.ts` and `ledger.test.ts`. Static UI contract confirmed keyed date-header refs, post-render `scrollIntoView`, scroll margin and reduced-motion support.
- Full application typecheck, full test suite, Next production build and ESLint were not run because project dependencies are not installed in the reconstructed source tree. Vercel remains the full build acceptance gate.
- GitHub Actions extraction, `/api/version`, Vercel, live UI and phone acceptance remain pending.

## Read these project records

1. `AGENTS.md` — mandatory AI/contributor rules and owner workflow.
2. `PROJECT_MAP.md` — repository and source navigation.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` and `SOURCE_INVENTORY.md` — critical behavior and file/test ownership.
5. `PROJECT_BIBLE.md` — complete product, architecture, data model, API, testing, issue register, roadmap and history.
6. `docs/operations/SESSION_RECORDS.md` and `docs/operations/LAST_DELIVERY.json` — delivery-record rules and exact package manifest.

## Start-of-session protocol

1. Resolve the current full `main` SHA. Try public Git clone / `git ls-remote`; if Git transport fails, use a cache-busted public GitHub `commit/main.patch`, then fetch complete SHA-pinned files from `raw.githubusercontent.com` / GitHub.
2. Read this file and the project records above. Compare current `main` and its commit history with the newest Bible changelog.
3. Verify the previous delivery from `LAST_DELIVERY.json`: every expected path / hash, deletions, the extraction commit and consumed ZIP cleanup. Check Actions, Vercel and live app separately.
4. The owner works from a phone using GitHub's web UI only. Never require local Git, terminal commands, desktop unzip or a GitHub extension. Never ask for the repository ZIP or a previous delivery ZIP.
5. When no task is supplied, report the current state in eight lines or fewer and wait for direction.

## Delivery contract

- Every delivery contains one delta-only ZIP with complete files at exact repo-relative paths, including updated `HANDOFF.md`, `PROJECT_BIBLE.md`, `docs/operations/LAST_DELIVERY.json` and affected docs.
- The owner uploads the ZIP itself into `uploads/`; GitHub Actions validates and extracts it. Do not ask the owner to unzip it.
- Deletions use root-level `NEONSLIP_DELETE.txt` inside the ZIP. Ordinary updates must not include `.github/workflows/`, `uploads/`, `.git/`, secrets, dependencies or build output. Workflow changes are installed separately through GitHub.
- Do not predict an extraction SHA. Record the source base used and report Actions extraction, Vercel deployment, live API/database and phone acceptance as distinct checks.
- Update `src/lib/release.ts` for application behavior changes. Do not bump engine / prompt / playbook versions unless those behaviors change.
