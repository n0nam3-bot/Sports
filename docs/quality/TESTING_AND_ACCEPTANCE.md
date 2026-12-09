# NEONSLIP — Testing and Release Acceptance

## Local project checks

Run in the sandbox (not on the owner's phone):

```bash
npm install
npm test
npm run typecheck
npm run typecheck:tests
npx next build
npx eslint .
```

`package.json` defines `test`, `typecheck`, `typecheck:tests`, `build` and `lint` (the `lint` script is `eslint .`). No lockfile is present in the recorded repository snapshot; do not invent `npm ci` instructions until a lockfile exists.

## Recorded baseline at v5.5.1

- 275 / 275 tests passed (roughly 120 seconds).
- Application TypeScript and test TypeScript checks passed.
- `next build` passed on the recorded clean source snapshot.
- ESLint had 4 pre-existing errors and 1 warning (K-04); avoid adding new lint issues.
- Tests use fake ESPN and PGlite; they do not validate the live ESPN feed, live Neon database, Vercel deployment or real phone layout.

These are historical results. Each delivery must report commands actually run in the current sandbox and any environment limitation. Never label a historical baseline as freshly verified.

## Which tests to extend

- Pricing / edge / gates / staking: `edge.test.ts`, `selection.test.ts`, `team-model.test.ts`, `mma-model.test.ts`, `mma-picks.test.ts`.
- Grading / ledger / reruns: `grading.test.ts`, `ledger.test.ts`, `ledger-export.test.ts`, integration pipeline tests.
- Schema: `schema-upgrade.test.ts`, `schema-retry.test.ts`.
- Daily job / secret guard / dates: `daily-job.test.ts`.
- Forecasts / Scoreboard: `forecast.test.ts` plus pipeline integration coverage.
- Agent specs / playbook lifecycle: `playbook.test.ts`, `playbooks.integration.test.ts`, `playbooks.pipeline.test.ts`.
- ESPN parsing: `espn-parse.test.ts` and fake ESPN fixtures.

See PROJECT_BIBLE §15 for scenario details and mutation-testing lessons.

## Infrastructure acceptance

Before shipping an update-pipeline change:
- Parse `vercel.json` and preserve the cron schedule.
- Validate workflow YAML structure and confirm trigger / branch / permission / concurrency.
- Test the ZIP extractor on valid repo-relative paths and hostile ZIP entries (traversal, absolute, protected workflow, secrets, symlink, duplicate, size / count).
- Test Vercel `ignoreCommand` against upload-only, docs-only, app-source, build-config and missing-parent cases.
- Verify archive paths exactly match the project tree and include complete files.
- Keep first Actions run, Vercel deploy, live API and phone acceptance marked unverified until actually checked.
