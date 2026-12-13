# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the product / technical reference; source code and the public `main` branch are authoritative when documentation disagrees.

## Current state

| Item | State recorded 2026-12-13 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main`. |
| Exact source base for this package | `45ae2003dffe782c9f41a54c2a499312077a9397`. Files were read through SHA-pinned public raw GitHub URLs after Git transport failed DNS in the sandbox. |
| Existing extraction | Current base is the upload-extraction commit for the previous package. GitHub Actions upload extraction run #40 was reported successful; that proves extraction only, not Vercel deployment. |
| Last owner-confirmed Vercel pass | v5.9.1. v5.10.7 production deployment and live `/api/version` have not been independently verified. |
| This package | v5.10.8 candidate — Scoreboard Sport and Ledger Reconciliation. |
| Engine / prompt / playbook | Engine v6, prompt v6 and playbook v6 unchanged. No schema migration. |
| Scoreboard | Forecast W–L remains every uniquely graded forecast, whether bet or no bet. Actual Ledger BET W–L is separate and now also grouped by canonical sport. My Bets is never included. |

## v5.10.8 changes

- Canonicalize supported league aliases before forecast scoring and sport grouping. Preserve separate competitions, including UFC, DWCS and PFL.
- Deduplicate historical forecast aliases by canonical sport + event ID (falling back to slate date + normalized matchup); prefer a graded observation over a later pending copy.
- Rebuild the shared Ledger moneyline / fight-winner BET summary directly from `predictions`, not from the legacy `runs.isPublic` flag or private `user_bets` table.
- Count only positive-unit `moneyline` and `fight_ml` predictions. Deduplicate by normalized `dedupeKey`, including historical `FIGHT` / current `FULL` identity. Display overall and per-sport W–L, hit rate, pending, pushes and voids; only W/L form the hit-rate denominator.
- Add regression tests for sport aliasing, forecast de-duplication, Ledger filtering, duplicate wager identities and calibration bins.

## Operating constraints

- The owner works from a phone and uploads one delta-only ZIP directly into `uploads/`; do not ask them to unzip it or upload repository archives.
- Never include `.github/workflows/` in ordinary update ZIPs. Workflow edits are installed separately.
- Keep the engine, release thresholds, discipline, prompts, playbooks, grading, pricing and staking unchanged unless specifically authorized.
- `runs.isPublic` is a legacy public-run-feed flag (K-08), not the shared Prediction Ledger visibility rule. The Ledger is the shared `predictions` table. `user_bets` is private My Bets.

## Verification

- Focused scoreboard accounting tests: 5/5 pass.
- Strict standalone typecheck of `scoreboard-accounting.ts`: pass.
- TS/TSX syntax transpilation and API/UI contract checks: recorded in `LAST_DELIVERY.json`.
- Full test suite, app/test TypeScript checks, Next production build, ESLint, PGlite/Neon integration and live API: not run in this sandbox; project dependencies and live network access were unavailable.
- This ZIP's GitHub Actions extraction, Vercel build, `/api/version` and phone acceptance remain pending owner upload.

## Next verification

1. Upload this ZIP to `uploads/` and confirm the extraction Action committed all exact paths and removed the ZIP.
2. Confirm Vercel production build and `/api/version` reports v5.10.8.
3. Compare the Scoreboard against Prediction Ledger rows for at least two leagues and one MMA promotion; verify forecast W–L and actual BET W–L remain separate and match source rows.
4. Check pending / push / void handling, alias merges, historical duplicate identities and the calibration overlay on a phone.
5. Confirm no changes to War Room selection, release thresholds, prices, units, grading or personal My Bets.
