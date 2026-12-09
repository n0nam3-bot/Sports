# NEONSLIP

**Market-anchored sports-betting intelligence.** NEONSLIP analyses sports slates, prices candidate markets against sportsbook odds, and releases only plays that clear its selection and risk rules. A pass is valid; a forecast is not a bet.

The application covers NBA, NFL, NCAAF, NCAAB, MLB, NHL and MMA (UFC, DWCS and PFL). It includes a Ledger / Log, forecasts and Scoreboard, agent playbooks, and a personal My Bets tracker.

## Project documentation

- [`HANDOFF.md`](HANDOFF.md) — current state and instructions for continuing work.
- [`AGENTS.md`](AGENTS.md) — engineering and delivery rules.
- [`PROJECT_MAP.md`](PROJECT_MAP.md) — repository and source navigation.
- [`PROJECT_BIBLE.md`](PROJECT_BIBLE.md) — complete project reference, issue register, roadmap, decisions and history.
- [`docs/README.md`](docs/README.md) — focused documentation index.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL / Neon and Drizzle ORM. The deterministic engine is primary; optional LLM providers act only as bounded reviewers.

## Development

```bash
npm install
npm run dev
```

Available checks: `npm test`, `npm run typecheck`, `npm run typecheck:tests`, `npm run build`, and `npm run lint`.

## Deployment and updates

The public `main` branch deploys through Vercel. The repository also has a phone-first GitHub Actions ZIP inbox: upload a complete delta ZIP to [`uploads/`](uploads/) and the protected workflow validates and extracts it. See [`docs/operations/OWNER_GUIDE.md`](docs/operations/OWNER_GUIDE.md) and [`docs/operations/UPDATE_PROCESS.md`](docs/operations/UPDATE_PROCESS.md). Never upload secrets or local build output.

## Disclaimer

NEONSLIP provides estimates and record-keeping tools, not guarantees of outcomes. Sports betting involves risk; model probabilities and past results do not ensure future performance.
