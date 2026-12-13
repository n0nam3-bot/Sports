# NEONSLIP — Project Map

**Repository:** `n0nam3-bot/Sports` · `main` · Next.js App Router · TypeScript · Node tests / PGlite. The current repository organization follows the documentation-first pattern used in EMS while preserving NEONSLIP’s existing Next.js source layout.

## Authority and document order

1. `HANDOFF.md` — current operational state and exact source baseline.
2. `AGENTS.md` — permanent AI / contributor rules.
3. `docs/README.md` — documentation index.
4. `docs/architecture/INVARIANTS.md` — rules that must not regress.
5. `docs/architecture/SOURCE_INVENTORY.md` — source navigation and test coverage pointers.
6. `PROJECT_BIBLE.md` — complete product, architecture, data, API, testing, issue, roadmap, decision and historical record.
7. Source code, tests and current Git history — final authority when a document is stale.

## Root

| Path | Purpose |
|---|---|
| `src/` | Next.js application, API routes, UI, database and business logic. |
| `tests/` | Node test suite, PGlite database fixtures and fake ESPN feed. |
| `.github/workflows/unpack-update.yml` | Protected phone-upload ZIP extraction workflow (installed separately). |
| `uploads/` | Phone-upload ZIP inbox; processed ZIPs are deleted after successful extraction. |
| `docs/` | Focused product, architecture, operations, decisions and quality references. |
| `HANDOFF.md` | Concise session entrypoint and current operational snapshot. |
| `PROJECT_BIBLE.md` | Full living project manual, issue register, roadmap, decisions and changelog. |
| `docs/operations/LAST_DELIVERY.json` | Machine-readable latest package manifest for next-session verification. |
| `AGENTS.md` | Permanent AI working rules. |
| `README.md` | Product overview and public repo landing page. |
| `vercel.json` | Vercel daily cron and short helper-script build-filter command. |
| `scripts/vercel-ignore-build.sh` | Fail-open Vercel ignored-build decision based on changed app/build-input paths. |
| `package.json` | Scripts and dependency declarations. |
| `next.config.ts` | Next.js configuration. |
| `drizzle.config.ts`, `drizzle.config.json` | Drizzle tooling configuration. |
| `eslint.config.mjs`, `tsconfig.json`, `tsconfig.test.json`, `postcss.config.mjs` | Static analysis, TypeScript and CSS build configuration. |
| `src/lib/release.ts` | Application release marker returned by `/api/version`. |

## Documentation layout

```text
HANDOFF.md                 current status / session kickoff
AGENTS.md                  permanent working and delivery rules
PROJECT_MAP.md             repository and source navigator
PROJECT_BIBLE.md           complete living project reference
docs/
  README.md                documentation index
  product/                 product behaviour and scope
  architecture/            system flow, invariants and file inventory
  operations/              phone workflow, ZIP extraction, deployment and session records
    SESSION_RECORDS.md     per-delivery documentation and next-chat verification protocol
    LAST_DELIVERY.json     exact paths and base SHA of the latest update package
  quality/                 tests and acceptance criteria
  decisions/               dated architecture and workflow decisions
```

## Application layout

```text
src/
  app/
    layout.tsx, page.tsx, globals.css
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
  components/       client UI, application shell, views and shared types
  db/               Drizzle schema and lazy DB connection proxy
  lib/              pricing, selection, models, pipeline, agents, forecasts,
                    ledger, grading, agent activity / shadow evaluation, schema bootstrap, provider routing, release
```

## Repository hygiene

The 23 historical one-shot `patch_*.py` / `fix_*.py` / `rewrite_scope.js` root files were obsolete and unreferenced by the application. They were removed by the repository-organization update; do not recreate them. Keep required Next.js / TypeScript / PostCSS / Drizzle configuration files at the root because their tooling expects those paths. The two Drizzle config files remain a tracked follow-up (K-12), not part of this cleanup.

## Data-flow ownership

- `src/app/api/*` owns HTTP method validation, request parsing, authorization gates and response shaping.
- `src/lib/engine.ts` orchestrates slate → candidate generation → bounded review → selection → persistence / forecast storage; it records aggregate agent participation in the existing `runs.council` JSONB and no-stake Strict / Standard / Loose + reviewer counterfactuals in `shadow_evaluations`. `src/lib/shadow-evaluation.ts` contains pure aggregation; shadow grading reuses production settlement functions but updates no actual wager / agent records. Injury sampling is in `espn.ts`; sportsbook market validity and unknown-injury model adjustments are in `team-model.ts` / `selection.ts`.
- `src/lib/team-model.ts`, `mma-model.ts`, `mma-picks.ts`, `edge.ts`, `selection.ts` own the core pricing and selection logic.
- `src/lib/war-room-summary.ts` computes the shared compact commissioner disclosure label for War Room and Ledger from fresh positive-unit picks only; carried references and invalid / zero stakes are excluded.
- `src/components/runs-view.tsx` places an independent collapsed commissioner-analysis disclosure inside each date-grouped Ledger run card, immediately above that run’s prediction table; the Log retains its existing expanded history context.
- `src/lib/agents.ts`, `playbook.ts`, `roster.ts`, `health.ts` own reviewer playbooks, records, gating and ladder behaviour. `src/lib/agent-activity.ts` aggregates safe per-run participation; `/api/agents` exposes last-50-run aggregates to `agents-view.tsx` without exposing picks, matchups or workspace identifiers.
- `src/lib/grading.ts`, `daily.ts`, `forecast.ts`, `ledger-export.ts`, `bets.ts` own grading, forecasts, daily jobs and user tracking.
- `src/lib/schema.ts` bootstraps raw additive SQL; `src/db/schema.ts` mirrors the Drizzle model. `src/lib/pregame-snapshot-store.ts` is the shared pregame snapshot writer called by both `/api/slate` and `src/lib/daily.ts`; `src/lib/pregame-snapshot.ts` merges populated sportsbook fields without erasing known values and preserves the separate combat projection inside the existing JSONB payload. `src/lib/pregame-odds.ts` remains responsible for safe pregame/saved/legacy quote selection. `src/lib/scoreboard-bets.ts` independently aggregates settled, positive-stake public Ledger moneyline/fight-winner rows; it never reads personal My Bets.
- `src/components/app-shell.tsx` coordinates UI state and top-level views; individual `*-view.tsx` modules own their screens.

For complete file-by-file descriptions and named tests, see `docs/architecture/SOURCE_INVENTORY.md` and PROJECT_BIBLE §§4–15.
