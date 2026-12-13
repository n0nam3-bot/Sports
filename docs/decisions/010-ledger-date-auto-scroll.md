# Decision 010 — Automatic scroll to the selected Ledger date

**Status:** Accepted

**Release:** v5.10.7

## Context

The Prediction Ledger allows one slate-date group to be open at a time. Some days contain long commissioner details and Agent Transcripts. When a user opens another date, React collapses the previous day and the document height above the newly opened date changes. The browser can retain the old scroll offset, leaving the user partway down the new date instead of at its header.

## Decision

Track the rendered date header buttons by slate date. When `expandedDate` changes from one value to a different non-null date, use a post-render effect and `requestAnimationFrame` to scroll that date header into view with `block: start`. A `scroll-mt-24` offset keeps the header clear of the app chrome. Respect `prefers-reduced-motion` by using automatic rather than smooth scrolling when requested.

Do not scroll on initial mount, when the open date is collapsed to `null`, or when a date remains selected. A filter or section reset that sets the open date to `null` followed by selecting a date does scroll to that newly opened date.

## Consequences

- Users land at the start of the selected day after switching dates, even if the previous date contained a long disclosure or transcript.
- The existing one-open-date rule and date grouping remain unchanged.
- This is a presentation-only behavior; no date/run/prediction data or betting behavior changes.
- Pure transition behavior is covered by `tests/ledger.test.ts`; full browser/phone confirmation remains a post-deployment acceptance check.
