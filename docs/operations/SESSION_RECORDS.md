# NEONSLIP — Session Records and Continuity Protocol

## Purpose

Every development session must leave the public repository self-explanatory. A later chat should be able to verify the previous delivery from public `main` and continue without relying on chat history, asking the owner to re-upload a ZIP, or guessing what was changed.

## Record authority

- `HANDOFF.md` — short, current operating snapshot and next-session entrypoint.
- `PROJECT_BIBLE.md` — canonical long-form product / technical reference, issue register, roadmap, decisions and append-only changelog.
- `AGENTS.md` — permanent rules for how contributors and AI agents work.
- `PROJECT_MAP.md` and focused `docs/` pages — navigation and topic-specific details.
- `LAST_DELIVERY.json` — machine-readable manifest of the latest update package: base SHA, exact paths, SHA-256 hashes for every payload file except the self-referential manifest, checks and statuses for the next chat to verify.
- Source code, tests, Git history and the current public `main` branch are authoritative when a record is stale. Reconcile the records in the same delivery.

## Before a session changes code

1. Resolve the current 40-character `main` SHA. Prefer clone / `git ls-remote`; if Git transport is unavailable, use a cache-busted GitHub `commit/main.patch`, then fetch complete files pinned to that SHA.
2. Read `HANDOFF.md`, `AGENTS.md`, `PROJECT_MAP.md`, `docs/README.md`, this document, `LAST_DELIVERY.json`, and relevant Bible / focused-doc sections.
3. Compare current `main` with the manifest's `baseMainSha` and expected file list. Inspect commits after that base and identify the Actions extraction commit.
4. Verify that every listed file is present at the expected path and matches the intended update; confirm deletions, successful ZIP cleanup and the latest changelog state. Use source / commit evidence for repository contents. Treat Actions extraction, Vercel deployment and live runtime as separate checks.
5. If any expected part is absent, incorrect or only partly applied, stop unrelated development and resolve the delivery first. Once verified, continue with the owner's task in the same chat. Never request the repository archive or a previously delivered ZIP.

## Every delivery is one documentation-and-code transaction

Before generating the ZIP:

1. Record the exact full base `main` SHA used to prepare the update. Do not invent the future extraction commit SHA.
2. Update `HANDOFF.md` with the actual current state and next steps.
3. Update `PROJECT_BIBLE.md`: relevant current-state sections, known-issue status, roadmap, decisions where needed, and one new dated changelog entry. Preserve all older historical entries.
4. Update `LAST_DELIVERY.json` with the base SHA, delivery ID/date, exact added / updated / deleted paths, SHA-256 hashes of every payload file except `LAST_DELIVERY.json`, checks actually run, deployment evidence and owner actions still pending.
5. Update affected focused docs. Update `PROJECT_MAP.md` / source inventory only when paths, modules, routes, tests or ownership change.
6. Include complete copies of all changed documentation and code in the **same delta ZIP**. Do not send documentation separately from the code for the same task.

## Evidence labels

Use explicit labels, with a date or evidence reference when available:

- `PASS` — directly observed or reproduced by the current session's check.
- `FAIL` — directly observed failure; include the cause / log summary.
- `OWNER-CONFIRMED` — the owner explicitly reports success, but the assistant did not independently inspect the provider state.
- `PENDING` — an owner action or external check has not happened yet.
- `NOT RUN` — the check was not performed; state why.
- `HISTORICAL` — carried over from a prior test run and not repeated now.

Do not treat a successful ZIP extraction as proof of a Vercel deployment. Do not treat a passing Vercel deployment as proof that every ignore/build path was exercised. Do not treat a build as proof that live APIs, database connectivity, ESPN, providers or phone layouts work.

## Changelog entry template

Each new `PROJECT_BIBLE.md` entry should include:

```text
### YYYY-MM-DD — Change title (application release / no app release)
- Base main SHA: <40-character SHA used to prepare the delivery>
- Changed: <complete repo-relative file list; identify added / deleted files>
- Why: <owner request or reason>
- Behaviour / decision: <what changed and what explicitly did not change>
- Verified: <commands and exact results; or NOT RUN with reason>
- Actions extraction: <PASS / PENDING / FAIL / OWNER-CONFIRMED>
- Vercel: <PASS / PENDING / FAIL / OWNER-CONFIRMED / NOT APPLICABLE>
- Live / phone acceptance: <status and evidence>
- Release: <version or no app release>
- Remaining: <open issue IDs, unfinished checks, next step>
```

When the next chat verifies the previous package, report that verification before proceeding. In the next documentation update, record any newly established extraction SHA or verification result; never alter a historical entry to claim evidence that was not available at the time.

## Owner upload flow

The owner uses a phone and GitHub's web UI. Deliver one ZIP with exact repository-relative paths; the owner uploads the ZIP into `uploads/` and commits it. GitHub Actions performs extraction and commits the resulting files. Do not ask the owner to unzip it or upload individual files. Workflow definitions remain protected and are installed separately through GitHub's web UI.


## UI grouping safety rule

Grouping runs for display must be non-destructive. A grouped view is an array of date sections containing the original run records; do not merge records, ids, ownership, predictions or grading. Keep the Ledger/Log split and statistics based on the original collections. `carried: true` predictions are hidden from the daily-grouped Prediction Ledger because each pick is already shown under its first-release run for that date; Log responses retain them as explicitly labelled references, never recounted as new output. The filter is presentation-only and must not mutate API records or affect grading, dedupe, export or My Bets.


### 2026-12-12 — Prediction Ledger carried-reference visibility (v5.10.2)
- Base: owner-provided Vercel commit prefix `3a5322a`; full 40-character SHA could not be independently resolved in the sandbox. Source reconstruction used the v5.10.0 / v5.10.1 package chain and verified recorded payload hashes.
- Changed: `src/components/ledger.ts` · `src/components/runs-view.tsx` · `tests/ledger.test.ts` · `src/lib/shadow-evaluation.ts` · `tests/shadow-evaluation.test.ts` · `src/lib/release.ts` · `docs/architecture/INVARIANTS.md` · `docs/architecture/SHADOW_EVALUATION.md` · `docs/architecture/SOURCE_INVENTORY.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`.
- Behaviour: Prediction Ledger tables and their run-level summaries omit `carried: true` rows; date grouping and original run rows remain intact. Log retains carried references / explanatory notice. The package also carries forward the v5.10.1 Date-only Drizzle insert type and narrow public ShadowAuditRecord aggregation correction because v5.10.1 extraction was not confirmed.
- Verified: focused Ledger + Shadow Lab tests 18/18; dependency-free Ledger helper strict typecheck; TypeScript syntax checks; ZIP CRC / exact path / SHA-256 checks. Full app/test typecheck, full suite, PGlite/Drizzle integration, Next build and ESLint not run because project dependencies are absent in the sandbox.
- Actions / Vercel / phone acceptance: pending owner upload, successful Actions extraction, production build, `/api/version` v5.10.2, then phone check that Ledger has no carried rows and Log still has them.

## 2026-12-12 — Daily Ledger W–L / units + Strict Shadow variant (v5.10.3 candidate)

- Base: latest known source prefix `3a5322a` from the owner-provided v5.10.0 Vercel log; the full SHA remains unverified in the sandbox. This package carries the v5.10.1 Shadow Lab Drizzle timestamp / narrow API projection repair and v5.10.2 carried-row visibility behavior forward, because no later extraction / deployment log was supplied in this turn.
- Daily Ledger: add a pure date-level performance summary across original runs; first-release positive-unit picks only; deduplicate by `dedupeKey` / ID; wins and losses form W–L; pushes, voids and pending appear separately; losses correctly subtract stake from units; wins use stored American odds. The summary follows current sport / engine / official-community filters and does not affect records or settlement.
- Run-level P&L correction: use the same signed per-pick profit function, fixing the prior run header omission where losses were displaying as zero contribution.
- Shadow Lab: add Strict as a third no-stake counterfactual beside Standard and Loose. Replays use the same pre-review candidate slate and frozen context; no live discipline, thresholds, stakes or playbooks are changed. The database variant column is plain text, so no SQL migration is required.
- Recommendation: keep Standard as the live baseline. Strict is more selective and Loose more permissive; both remain counterfactual until settled book-priced evidence demonstrates an improvement. Standard remains the live baseline during comparison. Do not select Loose solely for volume.
- Tests added: three Ledger daily-performance tests and one Strict / Standard / Loose aggregation test. Focused validation now totals 12/12 Ledger tests and 10/10 Shadow Lab tests (22/22 combined). Full application typecheck / Next build / ESLint remain pending Vercel; no deployment is claimed.

## 2026-12-12 — War Room commissioner summary disclosure (v5.10.4)

- Source base: `3a5322a` is a partial commit prefix only; the full SHA/current remote main could not be independently resolved in this sandbox. The working tree was reconstructed from the saved base archive and the ordered v5.10.0–v5.10.3 package chain. The delivery carries forward all 22 v5.10.3 package paths plus the new disclosure change.
- UI: use native `<details>/<summary>` with no `open` attribute. Keep the compact fresh-play / newly-risked label visible; put memo, metrics, repeats, funnel and near-miss notes inside; keep all pick cards and controls outside. This mirrors the Agent Transcript disclosure and preserves keyboard activation.
- Summary calculation: positive-unit predictions with `carried !== true` only; round newly risked units to cents. Do not mutate prediction objects. The visible title uses the new-play count and separately identifies earlier standing picks.
- Verify focused tests, syntax, archive path/hash contracts and Vercel separately. Full app typecheck / Next build / ESLint and phone acceptance remain pending if not executed in the current delivery.

### 2026-12-12 — Neutral Gray Prediction Ledger Disclosure (v5.10.6 candidate)
- Base source: `3a5322a` remains a partial prefix only; it is the sole source identifier from the owner-provided v5.10.0 Vercel log. The source tree was verified against the complete v5.10.5 package (28 exact paths, ZIP CRC pass, 27/27 recorded payload hashes). Current public `main` was not independently resolved.
- Changed: `src/components/runs-view.tsx` · `src/lib/release.ts` · `docs/decisions/009-prediction-ledger-commissioner-disclosure.md` · `docs/quality/TESTING_AND_ACCEPTANCE.md` · `docs/operations/SESSION_RECORDS.md` · `HANDOFF.md` · `PROJECT_BIBLE.md` · `docs/operations/LAST_DELIVERY.json`. The ZIP carries forward all 28 files from v5.10.5 because extraction / deployment is not confirmed in this session.
- Behaviour: restyle only the Prediction Ledger run-level commissioner disclosure from magenta alert styling to the neutral dark / gray Agent Transcript palette. Summary, content, per-run placement, default-collapsed state, picks, bet controls, Log and War Room remain unchanged. No model or wagering behavior changes.
- Verified: v5.10.5 package path / CRC / hash validation; summary helper tests 6/6; TSX syntax transpilation; static neutral-style contract; final ZIP exact path / CRC / SHA-256 verification. Full app typecheck, full suite, Next build and ESLint not run because dependencies are unavailable.
- Actions: PENDING upload and extraction. Vercel: PENDING full TypeScript and production build. Live / phone: PENDING `/api/version` v5.10.6 and neutral-gray visual confirmation.
- Release: v5.10.6 application marker only; engine v6 / prompt v6 / playbook v6 unchanged.


## 2026-12-12 — Automatic scroll when switching Ledger dates (v5.10.7)

- User issue: after opening commissioner details or an Agent Transcript for one day, selecting another day could leave the viewport at the old scroll offset after the old expanded day collapsed.
- Change: map each slate date to its date-header button. When a different non-null `expandedDate` is committed, `useEffect` schedules `scrollIntoView({ block: "start" })` in `requestAnimationFrame`. The header has `scroll-mt-24` and smooth motion is disabled when `prefers-reduced-motion` is requested.
- No auto-scroll on initial mount or when collapsing the current date. A date opened after a filter/section reset still receives the auto-scroll. One-open-date state and all data / pick behavior remain unchanged.
- Focused checks: Ledger tests 13/13; pure Ledger helper strict typecheck; syntax transpilation for four TS/TSX files; prior v5.10.6 package 28 exact paths / CRC / 27 SHA-256 values verified.
- Full app typecheck, full suite, Next build and ESLint not run (project `node_modules` unavailable); Vercel and phone acceptance pending.
