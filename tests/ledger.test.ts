import { test } from "node:test";
import assert from "node:assert/strict";
import { groupRunsByDate, isLogRun, ledgerCount, predictionsForSection, predictionProfitUnits, runKind, splitRuns, summarizeDailyLedger, shouldAutoScrollToExpandedDate, toggleExpandedDate, type RunLike } from "../src/components/ledger";

const fresh = { carried: false };
const standing = { carried: true };
let n = 0;
const run = (over: Partial<RunLike> = {}): RunLike & { id: number } => ({ id: ++n, status: "completed", predictions: [], ...over });

test("runKind tells a release, a repeat-only run, a pass, a failure and a run in progress apart", () => {
  assert.equal(runKind(run({ productive: true, predictions: [fresh] })), "released");
  // new picks alongside standing ones is still a release
  assert.equal(runKind(run({ productive: true, predictions: [fresh, standing] })), "released");
  // nothing new, but earlier picks still stand: the "NOTHING NEW — N EARLIER PICKS STAND" run
  assert.equal(runKind(run({ productive: false, predictions: [standing, standing] })), "nothing-new");
  // nothing new and nothing standing: a pass
  assert.equal(runKind(run({ productive: false, predictions: [] })), "pass");
  assert.equal(runKind(run({ status: "failed" })), "failed");
  assert.equal(runKind(run({ status: "running" })), "running");
});

test("without the server's flag (the single-run endpoint has none) the picks themselves decide", () => {
  assert.equal(runKind(run({ predictions: [fresh] })), "released");
  assert.equal(runKind(run({ predictions: [standing] })), "nothing-new");
  assert.equal(runKind(run({ predictions: [] })), "pass");
  assert.equal(isLogRun(run({ predictions: [standing] })), true);
  assert.equal(isLogRun(run({ predictions: [fresh, standing] })), false);
});

test("when the flag is present it wins", () => {
  // contradictory on purpose: the server's definition ("has rows of its own") is the contract
  assert.equal(isLogRun(run({ productive: true, predictions: [] })), false);
  assert.equal(isLogRun(run({ productive: false, predictions: [fresh] })), true);
});

test("only runs that are over and released nothing new belong in the Log", () => {
  assert.equal(isLogRun(run({ productive: false })), true, "a pass");
  assert.equal(isLogRun(run({ productive: false, predictions: [standing] })), true, "nothing new");
  assert.equal(isLogRun(run({ productive: false, status: "failed" })), true, "a failure that left nothing");
  assert.equal(isLogRun(run({ productive: true })), false, "a release");
  assert.equal(isLogRun(run({ productive: false, status: "running" })), false, "still in progress — it may yet release something");
  assert.equal(isLogRun(run({ productive: true, status: "failed" })), false, "a failure that left picks behind keeps them visible and gradable");
});

test("splitRuns puts every run in exactly one group and keeps the order", () => {
  const runs = [
    run({ productive: true, predictions: [fresh] }),
    run({ productive: false }),
    run({ productive: false, status: "running" }),
    run({ productive: false, predictions: [standing] }),
    run({ productive: true, predictions: [fresh, standing] }),
    run({ productive: false, status: "failed" }),
  ];
  const { ledger, log } = splitRuns(runs);
  assert.equal(ledger.length + log.length, runs.length);
  assert.deepEqual(ledger.map((r) => r.id), [runs[0].id, runs[2].id, runs[4].id]);
  assert.deepEqual(log.map((r) => r.id), [runs[1].id, runs[3].id, runs[5].id]);
  assert.deepEqual(splitRuns([]), { ledger: [], log: [] });
});

test("the Ledger badge counts finished runs that released something — not passes, repeats, failures or runs in progress", () => {
  assert.equal(
    ledgerCount([
      run({ productive: true, predictions: [fresh] }), // counts
      run({ productive: true, predictions: [fresh] }), // counts
      run({ productive: false }), // pass
      run({ productive: false, predictions: [standing] }), // nothing new
      run({ productive: false, status: "failed" }),
      run({ productive: false, status: "running" }),
      run({ productive: true, status: "failed", predictions: [fresh] }), // not "completed"
    ]),
    2,
  );
  assert.equal(ledgerCount([]), 0);
});


test("the date accordion allows only one open date and closes the current date when tapped again", () => {
  assert.equal(toggleExpandedDate(null, "2026-12-09"), "2026-12-09");
  assert.equal(toggleExpandedDate("2026-12-09", "2026-12-08"), "2026-12-08", "opening another date replaces the open date");
  assert.equal(toggleExpandedDate("2026-12-09", "2026-12-09"), null, "tapping the open date collapses it");
});

test("opening a different slate date requests an automatic scroll, but collapsing or keeping the same date does not", () => {
  assert.equal(shouldAutoScrollToExpandedDate(null, "2026-12-12"), true, "opening a date after a filter reset should scroll to its header");
  assert.equal(shouldAutoScrollToExpandedDate("2026-12-12", "2026-12-11"), true, "switching dates should return the viewport to the newly opened date");
  assert.equal(shouldAutoScrollToExpandedDate("2026-12-12", "2026-12-12"), false, "the initial open date or same date should not jump");
  assert.equal(shouldAutoScrollToExpandedDate("2026-12-12", null), false, "collapsing a date should not scroll");
  assert.equal(shouldAutoScrollToExpandedDate(null, null), false);
});

test("date grouping puts separately-run sports together without merging or reordering their runs", () => {
  const runs = [
    { ...run({ productive: true, predictions: [fresh] }), slateDate: "2026-12-09", sports: ["nba"] },
    { ...run({ productive: true, predictions: [fresh] }), slateDate: "2026-12-09", sports: ["nhl"] },
    { ...run({ productive: true, predictions: [fresh] }), slateDate: "2026-12-08", sports: ["nfl"] },
  ];
  const grouped = groupRunsByDate(runs);
  assert.deepEqual(grouped.map((g) => g.date), ["2026-12-09", "2026-12-08"]);
  assert.deepEqual(grouped.map((g) => g.runs.map((r) => r.sports[0])), [["nba", "nhl"], ["nfl"]]);
  assert.equal(grouped.flatMap((g) => g.runs).length, runs.length, "grouping keeps each original run exactly once");
  assert.deepEqual(groupRunsByDate([]), []);
});


test("Prediction Ledger hides carried references while Log retains them", () => {
  const predictions = [
    { id: 1, carried: false, pick: "fresh moneyline" },
    { id: 2, carried: true, pick: "earlier spread reference" },
    { id: 3, pick: "legacy fresh pick" },
  ];
  const original = predictions.map((prediction) => ({ ...prediction }));

  assert.deepEqual(predictionsForSection(predictions, "ledger"), [predictions[0], predictions[2]]);
  assert.deepEqual(predictionsForSection(predictions, "log"), predictions);
  assert.deepEqual(predictions, original, "the display filter must not mutate original run records");
});


test("daily Ledger W-L and units combine fresh picks across runs without double-counting carried rows", () => {
  const daily = summarizeDailyLedger([
    { id: 1, dedupeKey: "game-a|ml", units: 1, odds: -110, outcome: "win" },
    { id: 2, dedupeKey: "game-b|spread", units: 0.5, odds: 120, outcome: "loss" },
    { id: 3, dedupeKey: "game-a|ml", units: 1, odds: -110, outcome: "win" }, // duplicate across runs
    { id: 4, dedupeKey: "game-c|ml", units: 4, odds: -120, outcome: "loss", carried: true },
    { id: 5, dedupeKey: "game-d|ml", units: 0, odds: -110, outcome: "win" }, // lean, no stake
    { id: 6, dedupeKey: "game-e|ml", units: 1, odds: -105, outcome: "pending" },
    { id: 7, dedupeKey: "game-f|total", units: 1, odds: -110, outcome: "push" },
    { id: 8, dedupeKey: "game-g|ml", units: 1, odds: 115, outcome: "void" },
  ]);

  assert.deepEqual(
    { picks: daily.picks, wins: daily.wins, losses: daily.losses, pushes: daily.pushes, voids: daily.voids, pending: daily.pending },
    { picks: 5, wins: 1, losses: 1, pushes: 1, voids: 1, pending: 1 },
  );
  assert.ok(Math.abs(daily.unitPnl - (100 / 110 - 0.5)) < 1e-9);
});

test("daily Ledger unit P/L counts losses as negative units and American-odds wins correctly", () => {
  assert.equal(predictionProfitUnits({ units: 1.25, odds: -125, outcome: "win" }), 1);
  assert.ok(Math.abs(predictionProfitUnits({ units: 0.75, odds: 140, outcome: "win" }) - 1.05) < 1e-12);
  assert.equal(predictionProfitUnits({ units: 1.5, odds: -110, outcome: "loss" }), -1.5);
  assert.equal(predictionProfitUnits({ units: 1, odds: -110, outcome: "push" }), 0);
});

test("daily Ledger summary is empty when a date has only carried references or zero-unit leans", () => {
  const daily = summarizeDailyLedger([
    { id: 1, units: 1, odds: -110, outcome: "win", carried: true },
    { id: 2, units: 0, odds: 100, outcome: "loss" },
  ]);
  assert.deepEqual(daily, { picks: 0, wins: 0, losses: 0, pushes: 0, voids: 0, pending: 0, unitPnl: 0 });
});
