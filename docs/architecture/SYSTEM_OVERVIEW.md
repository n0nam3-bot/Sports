# NEONSLIP — System Overview

## Runtime stack

- Next.js 16 App Router / React 19 / TypeScript strict mode / Tailwind 4.
- PostgreSQL through `pg` and Drizzle ORM; `src/lib/schema.ts` also performs idempotent raw-SQL bootstrap.
- ESPN public JSON is the primary keyless sports feed. LLM provider calls are optional and bounded.
- Automated tests use Node's test runner (`tsx --test`), PGlite and a fake ESPN feed.
- Production host is documented as GitHub → Vercel + Neon. `vercel.json` owns the once-daily cron and Vercel ignored-build command.

## Request and pipeline flow

```text
Browser / War Room
  → Next.js API route (src/app/api/*)
  → request validation / owner / key / admin gates
  → src/lib/engine.ts
      → ESPN slate and event enrichment
      → market de-vig and model adjustments
      → candidate generation
      → bounded reviewer checks (optional LLM)
      → selection, staking, correlation and lean gates
      → run / pick / forecast persistence
  → API response → app-shell and focused UI components
      → Tonight's Board cards pair each game with its saved forecast snapshot
      → Scoreboard latest results show captured pregame odds/provider

Daily Vercel Cron
  → GET/POST /api/cron/daily
  → daily.ts → forecast upcoming events + grade finished events
  → no manual run, no bet placement, idempotent writes
```

## Responsibility boundaries
- API routes are adapters; pure domain logic belongs in `src/lib/`.
- `src/lib/engine.ts` coordinates pipeline operations.
- Team and MMA pricing are separate modules, with shared edge / selection primitives.
- `agents.ts`, `playbook.ts`, `roster.ts` and `health.ts` manage review playbooks and evidence gates.
- `forecast.ts`, `daily.ts`, `grading.ts` and `ledger-export.ts` handle forecast lifecycle, settlement and reporting.
- Components consume API payload types from `src/components/types.ts`; do not import server-only modules into client components. The War Room joins forecasts by `sport|eventId`; the Scoreboard prefers raw pregame odds snapshots and labels historical no-vig fair-price reconstructions explicitly.

## Persistence

`src/db/schema.ts` is the Drizzle schema. `src/lib/schema.ts` is the runtime bootstrap. Both must stay aligned. The runtime DB connection is lazy (`src/db/index.ts`). See PROJECT_BIBLE §§4, 11–13 for the full model and API contracts.

## Evidence limits

Fake ESPN / PGlite tests prove local deterministic behaviour only. They do not prove current ESPN feed compatibility, actual Vercel deployment, production DB behaviour or phone layout. Verify those separately through the deployed diagnostics and owner/browser acceptance.
