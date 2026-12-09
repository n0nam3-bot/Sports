# NEONSLIP Documentation Index

Start with [`../HANDOFF.md`](../HANDOFF.md) for current status and [`../AGENTS.md`](../AGENTS.md) for working rules. [`../PROJECT_MAP.md`](../PROJECT_MAP.md) is the source navigator; [`../PROJECT_BIBLE.md`](../PROJECT_BIBLE.md) contains the detailed operating manual and project history.

## Product
- [`product/PRODUCT_OVERVIEW.md`](product/PRODUCT_OVERVIEW.md) — product purpose, markets, workflow and product stance.

## Architecture
- [`architecture/SYSTEM_OVERVIEW.md`](architecture/SYSTEM_OVERVIEW.md) — runtime, request path and data flow.
- [`architecture/INVARIANTS.md`](architecture/INVARIANTS.md) — non-negotiable product, engine, ledger, security, schema and delivery rules.
- [`architecture/SOURCE_INVENTORY.md`](architecture/SOURCE_INVENTORY.md) — route / component / library / test navigation.

## Operations
- [`operations/OWNER_GUIDE.md`](operations/OWNER_GUIDE.md) — phone-only one-time setup and routine ZIP upload steps.
- [`operations/UPDATE_PROCESS.md`](operations/UPDATE_PROCESS.md) — GitHub Actions extraction, archive contract and Vercel ignored-build behaviour.

## Decisions
- [`decisions/001-phone-first-release-flow.md`](decisions/001-phone-first-release-flow.md) — why the repository uses ZIP-inbox extraction, explicit deletion manifests and Vercel changed-path filtering.

## Quality
- [`quality/TESTING_AND_ACCEPTANCE.md`](quality/TESTING_AND_ACCEPTANCE.md) — test commands, historical baseline, validation boundaries and release acceptance.

**Maintenance:** every code delivery updates HANDOFF, PROJECT_BIBLE and any affected focused docs. Update `PROJECT_MAP.md` and `SOURCE_INVENTORY.md` whenever paths, modules, routes, tests or ownership change.
