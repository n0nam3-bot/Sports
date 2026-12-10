# NEONSLIP — Handoff

> Read this file first in every NEONSLIP session. `PROJECT_BIBLE.md` is the full project reference. The checked-out code and current public `main` are authoritative if documentation disagrees.

## Current state

| Item | Verified state at 2026-12-09 |
|---|---|
| Repository | [n0nam3-bot/Sports](https://github.com/n0nam3-bot/Sports), public, branch `main` |
| Application | v5.9.1 **Pregame Forecast Quote Integrity** candidate in this package; engine v6, playbook v6, and prompt v6 remain unchanged. See `src/lib/release.ts`. |
| Base SHA for this corrective delivery | `beb268936388d42f128b0b5a518e6d3a89ce1f7d` (full SHA resolved from the public commit patch for the exact Vercel build source that failed TypeScript). |
| Pregame capture | Both interactive `/api/slate` and `runDailyJob()` use `storePregameSnapshots()`. It merges populated sportsbook fields and preserves the separate combat projection inside the existing JSONB snapshot as `__pregameCombat`. The War Room restores the saved pregame combat data after kickoff/final. |
| Scoreboard | All-game forecast calibration remains separate from actual released moneyline BET results. The BET record includes positive-unit Ledger `moneyline` and `fight_ml` rows, deduplicates `dedupeKey`, excludes leans / other markets / personal My Bets, and keeps pushes, voids and pending outside the settled W-L hit-rate denominator. Sport rows use a cyan actual-win-rate bar and an amber average-predicted-probability marker; the same meanings carry into calibration, with violet reserved for actual settled BET win rate. Labels and sample counts are explicit. |
| Historical limitation | Games first seen after kickoff cannot gain historical spread / total / team-total / round / finish prices retroactively. A snapshot write failure is logged and may mean the value is not retained after kickoff. |
| Upload inbox | `uploads/` and the deletion-capable `.github/workflows/unpack-update.yml` are active. The workflow uses `NEONSLIP_GITHUB_TOKEN`; owner uploads the ZIP directly into `uploads/` from GitHub's phone UI. |
| Vercel build | The v5.9.0 extraction commit `beb2689` compiled the Next.js production bundle, then failed TypeScript at `src/lib/team-model.ts:447` because the team forecast omitted `homeML`, `awayML` and `oddsProvider`, now required by `GameForecast`. This package supplies the exact raw quote fields from the same `GameInfo.odds` object. The next Vercel build must pass before calling v5.9.1 deployed. |
| Checks in this package | Dependency-light focused tests pass 42/42 across `agent-activity`, `espn-injury-selection`, `review` and `team-model`; 21 changed TypeScript / TSX files pass global TypeScript `transpileModule` syntax checks with zero diagnostics. Source inventory is 321 test declarations across 26 files. The no-pending playbook reevaluation integration test is present but not executed because Drizzle / PGlite dependencies are absent. An additional pure playbook test also cannot load `drizzle-orm` in this sandbox. Full suite, strict app/test typechecks, Next build and ESLint were not run. ZIP paths, CRC and SHA-256 payload hashes are validated. Actions, Vercel, production DB / ESPN and phone acceptance remain pending. |

## Current application notes (v5.9.0 candidate — this package)

- Injury enrichment samples the full slate at evenly spaced positions under the existing lookup/time budget; it no longer gives the earliest games all lookup slots. A successfully fetched empty report is distinct from an unavailable report.
- An unknown injury report does not erase a market-anchored team game. It produces no MEDIC adjustment, applies a 1.5 percentage-point additional EV hurdle and reduces candidate trust by 25%. The UI / trace explain the degraded input. No assumption that a team is healthy is made.
- Sportsbook spread and game-total candidates require an actual posted line and both side prices. Missing spread/total prices skip only that market; a separately valid moneyline remains available. Synthetic `-110` prices are not used to make a sportsbook market appear priced. Model-priced derivatives remain explicitly model-priced.
- Total-market directional confirmation remains unchanged: MEDIC is currently the only independent total-direction signal. SHARP checks price quality only and is never counted as a second directional signal. Standard / Strict thresholds are not loosened; insufficient confirmation is reported with a specific reason.
- Reviewers earn candidate backing credit only for an explicitly parsed, valid `KEEP`. Trims / vetoes are activity metrics, not backing credit. STRATEGA convergence and CONTRARIAN underdog rules retain their separate deterministic contribution. Sport experts are not auto-stamped merely because the sport matches.
- Every War Room run stores aggregate per-agent activity in the existing `runs.council` JSONB: status, games/candidates reviewed, explicit backing, reviewer keep/trim/veto counts and released-pick participation. `/api/agents` aggregates the last 50 runs for the Roster. This contains no workspace identifiers, matchups, picks, odds, prompts, raw reviewer commentary or provider errors; public notes use fixed text and aggregate counts only. No DB migration is required. Historical runs without telemetry are `not_seen`, not treated as inactive. W–L remains separate and only credits actual released positive-unit picks that grade.
- `gradePending()` now attempts scheduled playbook reevaluation even when no wager is pending, so no-pick days do not silently skip the review cycle. The existing 20 / 40 sample gates, seven-day minimum, and stricter-only ladder remain unchanged.
- Engine behavior is marked `ENGINE_VERSION = 6`; market-health and Scoreboard queries continue accepting market-anchored engine rows (`engineVersion >= 5`). `PROMPT_VERSION` stays 6 to preserve playbook history; playbook version stays 6.
- Prospective shadow testing of vetoed / trimmed candidates and Standard-vs-Loose counterfactual cards is **not implemented in this release**. It remains the next evidence phase; no shadow result or agent skill claim is inferred from activity counts.
- Targeted dependency-light tests pass 42/42 across four files. A PGlite test was added for no-pending reevaluation but cannot run in this sandbox. Full test suite, typecheck, Next build and ESLint were not run because the project dependencies are unavailable. Actions, Vercel, live database and phone acceptance remain pending.

## Current application notes (v5.9.1 candidate — this package)

- Vercel build source `beb268936388d42f128b0b5a518e6d3a89ce1f7d` failed after successful Next.js compilation during TypeScript checking: `forecastTeam()` in `src/lib/team-model.ts` returned a `GameForecast` without `homeML`, `awayML` and `oddsProvider`.
- `forecastTeam()` now copies `homeML`, `awayML` and `provider` directly from the same `GameInfo.odds` quote. The raw American odds are not reconstructed from `pMarket`; `pMarket` remains the existing de-vigged probability. Missing values remain `null`.
- This is a forecast-record/provenance correction only. It does not change team probabilities, candidate generation, market prices, selection, discipline thresholds, staking, agent participation or engine version. MMA forecasts already populate the three required fields.
- One regression test verifies the exact original `-165 / +145` pair and provider survive into the team forecast. `tests/team-model.test.ts` and `tests/forecast.test.ts` pass 45/45 under the sandbox runner. A direct strict TypeScript check could not complete because project Drizzle dependencies / declarations are absent; no full app typecheck or Next build is claimed.
- The package advances the application marker to v5.9.1; `ENGINE_VERSION = 6`, `PROMPT_VERSION = 6` and playbook v6 remain unchanged.
- Next verification: upload extraction, full Vercel TypeScript check + production build, then inspect newly persisted forecast rows / Scoreboard moneyline provenance.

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

The deletion-capable upload workflow and `NEONSLIP_GITHUB_TOKEN` secret are active. The v5.9.0 strategy-pipeline delivery extracted at commit `beb2689`, but its Vercel production compilation then failed TypeScript because `forecastTeam()` omitted the required pregame quote fields. This v5.9.1 package repairs that forecast record contract; the full Vercel TypeScript check / production build remains pending. Vercel uses `bash scripts/vercel-ignore-build.sh`; live docs-only skip vs app-change build outcomes remain separate checks (K-28). The daily cron still depends on `CRON_SECRET` and redeployment; adding the v5.8.1 daily snapshot writer does not activate the scheduler by itself.

**Continuity rule:** every delivery includes the complete updated project records in the same ZIP as its code changes. `PROJECT_BIBLE.md` preserves the full history; `HANDOFF.md` is the current snapshot; `LAST_DELIVERY.json` carries exact paths, source SHA and SHA-256 hashes. See `docs/operations/SESSION_RECORDS.md`.
