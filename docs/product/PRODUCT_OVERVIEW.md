# NEONSLIP — Product Overview

## Purpose

NEONSLIP is a sports-betting intelligence application that prices sports slates against sportsbook markets and publishes only plays that clear explicit expected-value, signal-convergence, risk and selection thresholds. It covers NBA, NFL, NCAAF, NCAAB, MLB, NHL and MMA promotions UFC / DWCS / PFL. The application also provides forecasts for priced games, an auditable Ledger, Scoreboard and personal My Bets tracker.

## Core product stance
- **Market anchored:** de-vigged sportsbook probability is the prior; model inputs nudge it rather than replacing it with an unconstrained win/loss model.
- **No forced action:** a pass / no-pick slate is a valid output. The funnel and closest calls explain the result.
- **Forecast is not a bet:** every priced game may have a prediction, but only a selected BET receives stake units.
- **Leans have zero stake:** leans are tracked separately and never contaminate the Ledger record, P/L, ratings or gates.
- **Bounded AI:** LLMs are optional reviewers; the deterministic system must function with no visitor-supplied AI keys.
- **Honest pricing:** distinguish posted sportsbook prices from model-derived prices and state the conditions for a playable price.
- **Risk discipline:** fractional Kelly, caps, correlation checks and sport / market-specific selection constraints remain in force.

## Primary surfaces
- War Room: slate setup, run controls, funnel, plays, leans and the saved forecast analysis inside each matching Tonight's Board game card. The forecast snapshot stays readable after kickoff; stale pregame context fades separately.
- Prediction Ledger: released plays and Ledger / Log separation.
- Agent Roster: bounded reviewers, playbooks, standing, lifecycle and audit history.
- Scoreboard: forecast grading, Brier score, market comparison, calibration and both sides' pregame moneylines in Latest Results. New rows use the saved two-sided odds/provider snapshot; older rows show explicitly labelled no-vig fair odds when reconstructable.
- My Bets: owner's personal wager tracker, separate from model-released plays.

## Product truth

A forecast does not establish an edge, a backtest does not prove live performance, and a successful test suite does not establish real ESPN or Vercel behaviour. The application must state uncertainty and evidence boundaries honestly. For detailed rules, see PROJECT_BIBLE §§3–10 and `docs/architecture/INVARIANTS.md`.
