/**
 * The Ledger as a short piece of text (v5.5.1) — small enough to paste into a chat or a spreadsheet.
 *
 * The Ledger tab shows a record and a units P/L; this gives the same numbers with the one thing the screen
 * doesn't: how the record compares with what the PRICES TAKEN needed to break even (the same z-test the bucket gate
 * and the agents' standing use), overall and by sport, market, price source and engine — followed by one CSV row per
 * graded wager so any of it can be checked or re-cut.
 *
 * Counting rules are the Ledger tab's, exactly (`computeStats` in runs-view.tsx):
 *  - each unique wager once (by dedupe key; the earliest row is the canonical one);
 *  - a LEAN (no stake) is tallied on its own and never in the record or the P/L;
 *  - pending and void picks are counted but are not part of the record;
 *  - units P/L assumes every pick was bet at its suggested stake and price.
 * One difference, on purpose: the Ledger tab only looks at the latest 50 runs that released a pick; this covers every
 * graded pick in the database.
 *
 * Pure (no I/O) so it is unit-tested without a database. It never emits an owner/workspace id: a row is just
 * "official" (the site owner's) or "community".
 */

import { bucketOf } from "./candidate";
import { impliedProb } from "./edge";
import { standingOf } from "./playbook";

export type EngineScope = "all" | "v5" | "legacy";

/** the columns of a stored pick that the export needs */
export interface ExportPick {
  id: number;
  dedupeKey: string;
  ownerId: string;
  slateDate: string;
  sport: string;
  category: string;
  matchup: string;
  pick: string;
  odds: number;
  units: number;
  /** win | loss | push | void | pending */
  outcome: string;
  modelProb: number | null;
  /** book | model */
  priceSource: string;
  engineVersion: number;
  agents: string[];
}

export interface ExportOptions {
  engine: EngineScope;
  /** the site owner's workspace id ("" when none is configured) — only used to label rows official / community */
  adminId: string;
  now: Date;
  /** list at most this many rows (the newest); the summary always covers every graded pick */
  maxRows?: number;
  /** add each pick's backing agents as a last column */
  withAgents?: boolean;
}

export interface ExportResult {
  text: string;
  /** graded, staked picks in scope (the record) */
  graded: number;
  /** rows actually listed */
  listed: number;
  truncated: boolean;
}

export const DEFAULT_MAX_ROWS = 1500;

/** Units won on a pick, at its price and stake. Identical to `profit()` in runs-view.tsx (a test pins them together). */
export function profitOf(p: { outcome: string; units: number; odds: number }): number {
  if (p.outcome === "win") return p.units * (p.odds > 0 ? p.odds / 100 : 100 / -p.odds);
  if (p.outcome === "loss") return -p.units;
  return 0;
}

const isV5 = (p: ExportPick): boolean => (p.engineVersion ?? 4) >= 5;

function inScope(p: ExportPick, engine: EngineScope): boolean {
  return engine === "all" || (engine === "v5" ? isV5(p) : !isV5(p));
}

/** each unique wager once — the earliest row is the canonical one, as in the Ledger tab */
function unique(rows: readonly ExportPick[]): ExportPick[] {
  const seen = new Set<string>();
  const out: ExportPick[] = [];
  for (const p of [...rows].sort((a, b) => a.id - b.id)) {
    const key = p.dedupeKey || String(p.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

const sportGroup = (sport: string): string => bucketOf(sport, "").split(":")[0];

interface Tally {
  wins: number;
  losses: number;
  pushes: number;
  expWins: number;
  expVar: number;
  /** units won (+) or lost (−) */
  pnl: number;
  /** units risked on decided bets (pushes are refunded, so they are not "at risk") */
  risked: number;
}

function tally(rows: readonly ExportPick[]): Tally {
  const t: Tally = { wins: 0, losses: 0, pushes: 0, expWins: 0, expVar: 0, pnl: 0, risked: 0 };
  for (const r of rows) {
    if (r.outcome === "win") t.wins++;
    else if (r.outcome === "loss") t.losses++;
    else if (r.outcome === "push") t.pushes++;
    if (r.outcome === "win" || r.outcome === "loss") {
      // the benchmark is the bucket gate's (`zScore` in health.ts): the break-even probability of the price taken
      const p = impliedProb(r.odds);
      t.expWins += p;
      t.expVar += p * (1 - p);
      t.risked += r.units;
    }
    t.pnl += profitOf(r);
  }
  return t;
}

const STANDING_WORDS: Record<string, string> = {
  new: "too few to judge",
  on_track: "on track",
  slipping: "slipping",
  slacking: "clearly below what its prices needed",
};

const sign = (x: number, d = 1): string => `${x >= 0 ? "+" : ""}${x.toFixed(d)}`;

/** one line of the summary: record, win % against the break-even %, z, units P/L and ROI */
function line(label: string, rows: readonly ExportPick[]): string {
  const t = tally(rows);
  const decided = t.wins + t.losses;
  if (decided === 0) return `${label}: ${t.pushes} push${t.pushes === 1 ? "" : "es"} only, nothing decided yet`;
  const st = standingOf({ wins: t.wins, losses: t.losses, pushes: t.pushes, voids: 0, expWins: t.expWins, expVar: t.expVar });
  const win = (t.wins / decided) * 100;
  const need = (t.expWins / decided) * 100;
  const roi = t.risked > 0 ? ` (ROI ${sign((t.pnl / t.risked) * 100)}%)` : "";
  return (
    `${label}: ${t.wins}W-${t.losses}L${t.pushes ? `-${t.pushes}P` : ""} · won ${win.toFixed(1)}% vs ${need.toFixed(1)}% its prices needed` +
    ` · z ${st.z == null ? "n/a" : sign(st.z, 2)} (${STANDING_WORDS[st.status]}) · P/L ${sign(t.pnl)}u on ${t.risked.toFixed(1)}u${roi}`
  );
}

function groups(rows: readonly ExportPick[], keyOf: (p: ExportPick) => string): [string, ExportPick[]][] {
  const m = new Map<string, ExportPick[]>();
  for (const r of rows) {
    const k = keyOf(r);
    const list = m.get(k);
    if (list) list.push(r);
    else m.set(k, [r]);
  }
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

function csv(s: string): string {
  const flat = s.replace(/[\r\n]+/g, " ");
  return /[",]/.test(flat) ? `"${flat.replace(/"/g, '""')}"` : flat;
}

export function buildLedgerExport(all: readonly ExportPick[], o: ExportOptions): ExportResult {
  const maxRows = Math.max(1, o.maxRows ?? DEFAULT_MAX_ROWS);
  const picks = unique(all.filter((p) => inScope(p, o.engine)));
  const staked = picks.filter((p) => p.units > 0);
  const leans = picks.filter((p) => p.units === 0);
  const graded = staked.filter((p) => p.outcome === "win" || p.outcome === "loss" || p.outcome === "push");
  const pending = staked.filter((p) => p.outcome === "pending").length;
  const voided = staked.filter((p) => p.outcome === "void").length;
  const leanW = leans.filter((p) => p.outcome === "win").length;
  const leanL = leans.filter((p) => p.outcome === "loss").length;
  const official = (p: ExportPick): boolean => o.adminId !== "" && p.ownerId === o.adminId;

  const head: string[] = [
    `# NEONSLIP ledger export · ${o.now.toISOString()} · engine: ${o.engine === "v5" ? "new engine (v5)" : o.engine === "legacy" ? "legacy (v4)" : "all results"}`,
    "# Covers every graded pick in the database (the Ledger tab shows only the latest 50 runs that released a pick). One row per unique wager.",
    "# Units P/L assumes every pick was bet at its suggested stake and price; model-priced picks (most MMA) use our price floor, so that part is hypothetical. ROI = P/L ÷ units risked on decided bets.",
    "# \"its prices needed\" = the win rate that merely breaking even at the prices taken would give; z compares the wins with that (about −1.6 or lower with 40+ bets is clearly below).",
  ];

  if (!graded.length) {
    head.push(
      "# Nothing graded yet in this scope.",
      `# ${pending} pending · ${voided} void · leans ${leans.length}${leans.length ? ` (${leanW}W-${leanL}L, not in the record)` : ""}`,
    );
    return { text: [...head, header(o.withAgents)].join("\n") + "\n", graded: 0, listed: 0, truncated: false };
  }

  head.push(
    "#",
    line("# OVERALL", graded),
    `#   ${pending} pending · ${voided} void · leans ${leans.length}${leans.length ? ` (${leanW}W-${leanL}L, kept out of the record and the P/L)` : ""}`,
  );

  head.push("# by sport:");
  for (const [k, rows] of groups(graded, (p) => sportGroup(p.sport))) head.push(line(`#   ${k}`, rows));

  head.push("# by market (5+ graded):");
  const buckets = groups(graded, (p) => bucketOf(p.sport, p.category));
  const small = buckets.filter(([, rows]) => rows.length < 5).flatMap(([, rows]) => rows);
  for (const [k, rows] of buckets) if (rows.length >= 5) head.push(line(`#   ${k}`, rows));
  if (small.length) head.push(line("#   all other markets (under 5 graded each)", small));

  head.push("# by price:");
  for (const [k, rows] of groups(graded, (p) => (p.priceSource === "model" ? "model-priced" : "posted price"))) head.push(line(`#   ${k}`, rows));

  const sources = groups(graded, (p) => (official(p) ? "official" : "community"));
  if (sources.length > 1) {
    head.push("# by source:");
    for (const [k, rows] of sources) head.push(line(`#   ${k}`, rows));
  }
  const engines = groups(graded, (p) => (isV5(p) ? "new engine (v5)" : "legacy (v4)"));
  if (o.engine === "all" && engines.length > 1) {
    head.push("# by engine:");
    for (const [k, rows] of engines) head.push(line(`#   ${k}`, rows));
  }

  // chronological: oldest first, newest last; if the list is cut, keep the newest
  const ordered = [...graded].sort((a, b) => a.slateDate.localeCompare(b.slateDate) || a.id - b.id);
  const listed = ordered.slice(-maxRows);
  const truncated = listed.length < ordered.length;
  head.push("#", `# ${truncated ? `listing the latest ${listed.length} of ${ordered.length} graded picks (the summary above covers all ${ordered.length})` : `${listed.length} graded picks listed`}:`);

  const rows = listed.map((p) =>
    [
      p.slateDate,
      p.sport,
      p.category,
      csv(p.matchup),
      csv(p.pick),
      String(p.odds),
      String(p.units),
      p.outcome,
      p.modelProb == null ? "" : p.modelProb.toFixed(3),
      p.priceSource,
      official(p) ? "official" : "community",
      isV5(p) ? "5" : "4",
      profitOf(p).toFixed(2),
      ...(o.withAgents ? [csv((p.agents ?? []).join("|"))] : []),
    ].join(","),
  );
  return { text: [...head, header(o.withAgents), ...rows].join("\n") + "\n", graded: ordered.length, listed: listed.length, truncated };
}

function header(withAgents?: boolean): string {
  return `date,sport,market,matchup,pick,odds,units,result,p_model,price,source,engine,profit_u${withAgents ? ",agents" : ""}`;
}
