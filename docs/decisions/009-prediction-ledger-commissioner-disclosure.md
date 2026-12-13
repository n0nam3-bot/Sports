# Decision 009 — Prediction Ledger Commissioner Analysis Disclosure

- Date: 2026-12-12
- Status: Accepted
- Release: v5.10.5

## Context

The War Room already places its long commissioner explanation behind a native disclosure, but the date-grouped Prediction Ledger has a separate renderer. In that tab, each run’s commissioner headline, memo and avoided / risk notes still appeared fully expanded between the run header and its pick table. This pushed picks down the page and made the War Room and Ledger behave inconsistently.

## Decision

Add a native `<details>/<summary>` disclosure to each independent run card in the Prediction Ledger. The summary sits immediately above that run’s prediction table and is collapsed by default. Its compact label uses only fresh positive-unit predictions from that run (for example, `4 PLAYS · 2.5u RISKED`). Each run receives its own disclosure even when multiple runs are grouped under one date; records and summaries are not merged.

Expanding the disclosure reveals that run’s stored commissioner headline and memo, new / council exposure and average model win probability when available, discipline, earlier picks still standing, candidate funnel, pricing / data gaps and looked-at-but-not-released risk notes. The pick table and its bet controls remain outside the disclosure and immediately available.

The Log is unchanged: it continues to show carried-reference explanations and its existing commissioner context. The War Room's disclosure is unchanged.

## Guardrails

- Summary counts / units exclude carried references, zero-unit leans, non-finite units and non-positive stakes.
- Use persisted council metadata from the same run; never derive a date-wide council memo by combining different runs.
- The disclosure has no `open` attribute and uses native keyboard-accessible details / summary semantics.
- Do not mutate API records, hide picks, or change Ledger/Log classification, grading, dedupe, export, My Bets, discipline, selection, pricing or staking.
- No database / API schema change is required; the run route already returns the persisted `council` object.

## Presentation refinement — neutral gray treatment (v5.10.6)

The collapsed Ledger disclosure must use the same neutral visual language as the Agent Transcript, not the magenta / pink alert accent. Use a dark `#05080f` surface with a subtle `border-white/8` outline, muted gray chevron (`#5f7089`) that brightens to `#d7e3f0` when expanded, and a neutral gray memo marker (`#8fa3bd`) with a subtle white divider. The visible play count remains neutral white. Keep semantic accents inside the expanded analysis where they carry meaning (for example, cyan standing-pick references and amber risk notes). The War Room disclosure, content, default-collapsed behavior and all prediction / bet interactions are unchanged.
