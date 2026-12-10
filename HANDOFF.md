# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-09 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Application | v5.8.2 **Scoreboard Forecast Accuracy Clarity** candidate in this package; engine v5 and playbook v6 unchanged. See `src/lib/release.ts`. |
| Public `main` baseline for this delivery | `065ea634b06bffd489ed0035e6c25a0f461dbff4` (full SHA resolved from the cache-busted public `main` commit patch; includes the prior type-import correction). |
| Pregame capture | Both interactive `/api/slate` and `runDailyJob()` use `storePregameSnapshots()`. It merges populated sportsbook fields and preserves the separate combat projection inside the existing JSONB snapshot as `__pregameCombat`. The War Room restores the saved pregame combat data after kickoff/final. |
| Scoreboard | All-game forecast calibration remains separate from actual released moneyline BET results. The BET record includes positive-unit Ledger `moneyline` and `fight_ml` rows, deduplicates `dedupeKey`, excludes leans / other markets / personal My Bets, and keeps pushes, voids and pending outside the settled W-L hit-rate denominator. Sport rows use a cyan actual-win-rate bar and an amber average-predicted-probability marker; the same meanings carry into calibration, with violet reserved for actual settled BET win rate. Labels and sample counts are explicit. |
| Historical limitation | Games first seen after kickoff cannot gain historical spread / total / team-total / round / finish prices retroactively. A snapshot write failure is logged and may mean the value is not retained after kickoff. |
| Upload inbox | `uploads/` and the deletion-capable `.github/workflows/unpack-update.yml` are active. The workflow uses `NEONSLIP_GITHUB_TOKEN`; owner uploads the ZIP directly into `uploads/` from GitHub's phone UI. |
| Vercel build | The v5.8.1 attempt at `742f303` compiled then failed TypeScript on a missing `MoneylineBetSummary` import. The import fix is present in public `main` at `065ea63`; successful post-fix Vercel deployment has not yet been confirmed. This package adds only a UI clarity refinement. |
| Checks in this package | `scoreboard-view.tsx` and `release.ts` pass TypeScript syntax transpilation with zero diagnostics; the existing snapshot / Ledger BET helper tests pass 8/8; 10 focused static assertions confirm the single cyan bar / amber marker and consistent labels. ZIP integrity, repo-relative paths and SHA-256 payload hashes are validated. Full project tests, app/test typechecks, Next build and ESLint were not run locally because dependencies are absent. Live API / phone acceptance remain pending. |

## Current application notes (v5.8.2 candidate — this package)

- `storePregameSnapshots()` is the shared writer for the War Room route and unattended daily job. The daily job captures sportsbook + combat markets even when nobody opens Tonight's Board.
- `pregame-snapshot.ts` merges each populated odds field independently, so a partial later response does not erase a known spread, price, moneyline, total, juice or team total. It preserves the combat model and its nested round / finish projection too.
- Combat is stored in `pregame_odds_snapshots.odds.__pregameCombat`; this uses the existing JSONB column and requires no schema migration. Older rows containing only sportsbook odds continue to load.
- After kickoff/final, the slate response restores the stored combat projection and selects saved pregame odds; current in-play prices are never relabelled as pregame prices.
- `/api/scoreboard` retains every graded forecast for forecast calibration and separately aggregates qualifying public Ledger moneyline rows. The new aggregate does not read `user_bets` or select owner/workspace IDs. Bet calibration bars only include settled rows with a valid `modelProb`.
- The sport accuracy chart now shows one cyan actual-win-rate bar with an amber average-predicted-probability marker. It labels values as “Actual win rate” and “Avg predicted probability” and counts graded forecasts explicitly. The probability calibration graph reuses those same meanings; violet denotes actual settled BET win rate only.
- No forecast calculation, API, database, engine, prompt, playbook, selection, staking or bet-release logic changed.
- Vercel build correction: the first v5.8.1 build compiled the production bundle, then failed because this component used `MoneylineBetSummary` in helper signatures without importing the exported type. `scoreboard-view.tsx` now has an explicit `import type` from `@/lib/scoreboard-bets`; this is erased at runtime and does not change application behaviour.

## Read these project records

1. `AGENTS.md` — mandatory AI/contributor rules and owner workflow.
2. `PROJECT_MAP.md` — repository and source navigation.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` and `SOURCE_INVENTORY.md` — critical behaviour and file/test ownership.
5. `PROJECT_BIBLE.md` — complete product, architecture, data model, API, testing, issue register, roadmap and history.
6. `docs/operations/SESSION_RECORDS.md` and `docs/operations/LAST_DELIVERY.json` — delivery-record rules and the exact package the next chat must verify.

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

## Current infrastructure notes

The deletion-capable upload workflow and `NEONSLIP_GITHUB_TOKEN` secret are active. The v5.8.1 app extraction committed as `742f303`. The compile-only `MoneylineBetSummary` type import correction was extracted in the latest source commit `065ea63`; no post-fix Vercel success has yet been verified. The current v5.8.2 package adds the visual-label / marker refinement and requires a new extraction plus a production build. Vercel uses `bash scripts/vercel-ignore-build.sh`; live docs-only skip vs app-change build outcomes remain separate checks (K-28). The daily cron remains dependent on `CRON_SECRET` and redeployment; the v5.8.1 daily snapshot writer does not activate the scheduler by itself.

**Continuity rule:** every delivery includes the complete updated project records in the same ZIP as its code changes. `PROJECT_BIBLE.md` preserves the full history; `HANDOFF.md` is the current snapshot; `LAST_DELIVERY.json` carries exact paths, source SHA and SHA-256 hashes. See `docs/operations/SESSION_RECORDS.md`.
