import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildLedgerExport, profitOf, type ExportPick, type ExportOptions } from "../src/lib/ledger-export";
import { zScore } from "../src/lib/health";

let n = 0;
function pick(over: Partial<ExportPick> = {}): ExportPick {
  n++;
  return {
    id: n, dedupeKey: `k${n}`, ownerId: "wowner000001", slateDate: "2026-12-01", sport: "nba", category: "spread",
    matchup: "BOS @ NYK", pick: "Boston Celtics -4.5", odds: -110, units: 1, outcome: "win", modelProb: 0.57,
    priceSource: "book", engineVersion: 5, agents: ["QUANT", "COMMISSIONER"], ...over,
  };
}
const opts = (o: Partial<ExportOptions> = {}): ExportOptions => ({ engine: "v5", adminId: "", now: new Date("2026-12-04T12:00:00Z"), ...o });
const lines = (t: string): string[] => t.split("\n");
const overall = (t: string): string => lines(t).find((l) => l.startsWith("# OVERALL"))!;
const dataRows = (t: string): string[] => lines(t).filter((l) => l && !l.startsWith("#")).slice(1);

/** `k` picks that won and `m` that lost, at the same price */
function record(w: number, l: number, over: Partial<ExportPick> = {}): ExportPick[] {
  return [...Array.from({ length: w }, () => pick({ outcome: "win", ...over })), ...Array.from({ length: l }, () => pick({ outcome: "loss", ...over }))];
}

test("units P/L uses the Ledger tab's formula — pinned to its source, so the two can't drift apart", () => {
  const ui = readFileSync(new URL("../src/components/runs-view.tsx", import.meta.url), "utf8");
  assert.ok(ui.includes('if (p.outcome === "win") return p.units * (p.odds > 0 ? p.odds / 100 : 100 / -p.odds);'), "the screen's winning formula");
  assert.ok(ui.includes('if (p.outcome === "loss") return -p.units;'), "the screen's losing formula");
  assert.ok(Math.abs(profitOf({ outcome: "win", units: 2, odds: -110 }) - 1.8181818) < 1e-6);
  assert.equal(profitOf({ outcome: "win", units: 1, odds: 150 }), 1.5);
  assert.equal(profitOf({ outcome: "loss", units: 1.25, odds: -110 }), -1.25);
  for (const o of ["push", "void", "pending"]) assert.equal(profitOf({ outcome: o, units: 3, odds: -110 }), 0, o);
});

test("the record follows the Ledger tab's rules: leans stay out, pending and voids are counted but not in the record, pushes are not wins or losses", () => {
  const rows = [
    ...record(6, 4),
    pick({ outcome: "push" }),
    pick({ outcome: "pending" }), pick({ outcome: "pending" }),
    pick({ outcome: "void" }),
    pick({ units: 0, outcome: "win" }), pick({ units: 0, outcome: "loss" }), pick({ units: 0, outcome: "loss" }),
  ];
  const out = buildLedgerExport(rows, opts());
  assert.equal(out.graded, 11, "6W 4L 1P are graded");
  assert.match(overall(out.text), /6W-4L-1P · won 60\.0% vs 52\.4% its prices needed/);
  assert.match(out.text, /# {3}2 pending · 1 void · leans 3 \(1W-2L, kept out of the record and the P\/L\)/);
  assert.equal(dataRows(out.text).length, 11, "one row per graded pick: leans, pending and voids are not listed");
});

test("P/L and ROI: pushes are refunded, so only decided bets are 'at risk'", () => {
  const rows = [pick({ outcome: "win", units: 2, odds: -110 }), pick({ outcome: "loss", units: 1 }), pick({ outcome: "push", units: 5 })];
  const text = buildLedgerExport(rows, opts()).text;
  assert.match(overall(text), /P\/L \+0\.8u on 3\.0u \(ROI \+27\.3%\)/); // 1.818 − 1 = 0.818 on 3 units risked
});

test("the benchmark is the bucket gate's: the z in the summary equals zScore() on the same graded picks, to two decimals", () => {
  const rows = [
    ...record(14, 16, { odds: -110 }), ...record(8, 12, { odds: 135 }),
    pick({ outcome: "push", odds: -110 }),
  ];
  const z = zScore(rows);
  const m = overall(buildLedgerExport(rows, opts()).text).match(/z ([+-]\d+\.\d+)/)!;
  assert.equal(Number(m[1]), Math.round(z.z * 100) / 100);
  assert.match(overall(buildLedgerExport(rows, opts()).text), new RegExp(`vs ${(z.expected / z.n * 100).toFixed(1)}% its prices needed`));
});

test("the verdict words are the playbooks': too few to judge under 20 graded, 'clearly below' at 40+ and z ≤ −1.645", () => {
  assert.match(overall(buildLedgerExport(record(3, 12), opts()).text), /\(too few to judge\)/);
  assert.match(overall(buildLedgerExport(record(22, 18), opts()).text), /\(on track\)/);
  assert.match(overall(buildLedgerExport(record(16, 24), opts()).text), /\(slipping\)/, "16-24 at -110 is z -1.57: a warning, not yet 'clearly below'");
  assert.match(overall(buildLedgerExport(record(15, 25), opts()).text), /\(clearly below what its prices needed\)/);
});

test("scope: v5 is the default, legacy and all are one flag away; a legacy row never counts toward v5", () => {
  const rows = [...record(5, 5), ...record(3, 0, { engineVersion: 4 })];
  assert.equal(buildLedgerExport(rows, opts({ engine: "v5" })).graded, 10);
  assert.equal(buildLedgerExport(rows, opts({ engine: "legacy" })).graded, 3);
  const all = buildLedgerExport(rows, opts({ engine: "all" }));
  assert.equal(all.graded, 13);
  assert.match(all.text, /# by engine:/, "when both are in scope, the split is shown");
  assert.match(all.text, /new engine \(v5\): 5W-5L/);
  assert.match(all.text, /legacy \(v4\): 3W-0L/);
  assert.doesNotMatch(buildLedgerExport(rows, opts({ engine: "v5" })).text, /# by engine:/);
  assert.match(buildLedgerExport(rows, opts({ engine: "legacy" })).text.split("\n")[0], /engine: legacy \(v4\)/);
});

test("each unique wager counts once, whoever's run it came from (the earliest row is the canonical one)", () => {
  const a = pick({ dedupeKey: "same", outcome: "win", ownerId: "wvisitor00001" });
  const b = pick({ dedupeKey: "same", outcome: "loss", ownerId: "wowner000001" });
  const out = buildLedgerExport([b, a], opts());
  assert.equal(out.graded, 1);
  assert.match(overall(out.text), /1W-0L/, "a, the earlier row, is canonical");
});

test("by sport merges the MMA promotions; markets under 5 graded are lumped together; model-priced is separate from posted prices", () => {
  const rows = [
    ...record(3, 2, { sport: "ufc", category: "fight_ml", priceSource: "model", odds: -140 }),
    ...record(2, 1, { sport: "dwcs", category: "fight_distance", priceSource: "model", odds: -150 }),
    ...record(4, 3, { sport: "nba", category: "spread" }),
    ...record(1, 1, { sport: "nba", category: "total" }),
  ];
  const t = buildLedgerExport(rows, opts()).text;
  assert.match(t, /#   mma: 5W-3L/, "ufc + dwcs are one sport");
  assert.match(t, /#   nba: 5W-4L/);
  assert.match(t, /#   mma:fight_ml: 3W-2L/, "5+ graded gets its own line");
  assert.match(t, /#   nba:spread: 4W-3L/);
  assert.doesNotMatch(t, /#   nba:total:/);
  assert.match(t, /all other markets \(under 5 graded each\): /, "the small ones are pooled, not hidden");
  assert.match(t, /#   model-priced: 5W-3L/);
  assert.match(t, /#   posted price: 5W-4L/);
});

test("rows are CSV: quotes and commas in names are escaped, the order is oldest → newest, the agents column is opt-in", () => {
  const rows = [
    pick({ slateDate: "2026-12-02", pick: 'Over 221.5, "OT" included', matchup: "A, B @ C", agents: ["QUANT", "MEDIC"] }),
    pick({ slateDate: "2026-11-30", pick: "Plain", matchup: "D @ E", modelProb: null, priceSource: "model", odds: 120, units: 0.75 }),
  ];
  const t = buildLedgerExport(rows, opts()).text;
  const head = lines(t).find((l) => l.startsWith("date,"))!;
  assert.equal(head, "date,sport,market,matchup,pick,odds,units,result,p_model,price,source,engine,profit_u");
  const body = dataRows(t);
  assert.match(body[0], /^2026-11-30,nba,spread,D @ E,Plain,120,0\.75,win,,model,community,5,0\.90$/, "oldest first; a missing probability is blank; 0.75u at +120 wins 0.9u");
  assert.match(body[1], /^2026-12-02,nba,spread,"A, B @ C","Over 221\.5, ""OT"" included",-110,1,win,0\.570,book,community,5,0\.91$/);
  const withAgents = buildLedgerExport(rows, opts({ withAgents: true })).text;
  assert.ok(lines(withAgents).find((l) => l.startsWith("date,"))!.endsWith(",agents"));
  assert.ok(dataRows(withAgents)[1].endsWith(",QUANT|MEDIC"));
});

test("a long list keeps the NEWEST rows, says so, and the summary still covers every graded pick", () => {
  const rows = Array.from({ length: 10 }, (_, i) => pick({ slateDate: `2026-11-${String(10 + i).padStart(2, "0")}`, outcome: i % 2 ? "loss" : "win" }));
  const out = buildLedgerExport(rows, opts({ maxRows: 4 }));
  assert.equal(out.truncated, true);
  assert.equal(out.listed, 4);
  assert.equal(out.graded, 10);
  assert.match(out.text, /listing the latest 4 of 10 graded picks \(the summary above covers all 10\)/);
  assert.match(overall(out.text), /5W-5L/);
  assert.deepEqual(dataRows(out.text).map((r) => r.slice(0, 10)), ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19"]);
  assert.equal(buildLedgerExport(rows, opts()).truncated, false);
});

test("official vs community is a label, never an id — and a workspace id never appears anywhere in the text", () => {
  const rows = [...record(2, 1, { ownerId: "wADMINxxxxx1" }), ...record(1, 2, { ownerId: "wvisitorxxx2" })];
  const out = buildLedgerExport(rows, opts({ adminId: "wADMINxxxxx1", withAgents: true }));
  assert.match(out.text, /# by source:/);
  assert.match(out.text, /#   official: 2W-1L/);
  assert.match(out.text, /#   community: 1W-2L/);
  assert.doesNotMatch(out.text, /wADMINxxxxx1|wvisitorxxx2/);
  assert.equal(dataRows(out.text).filter((r) => r.includes(",official,")).length, 3);
  // with no admin configured, everyone is community and there is no split to show
  const none = buildLedgerExport(rows, opts({ adminId: "" }));
  assert.doesNotMatch(none.text, /# by source:/);
  assert.equal(dataRows(none.text).filter((r) => r.includes(",official,")).length, 0);
});

test("an empty ledger says so plainly instead of printing zeros", () => {
  const out = buildLedgerExport([pick({ outcome: "pending" }), pick({ units: 0, outcome: "win" })], opts());
  assert.equal(out.graded, 0);
  assert.match(out.text, /# Nothing graded yet in this scope\./);
  assert.match(out.text, /# 1 pending · 0 void · leans 1 \(1W-0L, not in the record\)/);
  assert.equal(dataRows(out.text).length, 0);
  assert.ok(out.text.includes("date,sport,market,matchup,pick,odds,units,result,p_model,price,source,engine,profit_u"));
  assert.equal(buildLedgerExport([], opts()).graded, 0);
});

test("a decided record of pushes only does not divide by zero", () => {
  const out = buildLedgerExport([pick({ outcome: "push" }), pick({ outcome: "push" })], opts());
  assert.match(overall(out.text), /2 pushes only, nothing decided yet/);
});

test("the text a person pastes is small: 500 graded picks stay under 60 KB", () => {
  const rows = Array.from({ length: 500 }, (_, i) =>
    pick({ slateDate: "2026-12-01", pick: `Team ${i} -3.5`, matchup: `AAA ${i} @ BBB ${i}`, outcome: i % 2 ? "win" : "loss" }),
  );
  const out = buildLedgerExport(rows, opts());
  assert.ok(out.text.length < 60_000, `${out.text.length} bytes`);
});
