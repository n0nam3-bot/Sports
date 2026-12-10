import { test } from "node:test";
import assert from "node:assert/strict";
import { hasPregameMarket, pregameOddsCoverage, selectPregameOdds } from "../src/lib/pregame-odds";
import type { OddsInfo } from "../src/lib/espn";

const fullQuote: OddsInfo = {
  provider: "Test Book",
  details: "HOME -3.5",
  homeSpread: -3.5,
  homeSpreadOdds: -110,
  awaySpreadOdds: -110,
  homeML: -160,
  awayML: 140,
  overUnder: 221.5,
  overOdds: -105,
  underOdds: -115,
  homeTeamTotal: 112.5,
  awayTeamTotal: 109,
  teamTotalsDerived: false,
};

const liveQuote: OddsInfo = {
  ...fullQuote,
  provider: "Live Feed",
  details: "HOME -7.5 live",
  homeSpread: -7.5,
  homeML: -300,
  awayML: 250,
  overUnder: 230.5,
};

const moneylineOnly: OddsInfo = {
  provider: "Legacy Book",
  details: "",
  homeSpread: null,
  homeSpreadOdds: null,
  awaySpreadOdds: null,
  homeML: -150,
  awayML: 130,
  overUnder: null,
  overOdds: null,
  underOdds: null,
  homeTeamTotal: null,
  awayTeamTotal: null,
  teamTotalsDerived: false,
};

test("a pregame feed quote is selected when it is at least as complete as the saved snapshot", () => {
  const result = selectPregameOdds({ status: "pre", current: fullQuote, saved: moneylineOnly });
  assert.equal(result.source, "feed");
  assert.deepEqual(result.odds, fullQuote);
});

test("a richer saved snapshot beats a later partial pregame feed response", () => {
  const partial = { ...moneylineOnly, homeSpread: -2.5, details: "HOME -2.5" };
  const result = selectPregameOdds({ status: "pre", current: partial, saved: fullQuote });
  assert.equal(result.source, "saved");
  assert.deepEqual(result.odds, fullQuote);
});

test("live and final cards ignore current live prices and use only the saved pregame quote", () => {
  for (const status of ["in", "post"] as const) {
    const result = selectPregameOdds({ status, current: liveQuote, saved: fullQuote });
    assert.equal(result.source, "saved");
    assert.deepEqual(result.odds, fullQuote);
    assert.equal(result.odds?.homeML, -160);
    assert.equal(result.odds?.homeSpread, -3.5);
    assert.equal(result.odds?.overUnder, 221.5);
    assert.equal(result.odds?.homeTeamTotal, 112.5);
  }
});

test("legacy forecast fallback exposes only the stored moneyline and never invents other markets", () => {
  const result = selectPregameOdds({ status: "in", forecastHomeML: -145, forecastAwayML: 125, forecastProvider: "Old Book" });
  assert.equal(result.source, "forecast");
  assert.equal(result.odds?.homeML, -145);
  assert.equal(result.odds?.awayML, 125);
  assert.equal(result.odds?.homeSpread, null);
  assert.equal(result.odds?.overUnder, null);
  assert.equal(result.odds?.homeTeamTotal, null);
});

test("missing quotes remain unavailable, and coverage counts only captured fields", () => {
  assert.equal(hasPregameMarket(null), false);
  assert.equal(selectPregameOdds({ status: "in", current: liveQuote }).source, "unavailable");
  assert.ok(pregameOddsCoverage(fullQuote) > pregameOddsCoverage(moneylineOnly));
});
