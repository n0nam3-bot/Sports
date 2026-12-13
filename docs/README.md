# NEONSLIP Documentation Index

Start with [`../HANDOFF.md`](../HANDOFF.md) for current status and [`../AGENTS.md`](../AGENTS.md) for working rules. [`../PROJECT_MAP.md`](../PROJECT_MAP.md) is the source navigator; [`../PROJECT_BIBLE.md`](../PROJECT_BIBLE.md) contains the detailed operating manual and project history.

## Product
- [`product/PRODUCT_OVERVIEW.md`](product/PRODUCT_OVERVIEW.md) — product purpose, markets, workflow and product stance.

## Architecture
- [`architecture/SYSTEM_OVERVIEW.md`](architecture/SYSTEM_OVERVIEW.md) — runtime, request path and data flow.
- [`architecture/INVARIANTS.md`](architecture/INVARIANTS.md) — non-negotiable product, engine, ledger, security, schema and delivery rules.
- [`architecture/SOURCE_INVENTORY.md`](architecture/SOURCE_INVENTORY.md) — route / component / library / test navigation.
- [`architecture/AGENT_ACTIVITY.md`](architecture/AGENT_ACTIVITY.md) — agent role / run status telemetry, privacy boundaries and distinction between participation and graded pick credit.
- [`architecture/SHADOW_EVALUATION.md`](architecture/SHADOW_EVALUATION.md) — Strict / Standard / Loose counterfactuals, reviewer TRIM / VETO outcome analysis, price provenance and shadow-data privacy.

## Operations
- [`operations/OWNER_GUIDE.md`](operations/OWNER_GUIDE.md) — phone-only one-time setup and routine ZIP upload steps.
- [`operations/UPDATE_PROCESS.md`](operations/UPDATE_PROCESS.md) — GitHub Actions extraction, archive contract and Vercel ignored-build behaviour.
- [`operations/SESSION_RECORDS.md`](operations/SESSION_RECORDS.md) — delivery documentation and next-chat verification protocol.
- [`operations/LAST_DELIVERY.json`](operations/LAST_DELIVERY.json) — exact file manifest, base SHA and per-file SHA-256 hashes.

## Decisions
- [`decisions/001-phone-first-release-flow.md`](decisions/001-phone-first-release-flow.md) — ZIP-inbox extraction and changed-path deployment flow.
- [`decisions/002-war-room-forecast-and-odds-history.md`](decisions/002-war-room-forecast-and-odds-history.md) — saved forecast analysis and pregame moneyline snapshots.
- [`decisions/003-date-grouped-ledger-and-log-references.md`](decisions/003-date-grouped-ledger-and-log-references.md) — date grouping without run merging; carried Log references.
- [`decisions/004-full-pregame-market-snapshots-and-ml-scoreboard.md`](decisions/004-full-pregame-market-snapshots-and-ml-scoreboard.md) — full pregame markets and compact forecast accuracy by sport.
- [`decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md`](decisions/005-pregame-combat-snapshots-and-scoreboard-bet-calibration.md) — combat snapshots and forecast / actual BET separation.
- [`decisions/006-strategy-pipeline-integrity-and-agent-activity.md`](decisions/006-strategy-pipeline-integrity-and-agent-activity.md) — v5.9.0 strategy safeguards.
- [`decisions/007-prospective-shadow-evaluation.md`](decisions/007-prospective-shadow-evaluation.md) — Strict / Standard / Loose and reviewer counterfactual boundaries.
- [`decisions/008-collapsible-war-room-commissioner-summary.md`](decisions/008-collapsible-war-room-commissioner-summary.md) — collapsed-by-default War Room analysis disclosure.
- [`decisions/009-prediction-ledger-commissioner-disclosure.md`](decisions/009-prediction-ledger-commissioner-disclosure.md) — per-run Ledger disclosure.
- [`decisions/010-ledger-date-auto-scroll.md`](decisions/010-ledger-date-auto-scroll.md) — scroll to the newly opened slate-date header.
- [`decisions/011-scoreboard-sport-and-ledger-reconciliation.md`](decisions/011-scoreboard-sport-and-ledger-reconciliation.md) — canonical sport identities and separate actual Ledger W–L by sport.

## Quality
- [`quality/TESTING_AND_ACCEPTANCE.md`](quality/TESTING_AND_ACCEPTANCE.md) — test commands, historical baselines and release acceptance.

**Maintenance:** every delivery updates HANDOFF, PROJECT_BIBLE, `LAST_DELIVERY.json` and affected focused docs in the same ZIP as code changes. Update `PROJECT_MAP.md` and `SOURCE_INVENTORY.md` when paths, modules, routes, tests or ownership change.
