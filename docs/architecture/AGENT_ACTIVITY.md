# NEONSLIP — Agent Activity and Performance

## Why activity and W–L are separate

The 17-agent roster contains quantitative scouts, data/risk validators, sport reviewers and council roles. They are not 17 independent bet generators. A data validator can be active without backing a bet; a sport reviewer can be skipped because no candidate from that sport reached the bounded shortlist; a valid pass is not inactivity.

The Roster therefore displays two separate evidence tracks:

- **Activity:** whether the role ran, what aggregate workload it saw, what review decisions it made and whether any of its candidates were selected.
- **Performance:** W–L and price-based record credit only when the agent actually backed a positive-unit Ledger pick that was released and later graded.

## Storage contract

Each completed War Room run may include an optional `agentActivity` array inside the existing `runs.council` JSONB. No SQL table or migration is added. Each row stores only:

- codename, role and run status;
- games and candidates reviewed;
- candidates explicitly backed and picks released;
- reviewer KEEP / TRIM / VETO counts;
- a short bounded explanatory note.

The activity payload must not contain workspace / owner identifiers, game or matchup names, individual picks, odds, model prompts, visitor keys or environment secrets. `/api/agents` reads the most recent 50 runs and returns aggregate counts for the shared HOUSE roster. It does not return the raw run rows or associate activity with a visitor workspace. Public notes are fixed templates built only from status and aggregate counts; arbitrary LLM commentary and provider exception strings are never copied into the activity payload.

## Status meaning

| Status | Meaning |
|---|---|
| `active` | The deterministic role ran, or an LLM reviewer completed its bounded review. |
| `model_only` | The hybrid MMA model ran but optional LLM review did not complete. |
| `no_candidates` | No eligible games/candidates were available for that role in this run. |
| `not_called` | Optional LLM review was not enabled / invoked; deterministic pipeline remained in control. |
| `not_configured` | A review job had no usable model/provider configuration. |
| `budget_skipped` | The reviewer was skipped to preserve the execution time budget. |
| `failed` | The review call failed; this is not a veto or a pass. |
| `data_unavailable` | The role lacked the upstream data it is responsible for validating. |
| `not_requested` | The role's optional market family was not requested. |
| `not_applicable` | The run did not require that function (for example, no stake to size). |
| `not_seen` (UI aggregate only) | No run in the sampled window contained telemetry for the role. Older runs predate this feature; it does not mean the agent was inactive. |

## Attribution rules

- Sport experts receive candidate backing only when their parsed review for that candidate is a valid `KEEP`. Mere sport membership is not backing.
- `TRIM` and `VETO` are visible activity and affect candidate handling, but they do not mean the reviewer backed the bet.
- STRATEGA's two-signal convergence and CONTRARIAN's plus-money underdog rule remain explicit deterministic contribution paths, separate from optional LLM review.
- MMA_EXPERT is hybrid: the deterministic joint combat model can run without LLM; LLM activity is a separate addition.
- QUANT counts team-sports market-anchored work, not MMA candidates handled by the joint combat model. MEDIC, CHRONO, SHARP, PROPS, HISTORIAN, RISK and COMMISSIONER report their own distinct responsibilities.

## Shadow Lab follow-through (v5.10.0)

The Roster now includes aggregate Strict / Standard / Loose counterfactual selection results and reviewer TRIM / VETO outcome diagnostics. The table and metrics are documented in [`SHADOW_EVALUATION.md`](SHADOW_EVALUATION.md). Reviewer activity still does not equal skill: veto outcomes count only for applied vetoes against candidates selected before review; TRIM Brier includes only confirmed applied non-zero trims and is isolated one-review probability math, not causal card attribution.

The first production release starts collecting observations prospectively, so the initial view will be sparse. Model-priced rows are excluded from return metrics; no actual wager, Ledger P/L, agent rating or playbook state is affected. The system does not automatically tune thresholds or prompts from shadow metrics. Activity telemetry and shadow results must be interpreted separately and against sample size / verified prices.
