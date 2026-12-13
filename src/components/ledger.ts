/**
 * Ledger vs Log.
 *
 * The **Ledger** holds every run that released something NEW (a play or a lean). The **Log** holds the
 * rest that finished: a pass, a re-run whose picks were all already on the ledger ("nothing new"), or a
 * failure. The server tags each run `productive` (it has pick rows of its own) and keeps the two groups
 * in separate windows (GET /api/runs), so a pile of idle runs can never push real ones out of the Ledger.
 *
 * Pure and dependency-free on purpose: Ledger / Log rules, section-specific prediction visibility and
 * non-destructive date grouping live here; the view just draws them, and tests/ledger.test.ts pins the
 * behaviour against representative payloads.
 */

/** The slice of a run these helpers read (RunC satisfies it). */
export interface RunLike {
  status: string;
  /** set by GET /api/runs; absent on the single-run endpoint, so it is derived when missing */
  productive?: boolean;
  predictions: { carried?: boolean }[];
}


export type LedgerSection = "ledger" | "log";

export interface LedgerPerformancePick {
  id: number;
  dedupeKey?: string;
  carried?: boolean;
  units: number;
  odds: number;
  outcome: string;
}

export interface DailyLedgerPerformance {
  /** Unique fresh positive-unit picks, including pending and non-decisive settlements. */
  picks: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  pending: number;
  /** Suggested-stake profit/loss in units; pushes, voids and pending do not move it. */
  unitPnl: number;
}

/**
 * Profit/loss for one positive-unit Ledger pick at its stored American price.
 * This is the same suggested-stake convention used by the Ledger's overall strip;
 * actual placed stakes/prices remain in My Bets.
 */
export function predictionProfitUnits(pick: Pick<LedgerPerformancePick, "units" | "odds" | "outcome">): number {
  if (pick.outcome === "win") {
    if (!Number.isFinite(pick.odds) || pick.odds === 0) return 0;
    return pick.units * (pick.odds > 0 ? pick.odds / 100 : 100 / Math.abs(pick.odds));
  }
  if (pick.outcome === "loss") return -pick.units;
  return 0;
}

/**
 * Summarise one slate date across all its runs. Carried references, zero-unit
 * leans and duplicate dedupe keys never contribute. Only decisive wins/losses
 * form W-L; pushes, voids and pending picks are reported separately.
 */
export function summarizeDailyLedger(predictions: readonly LedgerPerformancePick[]): DailyLedgerPerformance {
  const summary: DailyLedgerPerformance = {
    picks: 0, wins: 0, losses: 0, pushes: 0, voids: 0, pending: 0, unitPnl: 0,
  };
  const seen = new Set<string>();
  for (const pick of predictions) {
    if (pick.carried || !Number.isFinite(pick.units) || pick.units <= 0) continue;
    const key = pick.dedupeKey?.trim() || String(pick.id);
    if (seen.has(key)) continue;
    seen.add(key);
    summary.picks++;
    if (pick.outcome === "win") summary.wins++;
    else if (pick.outcome === "loss") summary.losses++;
    else if (pick.outcome === "push") summary.pushes++;
    else if (pick.outcome === "void") summary.voids++;
    else summary.pending++;
    summary.unitPnl += predictionProfitUnits(pick);
  }
  return summary;
}


/**
 * The daily Prediction Ledger shows each pick only where it was first released.
 * Repeat-only references remain visible in Log for run-history context.
 * This is a presentation filter only; it never mutates the source run records.
 */
export function predictionsForSection<T extends { carried?: boolean }>(
  predictions: readonly T[],
  section: LedgerSection,
): T[] {
  return predictions.filter((prediction) => section === "log" || !prediction.carried);
}

export type RunKind =
  | "released" // released at least one NEW pick (a play or a lean)
  | "nothing-new" // released nothing new, but earlier picks on the ledger still stand
  | "pass" // released nothing, and nothing stands
  | "failed"
  | "running";

/** Did this run release at least one new pick? Trust the server's flag; derive it from the picks if absent. */
const released = (r: RunLike): boolean => r.productive ?? r.predictions.some((p) => !p.carried);

/** What a run did — for labelling it. */
export function runKind(r: RunLike): RunKind {
  if (r.status === "running") return "running";
  if (r.status === "failed") return "failed";
  if (released(r)) return "released";
  return r.predictions.some((p) => p.carried) ? "nothing-new" : "pass";
}

/**
 * Belongs in the Log: it is over and released nothing new. A run still in progress stays in the Ledger
 * (it may yet release something), and a failed run that did leave picks behind stays there too, so
 * those picks remain visible and gradable.
 */
export function isLogRun(r: RunLike): boolean {
  return r.status !== "running" && !released(r);
}

/** Split runs into Ledger and Log, keeping each group's order. Every run lands in exactly one. */
export function splitRuns<T extends RunLike>(runs: readonly T[]): { ledger: T[]; log: T[] } {
  const ledger: T[] = [];
  const log: T[] = [];
  for (const r of runs) (isLogRun(r) ? log : ledger).push(r);
  return { ledger, log };
}

/** The Ledger tab's badge: finished runs that released something. */
export function ledgerCount(runs: readonly RunLike[]): number {
  return runs.filter((r) => r.status === "completed" && !isLogRun(r)).length;
}

/** Group the already-sorted run list by slate date without merging or mutating run records. */
export function groupRunsByDate<T extends { slateDate: string }>(runs: readonly T[]): { date: string; runs: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const run of runs) {
    const group = groups.get(run.slateDate) ?? [];
    group.push(run);
    groups.set(run.slateDate, group);
  }
  return [...groups.entries()].map(([date, groupedRuns]) => ({ date, runs: groupedRuns }));
}

/** Toggle one open slate-date panel; opening another always closes the previous one. */
export function toggleExpandedDate(current: string | null, date: string): string | null {
  return current === date ? null : date;
}

/** Scroll to the date header only when a different date becomes open. */
export function shouldAutoScrollToExpandedDate(previous: string | null, next: string | null): boolean {
  return next !== null && next !== previous;
}
