# NEONSLIP Documentation Index

Start with [`../HANDOFF.md`](../HANDOFF.md) for current status and [`../AGENTS.md`](../AGENTS.md) for working rules. [`../PROJECT_MAP.md`](../PROJECT_MAP.md) is the source navigator; [`../PROJECT_BIBLE.md`](../PROJECT_BIBLE.md) contains the detailed operating manual and project history.

## Product
- [`product/PRODUCT_OVERVIEW.md`](product/PRODUCT_OVERVIEW.md) — product purpose, markets, workflow and product stance.

## Architecture
- [`architecture/SYSTEM_OVERVIEW.md`](architecture/SYSTEM_OVERVIEW.md) — runtime, request path and data flow.
- [`architecture/INVARIANTS.md`](architecture/INVARIANTS.md) — non-negotiable product, engine, ledger, security, schema and delivery rules.
- [`architecture/SOURCE_INVENTORY.md`](architecture/SOURCE_INVENTORY.md) — route / component / library / test navigation.
- [`architecture/AGENT_ACTIVITY.md`](architecture/AGENT_ACTIVITY.md) — agent role / run status telemetry, privacy boundaries and the distinction between participation and graded pick credit.
- [`architecture/SHADOW_EVALUATION.md`](architecture/SHADOW_EVALUATION.md) — Strict / Standard / Loose counterfactuals, reviewer TRIM / VETO outcome analysis, price-provenance rules and shadow-data privacy.

## Operations
- [`operations/OWNER_GUIDE.md`](operations/OWNER_GUIDE.md) — phone-only one-time setup and routine ZIP upload steps.
- [`operations/UPDATE_PROCESS.md`](operations/UPDATE_PROCESS.md) — GitHub Actions extraction, archive contract and Vercel ignored-build behaviour.
- [`operations/SESSION_RECORDS.md`](operations/SESSION_RECORDS.md) — how every delivery updates the project record and how the next chat verifies it.
- [`operations/LAST_DELIVERY.json`](operations/LAST_DELIVERY.json) — exact file manifest, base SHA and per-file SHA-256 hashes to verify before new work.

## Decisions
- [`decisions/001-phone-first-release-flow.md`](decisions/001-phone-first-release-flow.md) — why the repository uses ZIP-inbox extraction, explicit deletion manifests and Vercel changed-path filtering.
- [`decisions/002-war-room-forecast-and-odds-history.md`](decisions/002-war-room-forecast-and-odds-history.md) — saved forecast analysis and pregame moneyline snapshots.
- [`decisions/003-date-grouped-ledger-and-log-references.md`](decisions/003-date-grouped-ledger-and-log-references.md) — group runs by date without merging records; explain carried Log references.
- [`decisions/004-full-pregame-market-snapshots-and-ml-scoreboard.md`](decisions/004-full-pregame-market-snapshots-and-ml-scoreboard.md) — preserve full pregame markets, use a single-open Ledger date accordion, and show forecast confidence / hit rate by sport.
- [`decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md`](decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md) — capture sportsbook and combat markets from both interactive and daily ingestion, and distinguish forecast calibration from actual settled Ledger BET performance.
- [`decisions/006-strategy-pipeline-integrity-and-agent-activity.md`](decisions/006-strategy-pipeline-integrity-and-agent-activity.md) — v5.9.0 safeguards for injury coverage, posted prices, independent confirmation, reviewer attribution and activity telemetry.
- [`decisions/007-prospective-shadow-evaluation.md`](decisions/007-prospective-shadow-evaluation.md) — v5.10.0 no-stake Strict / Standard / Loose and reviewer counterfactual evaluation boundaries (Strict added in v5.10.3).
- [`decisions/008-collapsible-war-room-commissioner-summary.md`](decisions/008-collapsible-war-room-commissioner-summary.md) — keep the new-play / newly-risked summary visible while placing commissioner memo, funnel and risk notes behind an accessible disclosure.
- [`decisions/009-prediction-ledger-commissioner-disclosure.md`](decisions/009-prediction-ledger-commissioner-disclosure.md) — mirror the compact commissioner disclosure inside every run card in each date-grouped Prediction Ledger panel, directly above that run’s picks.
- [`decisions/010-ledger-date-auto-scroll.md`](decisions/010-ledger-date-auto-scroll.md) — automatically return the viewport to the newly opened slate-date header when switching away from a long expanded day.

## Quality
- [`quality/TESTING_AND_ACCEPTANCE.md`](quality/TESTING_AND_ACCEPTANCE.md) — test commands, historical baseline, validation boundaries and release acceptance.

**Maintenance:** every delivery updates HANDOFF, PROJECT_BIBLE, `LAST_DELIVERY.json` and any affected focused docs in the same ZIP as code changes. The next chat verifies the manifest against public `main` before proceeding. Update `PROJECT_MAP.md` and `SOURCE_INVENTORY.md` whenever paths, modules, routes, tests or ownership change.
