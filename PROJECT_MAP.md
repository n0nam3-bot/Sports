# NEONSLIP — Project Map

**Repository:** `n0nam3-bot/Sports` · `main` · Next.js App Router · TypeScript · Node tests / PGlite.

## Authority and document order
1. `HANDOFF.md` — current operational state and exact source baseline.
2. `AGENTS.md` — permanent contributor / AI rules.
3. `docs/README.md` — focused documentation index.
4. `docs/architecture/INVARIANTS.md` — rules that must not regress.
5. `docs/architecture/SOURCE_INVENTORY.md` — source navigation and test pointers.
6. `PROJECT_BIBLE.md` — full product / technical reference and history.
7. Source code, tests and current Git history — final authority when records disagree.

## Root layout
| Path | Purpose |
|---|---|
| `src/` | Next.js application, API routes, UI, database and business logic. |
| `tests/` | Node test suite, PGlite fixtures and fake ESPN feed. |
| `.github/workflows/unpack-update.yml` | Protected phone-upload ZIP extraction workflow; installed separately. |
| `uploads/` | Phone-upload ZIP inbox; processed ZIPs are removed after successful extraction. |
| `docs/` | Product, architecture, operations, decisions and quality references. |
| `HANDOFF.md` | Concise session entrypoint and current operational snapshot. |
| `PROJECT_BIBLE.md` | Living product manual, architecture, issue register, roadmap and changelog. |
| `docs/operations/LAST_DELIVERY.json` | Machine-readable latest package manifest and checks. |
| `AGENTS.md` | Permanent AI / contributor rules. |
| `README.md` | Public repo landing page. |
| `vercel.json` | Vercel cron and ignored-build command. |
| `scripts/vercel-ignore-build.sh` | Fail-open changed-path build filter. |
| `package.json` | Scripts and dependency declarations. |
| `src/lib/release.ts` | Application release marker returned by `/api/version`. |

## Application layout
```text
src/
  app/
    api/
      agents/route.ts
      bets/route.ts
      cron/daily/route.ts
      diag/route.ts
      forecasts/route.ts
      grade/route.ts
      health/route.ts
      keys/test/route.ts
      ledger/export/route.ts
      runs/route.ts
      runs/[id]/route.ts
      runs/public/route.ts
      scoreboard/route.ts
      setup/route.ts
      slate/route.ts
      version/route.ts
  components/
    app-shell.tsx
    agents-view.tsx
    forecast-panel.tsx
    ledger.ts
    my-bets-view.tsx
    runs-view.tsx
    scoreboard-view.tsx
    types.ts
    war-room.tsx
  db/
    index.ts
    schema.ts
  lib/
    agents.ts
    agent-activity.ts
    bets.ts
    daily.ts
    engine.ts
    forecast.ts
    grading.ts
    ledger-export.ts
    pregame-odds.ts
    pregame-snapshot.ts
    pregame-snapshot-store.ts
    scoreboard-accounting.ts   # v5.10.8 canonical sports and Ledger accounting
    scoreboard-bets.ts         # existing settled BET contract / calibration helper
    schema.ts
    shadow-evaluation.ts
    war-room-summary.ts
    release.ts
 tests/
   scoreboard-accounting.test.ts # v5.10.8 regression coverage
```

## Data-flow ownership
- `src/app/api/*` owns request validation, authorization, query and response shaping.
- `src/lib/engine.ts` orchestrates slate → candidate generation → bounded review → selection → persistence / forecast storage.
- `src/lib/team-model.ts`, `mma-model.ts`, `mma-picks.ts`, `edge.ts` and `selection.ts` own core pricing and selection logic.
- `src/lib/grading.ts` and `daily.ts` own settlement and daily forecast / grade orchestration.
- `src/lib/forecast.ts` owns forecast scoring, Brier comparison and calibration.
- `src/lib/scoreboard-accounting.ts` owns pure canonical sport identity, duplicate suppression and shared Ledger BET result summaries for the Scoreboard.
- `/api/scoreboard` returns forecast skill metrics separately from overall `moneylineBets` and `moneylineBySport` Ledger metrics.
- `src/components/scoreboard-view.tsx` labels forecast records and actual Ledger BET records separately; My Bets is not part of either public Scoreboard measure.
- `src/lib/ledger.ts` / `src/components/ledger.ts` own the shared Ledger rules; `src/lib/bets.ts` owns private My Bets.
- `src/lib/schema.ts` bootstraps additive SQL; `src/db/schema.ts` mirrors Drizzle tables.

## Repository hygiene
The historical one-shot root patch / fix scripts were removed; do not recreate them. Keep Next.js, TypeScript, PostCSS and Drizzle configuration files at their expected root paths. Workflow files remain protected and out of ordinary update ZIPs.
