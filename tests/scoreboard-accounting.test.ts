import assert from "node:assert/strict";
import test from "node:test";
import {
  canonicalSport,
  dedupeForecastRows,
  summarizePublicMoneylineBets,
  type ForecastIdentity,
  type PublicMoneylineBetRow,
} from "../src/lib/scoreboard-accounting.ts";

test("canonicalizes supported league aliases without merging different competitions", () => {
  assert.equal(canonicalSport("basketball_nba"), "NBA");
  assert.equal(canonicalSport("NBA Basketball"), "NBA");
  assert.equal(canonicalSport("NCAAB Basketball"), "NCAAB");
  assert.equal(canonicalSport("NCAA Football"), "NCAAF");
  assert.equal(canonicalSport("men's college basketball"), "NCAAB");
  assert.equal(canonicalSport("Dana White's Contender Series"), "DWCS");
  assert.notEqual(canonicalSport("UFC"), canonicalSport("DWCS"));
  assert.notEqual(canonicalSport("PFL"), canonicalSport("UFC"));
  assert.equal(canonicalSport("  lacrosse  "), "LACROSSE");
});

test("deduplicates forecast event aliases and preserves a graded row over a later pending copy", () => {
  const rows: ForecastIdentity[] = [
    { id: 10, sport: "NBA", eventId: "evt-1", slateDate: "2026-12-01", matchup: "A @ B", outcome: "win" },
    { id: 12, sport: "basketball_nba", eventId: "evt-1", slateDate: "2026-12-01", matchup: "A @ B", outcome: "pending" },
    { id: 9, sport: "NCAAB", eventId: "evt-1", slateDate: "2026-12-01", matchup: "A @ B", outcome: "loss" },
    { id: 13, sport: "NBA", eventId: "evt-2", slateDate: "2026-12-02", matchup: "C @ D", outcome: "pending" },
  ];
  const result = dedupeForecastRows(rows);
  assert.equal(result.length, 3);
  assert.equal(result.find((row) => row.eventId === "evt-1" && row.sport === "NBA")?.outcome, "win");
  assert.equal(result.find((row) => row.eventId === "evt-2")?.sport, "NBA");
  assert.equal(result.filter((row) => row.sport === "NBA").length, 2);
});

const bet = (overrides: Partial<PublicMoneylineBetRow> & Pick<PublicMoneylineBetRow, "id">): PublicMoneylineBetRow => ({
  id: overrides.id,
  dedupeKey: overrides.dedupeKey ?? `key-${overrides.id}`,
  sport: overrides.sport ?? "NBA",
  category: overrides.category ?? "moneyline",
  units: overrides.units ?? 1,
  modelProb: overrides.modelProb === undefined ? 0.6 : overrides.modelProb,
  outcome: overrides.outcome ?? "pending",
});

test("counts only unique, positive-unit shared-Ledger moneyline and fight-winner bets", () => {
  const rows = [
    bet({ id: 1, dedupeKey: "2026-12-01|NBA|evt-1|moneyline|away|-115", outcome: "win", sport: "NBA", modelProb: 0.62 }),
    // Later duplicate is still pending; it must not erase the settled result.
    bet({ id: 2, dedupeKey: "2026-12-01|basketball_nba|evt-1|moneyline|away|-115", outcome: "pending", sport: "basketball_nba" }),
    bet({ id: 3, outcome: "loss", sport: "NBA", modelProb: 0.55 }),
    bet({ id: 4, outcome: "push", sport: "NCAAF" }),
    bet({ id: 5, outcome: "void", sport: "UFC", category: "fight_ml" }),
    bet({ id: 6, outcome: "pending", sport: "DWCS", category: "fight_ml" }),
    bet({ id: 7, outcome: "win", units: 0, sport: "NBA" }),
    bet({ id: 8, outcome: "win", category: "spread", sport: "NBA" }),
  ];
  const result = summarizePublicMoneylineBets(rows);
  assert.deepEqual(
    { wins: result.overall.wins, losses: result.overall.losses, decided: result.overall.decided, pending: result.overall.pending, pushes: result.overall.pushes, voids: result.overall.voids },
    { wins: 1, losses: 1, decided: 2, pending: 1, pushes: 1, voids: 1 },
  );
  assert.equal(result.overall.hitRate, 0.5);
  assert.equal(result.bySport.find((row) => row.sport === "NBA")?.wins, 1);
  assert.equal(result.bySport.find((row) => row.sport === "NBA")?.losses, 1);
  assert.equal(result.bySport.find((row) => row.sport === "NCAAF")?.pushes, 1);
  assert.equal(result.bySport.find((row) => row.sport === "UFC")?.voids, 1);
  assert.equal(result.bySport.find((row) => row.sport === "DWCS")?.pending, 1);
});

test("canonicalizes legacy FIGHT and current FULL wager keys before deduplication", () => {
  const result = summarizePublicMoneylineBets([
    bet({
      id: 20,
      sport: "UFC",
      category: "fight_ml",
      dedupeKey: "2026-12-01|UFC|bout-1|fight_ml|away|||||FIGHT",
      outcome: "win",
    }),
    bet({
      id: 21,
      sport: "UFC",
      category: "fight_ml",
      dedupeKey: "2026-12-01|UFC|bout-1|fight_ml|away|||||FULL",
      outcome: "win",
    }),
  ]);
  assert.equal(result.overall.decided, 1);
  assert.equal(result.overall.wins, 1);
  assert.equal(result.bySport.find((row) => row.sport === "UFC")?.decided, 1);
});

test("BET calibration uses only settled rows with valid model probabilities", () => {
  const result = summarizePublicMoneylineBets([
    bet({ id: 1, outcome: "win", modelProb: 0.6 }),
    bet({ id: 2, outcome: "loss", modelProb: 0.6 }),
    bet({ id: 3, outcome: "win", modelProb: null }),
    bet({ id: 4, outcome: "pending", modelProb: 0.7 }),
    bet({ id: 5, outcome: "win", modelProb: 1 }),
    bet({ id: 6, outcome: "loss", modelProb: 1.2 }),
  ]);
  const sixty = result.overall.calibration.find((bin) => bin.lo === 0.6);
  const perfect = result.overall.calibration.find((bin) => bin.lo === 0.8);
  assert.equal(sixty?.n, 2);
  assert.equal(sixty?.actual, 0.5);
  assert.equal(perfect?.n, 1);
  assert.equal(perfect?.actual, 1);
});
