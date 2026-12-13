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
      → ESPN slate and event enrichment (injury lookups evenly sampled across slate)
      → market de-vig and model adjustments (unknown injury data is explicit; sportsbook prices must be posted)
      → candidate generation
      → bounded reviewer checks (optional LLM; only explicit KEEP earns reviewer backing)
      → selection, staking, correlation and lean gates
      → actual run / picks / forecasts + aggregate agent activity in runs.council JSONB
      → no-stake Strict / Standard / Loose and reviewer TRIM / VETO observations in shadow_evaluations
  → API response → app-shell and focused UI components

Daily Vercel Cron
  → GET/POST /api/cron/daily
  → daily.ts → forecast upcoming events + grade finished events
  → no manual run, no bet placement, idempotent writes
```

## Responsibility boundaries
- API routes are adapters; pure domain logic belongs in `src/lib/`.
- `src/lib/engine.ts` coordinates pipeline operations.
- Team and MMA pricing are separate modules, with shared edge / selection primitives.
- `agents.ts`, `playbook.ts`, `roster.ts` and `health.ts` manage review playbooks and evidence gates. `agent-activity.ts` separately aggregates participation; `/api/agents` exposes counts/statuses to the Roster without turning activity into a performance record.
- `forecast.ts`, `daily.ts`, `grading.ts` and `ledger-export.ts` handle forecast lifecycle, settlement and reporting. `shadow-evaluation.ts` aggregates no-stake counterfactuals; `gradeShadowEvaluations()` reuses settlement helpers but writes only to its own table.
- Components consume API payload types from `src/components/types.ts`; do not import server-only modules into client components.

## Persistence

`src/db/schema.ts` is the Drizzle schema. `src/lib/schema.ts` is the runtime bootstrap. Both must stay aligned. The runtime DB connection is lazy (`src/db/index.ts`). See PROJECT_BIBLE §§4, 11–13 for the full model and API contracts.

## Strategy integrity and agent accountability

- Injury enrichment is a bounded, evenly spread sample across a slate. A successfully fetched empty report is not the same as an unavailable report; unknown reports provide no MEDIC adjustment and carry additional EV / stake-trust safeguards.
- Spread and game-total markets require actual two-sided posted prices. SHARP validates price quality but cannot satisfy a directional confirmation requirement.
- Reviewer records credit only explicit, valid KEEP decisions; trims / vetoes are activity, not pick backing. Deterministic convergence / underdog rules remain separately observable.
- Every run writes aggregate activity to existing `runs.council` JSONB. It is not W–L and does not include identifiers, picks, matchup names, odds, prompts or API keys. A no-pending grading cycle still triggers playbook reevaluation.

## Evidence limits

Fake ESPN / PGlite tests prove local deterministic behaviour only. They do not prove current ESPN feed compatibility, actual Vercel deployment, production DB behaviour or phone layout. Activity telemetry also cannot establish an agent's skill without prospective counterfactual outcomes. Verify live feeds, Actions, Vercel, production DB, shadow evaluation and phone layout separately.

### War Room presentation

The released-pick cards stay visible while the commissioner headline / memo, run exposure and probability, repeats, selection funnel and near-miss notes are inside a collapsed-by-default native disclosure. The summary row shows the fresh positive-unit play count and newly risked units; carried references are excluded from those figures. This is presentation-only and does not affect the engine or card.

