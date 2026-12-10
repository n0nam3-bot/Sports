import { test } from "node:test";
import assert from "node:assert/strict";
import { summarizeMoneylineBets, type MoneylineBetRow } from "../src/lib/scoreboard-bets";

const row = (id: number, overrides: Partial<MoneylineBetRow> = {}): MoneylineBetRow => ({
  id,
  dedupeKey: `wager-${id}`,
  category: "moneyline",
  units: 1,
  outcome: "pending",
  modelProb: 0.62,
  ...overrides,
});

test("counts only positive-unit moneyline Ledger bets, not leans or other markets", () => {
  const result = summarizeMoneylineBets([
    row(1, { outcome: "win" }),
    row(2, { outcome: "loss" }),
    row(3, { units: 0, outcome: "win" }),
    row(4, { category: "spread", outcome: "win" }),
    row(5, { category: "fight_ml", outcome: "win" }),
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.wins, 2);
  assert.equal(result.losses, 1);
  assert.equal(result.hitRate, 2 / 3);
});

test("deduplicates carried rows using the Ledger wager identity", () => {
  const result = summarizeMoneylineBets([
    row(2, { dedupeKey: "same-wager", outcome: "loss" }),
    row(1, { dedupeKey: "same-wager", outcome: "win" }),
  ]);
  assert.equal(result.total, 1);
  assert.equal(result.wins, 1);
  assert.equal(result.losses, 0);
});

test("keeps pending, push and void counts separate from the settled win-rate denominator", () => {
  const result = summarizeMoneylineBets([
    row(1, { outcome: "win" }),
    row(2, { outcome: "loss" }),
    row(3, { outcome: "push" }),
    row(4, { outcome: "void" }),
    row(5, { outcome: "pending" }),
  ]);
  assert.equal(result.wins, 1);
  assert.equal(result.losses, 1);
  assert.equal(result.pushes, 1);
  assert.equal(result.voids, 1);
  assert.equal(result.pending, 1);
  assert.equal(result.decided, 2);
  assert.equal(result.hitRate, 0.5);
});

test("calibrates settled released BETs in the same probability bands as forecasts", () => {
  const result = summarizeMoneylineBets([
    row(1, { modelProb: 0.52, outcome: "win" }),
    row(2, { modelProb: 0.54, outcome: "loss" }),
    row(3, { modelProb: 0.58, outcome: "win" }),
    row(4, { modelProb: 0.72, outcome: "loss" }),
    row(5, { modelProb: null, outcome: "win" }),
    row(6, { modelProb: 0.99, outcome: "pending" }),
  ]);
  const first = result.calibration[0];
  const fourth = result.calibration[4];
  assert.deepEqual({ n: first.n, wins: first.wins, actual: first.actual }, { n: 2, wins: 1, actual: 0.5 });
  assert.deepEqual({ n: fourth.n, wins: fourth.wins, actual: fourth.actual }, { n: 1, wins: 0, actual: 0 });
});
