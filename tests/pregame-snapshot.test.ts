import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameInfo, OddsInfo } from "../src/lib/espn";
import { hasPregameSnapshot, mergePregameSnapshot, readPregameCombat } from "../src/lib/pregame-snapshot";

const odds = (overrides: Partial<OddsInfo> = {}): OddsInfo => ({
  provider: "DraftKings",
  details: "Pregame market",
  homeSpread: -3.5,
  homeSpreadOdds: -110,
  awaySpreadOdds: -110,
  homeML: -165,
  awayML: 145,
  overUnder: 45.5,
  overOdds: -110,
  underOdds: -110,
  homeTeamTotal: 24.5,
  awayTeamTotal: 20.5,
  teamTotalsDerived: false,
  ...overrides,
});

const combat = (overrides: Partial<NonNullable<GameInfo["combat"]>> = {}): NonNullable<GameInfo["combat"]> => ({
  weightClass: "Lightweight",
  scheduledRounds: 5,
  titleFight: true,
  cardSegment: "Main Event",
  model: {
    pHome: 0.58,
    pAway: 0.42,
    fairHomeML: -138,
    fairAwayML: 138,
    pFinish: 0.61,
    fairFinish: -156,
    fairDecision: 156,
    expRounds: 3.2,
    roundLine: 2.5,
    pRoundsOver: 0.54,
    fairRoundsOver: -117,
    fairRoundsUnder: 117,
    statsUsed: true,
    summary: "Projected competitive bout",
  },
  promotion: "UFC",
  priceSource: null,
  ...overrides,
});

test("stores combat markets even when the sportsbook has not posted odds", () => {
  const merged = mergePregameSnapshot(null, combat(), null);
  assert.equal(hasPregameSnapshot(merged.odds), true);
  assert.equal(readPregameCombat(merged.odds)?.scheduledRounds, 5);
  assert.equal(readPregameCombat(merged.odds)?.model.fairFinish, -156);
});

test("preserves sportsbook spreads, totals and team totals when a later feed is partial", () => {
  const saved = odds();
  const partial = odds({
    homeSpread: null,
    homeSpreadOdds: null,
    awaySpreadOdds: null,
    overUnder: null,
    overOdds: null,
    underOdds: null,
    homeTeamTotal: null,
    awayTeamTotal: null,
    details: "",
  });
  const merged = mergePregameSnapshot(partial, null, saved);
  assert.equal(merged.odds.homeSpread, -3.5);
  assert.equal(merged.odds.overUnder, 45.5);
  assert.equal(merged.odds.homeTeamTotal, 24.5);
  assert.equal(merged.odds.awayTeamTotal, 20.5);
});

test("merges new pregame combat values without erasing previously known finish and round fields", () => {
  const saved = mergePregameSnapshot(odds(), combat(), null).odds;
  const partialCombat = combat({
    scheduledRounds: null as unknown as number,
    model: {
      ...combat().model,
      fairFinish: null as unknown as number,
      fairRoundsOver: null as unknown as number,
      fairRoundsUnder: null as unknown as number,
      summary: "",
    },
  });
  const merged = mergePregameSnapshot(odds({ homeML: -175 }), partialCombat, saved);
  const storedCombat = readPregameCombat(merged.odds);
  assert.equal(merged.odds.homeML, -175);
  assert.equal(storedCombat?.scheduledRounds, 5);
  assert.equal(storedCombat?.model.fairFinish, -156);
  assert.equal(storedCombat?.model.fairRoundsOver, -117);
});

test("continues to read legacy snapshots that contain only sportsbook odds", () => {
  const merged = mergePregameSnapshot(odds(), null, null);
  assert.equal(readPregameCombat(merged.odds), null);
  assert.equal(hasPregameSnapshot(merged.odds), true);
});
