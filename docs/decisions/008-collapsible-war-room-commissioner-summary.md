# Decision 008 — Collapsible War Room Commissioner Summary

- Date: 2026-12-12
- Status: Accepted
- Release: v5.10.4

## Context

The commissioner memo, slate funnel, repeat-pick references and near-miss / data-gap notes appear immediately above the released pick cards. On long slates this creates a large preamble that pushes the actual predictions down the screen, especially on phones. The Agent Transcript already uses a native expandable disclosure pattern.

## Decision

Wrap the commissioner analysis panel in a native HTML `<details>` disclosure that is collapsed by default. The visible `<summary>` remains compact and displays the count of newly released positive-unit plays and the units newly risked by the run (for example, `4 PLAYS · 2.5u RISKED`). The summary also identifies the content as commissioner analysis and indicates whether details can be shown or hidden.

The expanded content retains the existing commissioner headline and memo, total exposure and probability metrics, earlier-ledger repeats, candidate funnel, and looked-at-but-not-released warnings. The pick cards remain outside the disclosure and visible by default. Native details / summary semantics provide keyboard activation without a custom state machine.

## Guardrails

- Carried picks are never counted as new plays or newly risked units in the compact label.
- The helper accepts an immutable prediction list and does not mutate it.
- Existing pick data, ordering, card visibility, bet controls, ledger, staking, selection, transcript and agent decisions do not change.
- No database, API or engine version change is needed.
- The disclosure begins closed; expanding it is presentation-only.
