import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateShadowAudit, shadowProfitPerUnit, type NewShadowEvaluation, type ShadowEvaluationRecord } from "../src/lib/shadow-evaluation";

// Compile-time contract: Drizzle timestamp inserts must remain Date-only even
// though persisted / serialized ShadowEvaluationRecord values accept strings.
const validInsertTimestamp: NewShadowEvaluation["startTime"] = new Date("2026-12-10T23:00:00Z");
void validInsertTimestamp;
// @ts-expect-error A string timestamp is valid for serialized records, not DB inserts.
const invalidInsertTimestamp: NewShadowEvaluation["startTime"] = "2026-12-10T23:00:00Z";
void invalidInsertTimestamp;

const base = (overrides: Partial<ShadowEvaluationRecord> = {}): ShadowEvaluationRecord => ({
  runId: 1,
  slateDate: "2026-12-10",
  sport: "nba",
  eventId: "E1",
  matchup: "AAA @ BBB",
  startTime: new Date("2026-12-10T23:00:00Z"),
  experiment: "discipline",
  variant: "standard",
  agent: "",
  candidateKey: "nba|E1|moneyline|home",
  category: "moneyline",
  pick: "BBB",
  lineLabel: "ML",
  odds: -110,
  priceSource: "book",
  modelProb: 0.6,
  modelProbBefore: null,
  modelProbAfter: null,
  marketProb: 0.55,
  pPush: 0,
  shadowUnits: 1,
  grade: { side: "home", line: null },
  applied: 1,
  actualReleased: 0,
  preReviewSelected: 0,
  outcome: "win",
  finalScore: "AAA 90 — BBB 100",
  gradedAt: new Date("2026-12-11T01:00:00Z"),
  createdAt: new Date("2026-12-10T20:00:00Z"),
  ...overrides,
});

test("discipline summaries keep model-priced candidates out of yield and returns", () => {
  const result = aggregateShadowAudit([
    base(),
    base({ eventId: "E2", candidateKey: "E2", outcome: "loss", odds: 120, shadowUnits: 0.5 }),
    base({ eventId: "E3", candidateKey: "E3", priceSource: "model", outcome: "win", shadowUnits: 1 }),
  ]);
  assert.equal(result.standard.candidates, 3);
  assert.equal(result.standard.wins, 2);
  assert.equal(result.standard.losses, 1);
  assert.equal(result.standard.bookPriced, 2);
  assert.equal(result.standard.modelPriced, 1);
  assert.equal(result.standard.bookRiskUnits, 1.5);
  assert.ok(Math.abs(result.standard.bookNetUnits - (100 / 110 - 0.5)) < 1e-9);
  assert.equal(result.standard.brierN, 3);
  assert.ok(Math.abs(result.standard.marketBrier! - ((0.45 ** 2 + 0.55 ** 2 + 0.45 ** 2) / 3)) < 1e-12);
});

test("pushes, voids and pending candidates are not included in decisive hit rate or book yield", () => {
  const result = aggregateShadowAudit([
    base({ outcome: "win" }),
    base({ eventId: "E2", candidateKey: "E2", outcome: "push" }),
    base({ eventId: "E3", candidateKey: "E3", outcome: "void" }),
    base({ eventId: "E4", candidateKey: "E4", outcome: "pending" }),
  ]);
  assert.deepEqual([result.standard.wins, result.standard.losses, result.standard.pushes, result.standard.voids, result.standard.pending], [1, 0, 1, 1, 1]);
  assert.equal(result.standard.bookDecided, 1);
  assert.equal(result.standard.bookRiskUnits, 1);
});

test("the same slate candidate is counted once using its newest run", () => {
  const older = base({ runId: 1, createdAt: new Date("2026-12-10T19:00:00Z"), outcome: "loss" });
  const newer = base({ runId: 2, createdAt: new Date("2026-12-10T21:00:00Z"), outcome: "win" });
  const result = aggregateShadowAudit([older, newer]);
  assert.equal(result.standard.candidates, 1);
  assert.equal(result.standard.wins, 1);
  assert.equal(result.standard.losses, 0);
});

test("additional and actual-overlap candidates remain separate", () => {
  const result = aggregateShadowAudit([
    base({ actualReleased: 1 }),
    base({ eventId: "E2", candidateKey: "E2", actualReleased: 0 }),
  ]);
  assert.equal(result.standard.actualOverlap, 1);
  assert.equal(result.standard.additional, 1);
});

test("reviewer trims compare isolated Brier before / after and vetoes grade as missed or avoided candidates", () => {
  const result = aggregateShadowAudit([
    base({ experiment: "reviewer", variant: "trim", agent: "EXPERT_NBA", candidateKey: "trim-1", outcome: "win", modelProbBefore: 0.8, modelProbAfter: 0.7 }),
    base({ experiment: "reviewer", variant: "trim", agent: "EXPERT_NBA", candidateKey: "trim-2", outcome: "loss", modelProbBefore: 0.7, modelProbAfter: 0.6 }),
    base({ experiment: "reviewer", variant: "veto", agent: "STRATEGA", candidateKey: "veto-1", outcome: "win", applied: 1, preReviewSelected: 1 }),
    base({ experiment: "reviewer", variant: "veto", agent: "STRATEGA", candidateKey: "veto-2", outcome: "loss", applied: 1, preReviewSelected: 1 }),
    base({ experiment: "reviewer", variant: "veto", agent: "CONTRARIAN", candidateKey: "veto-3", outcome: "win", applied: 0, preReviewSelected: 1 }),
  ]);
  const expert = result.reviewers.find((r) => r.agent === "EXPERT_NBA")!;
  assert.equal(expert.appliedTrims, 2);
  assert.equal(expert.trimBrierN, 2);
  assert.ok(expert.trimBrierAfter! < expert.trimBrierBefore!);
  const stratega = result.reviewers.find((r) => r.agent === "STRATEGA")!;
  assert.equal(stratega.appliedVetoes, 2);
  assert.equal(stratega.vetoInitiallySelected, 2);
  assert.equal(stratega.vetoWouldWin, 1);
  assert.equal(stratega.vetoWouldLose, 1);
  const contrarian = result.reviewers.find((r) => r.agent === "CONTRARIAN")!;
  assert.equal(contrarian.appliedVetoes, 0);
  assert.equal(contrarian.vetoInitiallySelected, 0);
});

test("American odds are converted to profit per unit only, independently of model-priced rows", () => {
  assert.equal(shadowProfitPerUnit(-110), 100 / 110);
  assert.equal(shadowProfitPerUnit(150), 1.5);
});


test("only vetoes that removed an initially selected candidate enter the reviewer outcome record", () => {
  const result = aggregateShadowAudit([
    base({ experiment: "reviewer", variant: "veto", agent: "EXPERT_NBA", candidateKey: "not-in-card", outcome: "win", applied: 1, preReviewSelected: 0 }),
    base({ experiment: "reviewer", variant: "veto", agent: "EXPERT_NBA", candidateKey: "in-card", outcome: "loss", applied: 1, preReviewSelected: 1 }),
  ]);
  const expert = result.reviewers.find((r) => r.agent === "EXPERT_NBA")!;
  assert.equal(expert.appliedVetoes, 2);
  assert.equal(expert.vetoInitiallySelected, 1);
  assert.equal(expert.vetoWouldLose, 1);
  assert.equal(expert.vetoWouldWin, 0);
});


test("unapplied trim attempts remain activity only and do not enter trim calibration", () => {
  const result = aggregateShadowAudit([
    base({ experiment: "reviewer", variant: "trim", agent: "EXPERT_NBA", candidateKey: "applied", outcome: "win", modelProbBefore: 0.8, modelProbAfter: 0.7, applied: 1 }),
    base({ experiment: "reviewer", variant: "trim", agent: "EXPERT_NBA", candidateKey: "not-applied", outcome: "loss", modelProbBefore: 0.7, modelProbAfter: 0.2, applied: 0 }),
  ]);
  const expert = result.reviewers.find((r) => r.agent === "EXPERT_NBA")!;
  assert.equal(expert.trims, 2);
  assert.equal(expert.appliedTrims, 1);
  assert.equal(expert.trimGraded, 1);
  assert.equal(expert.trimBrierN, 1);
});


test("invalid probability rows remain in graded W-L but are excluded from Brier denominator", () => {
  const result = aggregateShadowAudit([
    base({ eventId: "valid", candidateKey: "valid", outcome: "win", modelProb: 0.6 }),
    base({ eventId: "invalid", candidateKey: "invalid", outcome: "loss", modelProb: Number.NaN }),
  ]);
  assert.equal(result.standard.graded, 2);
  assert.equal(result.standard.wins, 1);
  assert.equal(result.standard.losses, 1);
  assert.equal(result.standard.brierN, 1);
  assert.ok(Math.abs(result.standard.modelBrier! - 0.16) < 1e-12);
});


test("Strict, Standard and Loose are aggregated as separate counterfactual variants", () => {
  const result = aggregateShadowAudit([
    base({ variant: "strict", outcome: "win", candidateKey: "strict-pick" }),
    base({ variant: "standard", outcome: "loss", candidateKey: "standard-pick" }),
    base({ variant: "loose", outcome: "win", candidateKey: "loose-pick" }),
  ]);
  assert.deepEqual(
    [result.strict.candidates, result.strict.wins, result.strict.losses],
    [1, 1, 0],
  );
  assert.deepEqual(
    [result.standard.candidates, result.standard.wins, result.standard.losses],
    [1, 0, 1],
  );
  assert.deepEqual(
    [result.loose.candidates, result.loose.wins, result.loose.losses],
    [1, 1, 0],
  );
});
