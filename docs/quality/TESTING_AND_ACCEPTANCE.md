# NEONSLIP — Testing and Release Acceptance

The complete prior acceptance matrix is retained at the immutable v5.10.7 baseline: [TESTING_AND_ACCEPTANCE.md at `45ae2003dffe782c9f41a54c2a499312077a9397`](https://github.com/n0nam3-bot/Sports/blob/45ae2003dffe782c9f41a54c2a499312077a9397/docs/quality/TESTING_AND_ACCEPTANCE.md).

## Local project checks

Run in the sandbox, not on the owner's phone:

```bash
npm install
npm test
npm run typecheck
npm run typecheck:tests
npx next build
npx eslint .
```

`package.json` defines `test`, `typecheck`, `typecheck:tests`, `build` and `lint`. No lockfile is recorded in the source snapshot; do not invent `npm ci` instructions. A historical v5.5.1 baseline recorded 275/275 tests, application and test TypeScript checks and Next build passing; ESLint had four pre-existing errors and one warning. These are historical, not current verification.

## Scoreboard accounting acceptance — v5.10.8

- Every uniquely graded forecast counts regardless of whether it was selected as a wager. Forecast W–L is not actual betting W–L.
- Sport aliases canonicalize before forecast aggregation and actual BET sport grouping. NBA aliases collapse to NBA; NCAAB and NCAAF remain distinct; UFC, DWCS and PFL remain distinct.
- Forecast duplicates caused by sport aliases contribute once per canonical sport / event ID. When event ID is absent, the fallback identity is slate date plus normalized matchup. Graded rows take precedence over pending duplicates. Source rows are not mutated.
- The actual Ledger aggregate reads the shared `predictions` table only. It must not filter on legacy `runs.isPublic` and must not read private `user_bets`.
- Qualifying actual BETs have `units > 0` and category `moneyline` or `fight_ml`. Zero-unit leans and all other markets are excluded.
- De-duplicate wagers using canonicalized `dedupeKey`; legacy fight segment `FIGHT` and current `FULL` resolve to the same identity.
- Overall and by-sport summaries show wins, losses, decided W–L, hit rate, pending, pushes and voids. Hit-rate denominator is wins + losses only. Pending, pushes and voids never become wins or losses.
- Overall W–L includes qualifying settled BETs even when `modelProb` is missing. BET calibration includes only decided rows with valid stored model probabilities.
- UI clearly labels Forecast accuracy by sport separately from Actual Ledger BET results by sport. My Bets remains private and excluded.
- No engine / prompt / playbook version, market selection, release threshold, pricing, staking, grading rule or database schema change.

## Focused tests

`node --experimental-strip-types --test tests/scoreboard-accounting.test.ts` must pass all five cases. The pure accounting helper must pass strict no-emit TypeScript checking. Changed TS / TSX files must transpile with zero syntax diagnostics. API contract checks must confirm the route returns overall `moneylineBets` and `moneylineBySport`, and the component consumes those fields.

## Other acceptance gates

Full `npm test`, application / test typechecks, PGlite / Drizzle integration, Next production build, ESLint and live Neon / ESPN checks are separate requirements. Do not infer them from focused tests or syntax transpilation. Vercel's production build is required after Actions extraction. Confirm `/api/version`, `/api/health` and `/api/scoreboard` live after deploy. Perform phone acceptance for sport rows, forecast totals, BET W–L by sport, calibration, and pending / push / void labels.

## Historical Scoreboard acceptance references

- v5.8.1: BET W–L includes only positive-unit Ledger team moneyline / fight-winner rows; excludes leans, non-moneyline markets and private My Bets; pending / push / void shown separately.
- v5.8.2: cyan means actual forecast win rate, amber means average stated probability, violet means actual settled BET win rate; small samples are cautionary.
- v5.10.3: daily Ledger W–L / NET unit P&L excludes carried references and zero-unit leans.
- v5.10.7: selected-date header scrolls into view after switching the expanded Ledger date; reduced-motion behavior is respected.
