import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENT_DEFS, DEF_BY_CODENAME } from "../src/lib/roster";
import {
  BUILT_IN,
  DEFAULT_KNOBS,
  MIN_DAYS_ON_PLAYBOOK,
  MIN_GRADED_TO_JUDGE,
  MIN_GRADED_TO_UPGRADE,
  SLACKING_Z,
  SLIPPING_Z,
  backersOf,
  breakEven,
  capFor,
  cleanParams,
  decideUpgrade,
  isStricterOrEqual,
  knobsFrom,
  standingOf,
  surchargeFor,
  winPctOf,
  type PlaybookParams,
  type PlaybookRecord,
} from "../src/lib/playbook";
import { DISCIPLINES } from "../src/lib/discipline";
import { bucketOf, type Candidate } from "../src/lib/candidate";
import { evPerUnit, impliedProb } from "../src/lib/edge";
import { COLD_Z, computeHealth, FREEZE_Z, NEUTRAL, zScore, type BucketHealth } from "../src/lib/health";
import { MAX_UNITS_BOOK, MAX_UNITS_MODEL, PER_GAME_CAP, selectCard, sizeOf } from "../src/lib/selection";
import { MAX_CHALK, PARAMS, SHRINK } from "../src/lib/team-model";
import { teamGame } from "./helpers";

/** A record of `n` graded bets all taken at the same break-even probability `p`, of which `wins` won. */
function rec(wins: number, n: number, p = 0.55, extra: Partial<PlaybookRecord> = {}): PlaybookRecord {
  return { wins, losses: n - wins, pushes: 0, voids: 0, expWins: n * p, expVar: n * p * (1 - p), ...extra };
}

// ---------------------------------------------------------------------------
// how an agent is judged
// ---------------------------------------------------------------------------

test("an agent is not judged until its playbook has 20 graded bets", () => {
  assert.equal(MIN_GRADED_TO_JUDGE, 20);
  const s = standingOf(rec(3, 19)); // 3-16 is dreadful, but 19 bets prove nothing
  assert.equal(s.status, "new");
  assert.match(s.note, /20 needed/);
  assert.equal(standingOf({ wins: 0, losses: 0, pushes: 0, voids: 0, expWins: 0, expVar: 0 }).z, null, "no bets, no z");
});

test("standing: on track, slipping (a warning) and slacking (clearly below what its prices needed)", () => {
  // 40 bets at a 55% break-even: expect 22 wins, sd 3.15
  assert.equal(standingOf(rec(22, 40)).status, "on_track");
  assert.equal(standingOf(rec(19, 40)).status, "on_track", "z ≈ −0.95 is still luck");
  const slip = standingOf(rec(18, 40)); // z ≈ −1.27
  assert.equal(slip.status, "slipping");
  assert.ok(slip.z! <= SLIPPING_Z && slip.z! > SLACKING_Z);
  const slack = standingOf(rec(16, 40)); // z ≈ −1.91
  assert.equal(slack.status, "slacking");
  assert.ok(slack.z! <= SLACKING_Z);
  assert.match(slack.note, /16-24 vs 22 expected/);
});

test("slacking needs 40 graded bets: a bad 30 is only a warning, and the note says why nothing changes yet", () => {
  assert.equal(MIN_GRADED_TO_UPGRADE, 40);
  const s = standingOf(rec(11, 30)); // z ≈ −2.0 over 30
  assert.equal(s.status, "slipping");
  assert.match(s.note, /40 graded are needed/);
});

test("win % counts wins and losses only: pushes and voids are neither", () => {
  assert.equal(winPctOf({ wins: 3, losses: 1 }), 75);
  assert.equal(winPctOf({ wins: 0, losses: 0 }), null);
  const s = standingOf({ ...rec(30, 50, 0.5), pushes: 9, voids: 4 });
  assert.equal(s.graded, 50, "pushes and voids are not graded bets");
  assert.equal(s.winPct, 60);
});

test("a percentage is never rounded twice on its way to the screen (31-22 is 58.49%, which shows as 58%, not 59%)", () => {
  const pct = winPctOf({ wins: 31, losses: 22 })!;
  assert.ok(pct > 58.49 && pct < 58.50, `${pct}`);
  assert.equal(Math.round(pct), 58);
  assert.equal(winPctOf({ wins: 22, losses: 18 }), 55, "and no float noise like 55.00000000000001 in the JSON");
  assert.equal(standingOf(rec(22, 40)).winPct, 55);
});

test("the record's benchmark IS the bucket gate's: the same z, to the decimal, on the same picks", () => {
  const picks = [
    ...Array.from({ length: 14 }, () => ({ outcome: "win", odds: -110 })),
    ...Array.from({ length: 16 }, () => ({ outcome: "loss", odds: -110 })),
    ...Array.from({ length: 8 }, () => ({ outcome: "win", odds: 135 })),
    ...Array.from({ length: 12 }, () => ({ outcome: "loss", odds: 135 })),
    { outcome: "push", odds: -110 },
  ];
  const z = zScore(picks);
  let wins = 0, losses = 0, expWins = 0, expVar = 0;
  for (const p of picks) {
    if (p.outcome === "push") continue;
    const q = breakEven(p.odds);
    expWins += q; expVar += q * (1 - q);
    if (p.outcome === "win") wins++; else losses++;
  }
  const s = standingOf({ wins, losses, pushes: 1, voids: 0, expWins, expVar });
  assert.equal(s.z, Math.round(z.z * 100) / 100);
  assert.equal(s.graded, z.n);
});

test("break-even of a price: -110 is 52.4%, +150 is 40%, nonsense is a coin flip", () => {
  assert.ok(Math.abs(breakEven(-110) - impliedProb(-110)) < 1e-12);
  assert.ok(Math.abs(breakEven(150) - 0.4) < 1e-12);
  for (const bad of [0, 50, NaN, Infinity, -99]) assert.equal(breakEven(bad), 0.5, `odds ${bad}`);
});

// ---------------------------------------------------------------------------
// when an agent may move up its ladder
// ---------------------------------------------------------------------------

const DAY = 86_400_000;
const now = new Date("2026-12-10T12:00:00Z");
const ago = (days: number): Date => new Date(now.getTime() - days * DAY);
const base = { now, step: 0, steps: 3, enabled: true };

test("a slacking agent with enough evidence and age moves up exactly one rung", () => {
  const d = decideUpgrade({ ...base, record: rec(16, 40), startedAt: ago(20) });
  assert.equal(d.action, "upgrade");
  assert.match(d.reason, /16-24 vs 22 expected/);
  assert.match(d.reason, /40 graded/);
});

test("it holds, and says why, in every other case", () => {
  const slack = rec(16, 40);
  const cases: [string, Parameters<typeof decideUpgrade>[0], RegExp][] = [
    ["switched off", { ...base, enabled: false, record: slack, startedAt: ago(20) }, /switched off/],
    ["on track", { ...base, record: rec(22, 40), startedAt: ago(20) }, /on track|22-18/],
    ["not enough bets", { ...base, record: rec(11, 30), startedAt: ago(20) }, /40 graded are needed/],
    ["too new", { ...base, record: slack, startedAt: ago(3) }, /only 3 days old/],
    ["top of the ladder", { ...base, step: 3, record: slack, startedAt: ago(20) }, /only the owner/],
    ["no ladder", { ...base, steps: 0, record: slack, startedAt: ago(20) }, /no ladder/],
  ];
  for (const [name, input, why] of cases) {
    const d = decideUpgrade(input);
    assert.equal(d.action, "hold", name);
    assert.match(d.reason, why, name);
  }
});

test("the age rule is exactly 7 days", () => {
  assert.equal(MIN_DAYS_ON_PLAYBOOK, 7);
  assert.equal(decideUpgrade({ ...base, record: rec(16, 40), startedAt: ago(6.9) }).action, "hold");
  assert.equal(decideUpgrade({ ...base, record: rec(16, 40), startedAt: ago(7) }).action, "upgrade");
});

// ---------------------------------------------------------------------------
// the guarantee: nothing stored or computed can make the engine looser than built-in
// ---------------------------------------------------------------------------

test("cleanParams pulls every setting back to 'no looser than built-in' and drops what it doesn't know", () => {
  const dirty = cleanParams({
    tilt: 0.001, maxVig: 0.5, capScale: 9, coldZ: -9, frozenZ: -9, probLift: -0.5, evSurcharge: -1,
    bogus: 1,
  });
  assert.deepEqual(dirty, {
    tilt: BUILT_IN.tilt, maxVig: BUILT_IN.maxVig, capScale: BUILT_IN.capScale,
    coldZ: BUILT_IN.coldZ, frozenZ: BUILT_IN.frozenZ, probLift: BUILT_IN.probLift, evSurcharge: BUILT_IN.evSurcharge,
  });
  // and the other direction is capped too, so a typo can't turn the engine off
  const wild = cleanParams({ tilt: 5, maxVig: 0, capScale: 0, coldZ: 3, frozenZ: 3, probLift: 5, evSurcharge: 5 });
  assert.ok(wild.tilt! <= 0.2 && wild.maxVig! > 0 && wild.capScale! >= 0.25 && wild.coldZ! < 0 && wild.frozenZ! < 0 && wild.probLift! <= 0.1 && wild.evSurcharge! <= 0.03);
  for (const junk of [null, undefined, 5, "x", [], { tilt: "a" }, { tilt: NaN }, { tilt: Infinity }]) {
    assert.deepEqual(cleanParams(junk), {}, `junk: ${String(JSON.stringify(junk))}`);
  }
});

test("knobsFrom: the built-in roster is exactly the built-in settings (a no-op for the engine)", () => {
  const k = knobsFrom(AGENT_DEFS.map((d) => ({ codename: d.codename, params: {} })));
  assert.deepEqual(k, DEFAULT_KNOBS);
  assert.deepEqual(knobsFrom([]), DEFAULT_KNOBS);
});

test("knobsFrom reads each setting from the agent that owns it, and only from that agent", () => {
  const k = knobsFrom([
    { codename: "QUANT", params: { tilt: 0.05 } },
    { codename: "MEDIC", params: { tilt: 0.04 } },
    { codename: "SHARP", params: { maxVig: 0.01 } },
    { codename: "RISK", params: { capScale: 0.75 } },
    { codename: "HISTORIAN", params: { coldZ: -1.0, frozenZ: -1.6 } },
    { codename: "MMA_EXPERT", params: { probLift: 0.02 } },
    { codename: "COMMISSIONER", params: { evSurcharge: 0.006 } },
    { codename: "NBA_EXPERT", params: { evSurcharge: 0.003 } },
    // a setting on the wrong agent is ignored rather than guessed at
    { codename: "CHRONO", params: { evSurcharge: 0.03, maxVig: 0.001 } },
    { codename: "QUANT", params: { capScale: 0.25 } },
  ]);
  assert.deepEqual(k.tilt, { QUANT: 0.05, MEDIC: 0.04, CHRONO: 0.03 }, "QUANT keeps its 5% (a later row with no tilt doesn't reset it); CHRONO is untouched");
  assert.equal(k.maxVig, 0.01);
  assert.equal(k.capScale, 0.75);
  assert.equal(k.coldZ, -1.0);
  assert.equal(k.frozenZ, -1.6);
  assert.equal(k.probLift, 0.02);
  assert.deepEqual(k.surcharge, { COMMISSIONER: 0.006, NBA_EXPERT: 0.003 });
});

// ---------------------------------------------------------------------------
// the ladders: written by a person, every rung stricter, every rung has teeth
// ---------------------------------------------------------------------------

test("every agent has a 3-rung ladder, every rung inside the allowed range, each one stricter than the last", () => {
  assert.equal(AGENT_DEFS.length, 17);
  for (const d of AGENT_DEFS) {
    assert.equal(d.ladder.length, 3, `${d.codename} ladder`);
    let prev: PlaybookParams = {};
    for (const [i, rung] of d.ladder.entries()) {
      const at = `${d.codename} rung ${i + 1}`;
      assert.deepEqual(cleanParams(rung.params), rung.params, `${at} is inside the allowed range (nothing gets clamped away)`);
      assert.ok(isStricterOrEqual(rung.params, prev), `${at} is no looser than the one before`);
      assert.ok(!isStricterOrEqual(prev, rung.params), `${at} is strictly stricter on at least one setting`);
      assert.ok(isStricterOrEqual(rung.params, {}), `${at} is no looser than built-in`);
      assert.ok(rung.label.length > 5 && rung.why.length > 30, `${at} explains itself to the owner`);
      prev = rung.params;
    }
  }
});

test("every rung changes a setting the engine actually reads for that agent (no cosmetic upgrades)", () => {
  for (const d of AGENT_DEFS) {
    for (const [i, rung] of d.ladder.entries()) {
      const k = knobsFrom([{ codename: d.codename, params: rung.params }]);
      assert.notDeepEqual(k, DEFAULT_KNOBS, `${d.codename} rung ${i + 1} changes nothing the pipeline reads`);
    }
  }
});

test("reviewers' rungs also carry a stance for the model; deterministic agents' do not", () => {
  for (const d of AGENT_DEFS) {
    for (const rung of d.ladder) {
      if (d.kind === "reviewer") assert.match(rung.stance ?? "", /^STANCE — /, `${d.codename}`);
      else assert.equal(rung.stance, undefined, `${d.codename}`);
    }
  }
  assert.deepEqual(AGENT_DEFS.filter((d) => d.kind === "reviewer").map((d) => d.codename).sort(),
    ["CONTRARIAN", "MLB_EXPERT", "MMA_EXPERT", "NBA_EXPERT", "NCAAB_EXPERT", "NCAAF_EXPERT", "NFL_EXPERT", "NHL_EXPERT", "STRATEGA"]);
});

test("capFor stays on the quarter-unit grid and never rounds a ceiling up", () => {
  assert.equal(capFor(2, 1), 2);
  assert.equal(capFor(1, 1), 1);
  assert.equal(capFor(2, 0.875), 1.75);
  assert.equal(capFor(2, 0.75), 1.5);
  assert.equal(capFor(2, 0.625), 1.25);
  assert.equal(capFor(1, 0.875), 0.75);
  assert.equal(capFor(1, 0.625), 0.5);
  for (const s of [1, 0.9, 0.875, 0.7, 0.625, 0.4, 0.25]) for (const b of [1, 2]) {
    const c = capFor(b, s);
    assert.ok(c <= b + 1e-12 && c >= 0.25 && Math.abs(c / 0.25 - Math.round(c / 0.25)) < 1e-9, `capFor(${b}, ${s}) = ${c}`);
  }
});

// ---------------------------------------------------------------------------
// the settings actually change what the engine does (and nothing else does)
// ---------------------------------------------------------------------------

let n = 0;
function cand(over: Partial<Candidate> = {}): Candidate {
  const odds = over.odds ?? -110;
  const p = over.modelProb ?? 0.54; // EV ≈ 3.1% at -110: clears the standard 2.2% bar, but not by much
  const c: Candidate = {
    id: ++n, game: teamGame({ eventId: `pb${n}` }), category: "spread", pick: `pick ${n}`, lineLabel: "x",
    odds, priceSource: "book", modelProb: p, pPush: 0, marketProb: 0.5, fairOdds: -130, minOdds: null,
    ev: evPerUnit(p, odds, 0), trust: 1, signals: ["QUANT"], reviewBackers: ["NBA_EXPERT"], agree: 2, thesis: "",
    grade: { side: "home", line: -3.5 }, bucket: bucketOf("nba", "spread"), cluster: "side", rank: 0, ...over,
  };
  c.ev = over.ev ?? evPerUnit(c.modelProb, c.odds, c.pPush);
  c.rank = over.rank ?? c.ev * 100;
  return c;
}
const hist = (n: number): Pick<BucketHealth, "n"> => ({ n });

test("who backs a pick is one definition, shared by the gate and by the credit", () => {
  const c = cand();
  assert.deepEqual([...backersOf(c, hist(5))].sort(), ["COMMISSIONER", "NBA_EXPERT", "QUANT", "STRATEGA"]);
  assert.deepEqual([...backersOf(c, hist(20))].sort(), ["COMMISSIONER", "HISTORIAN", "NBA_EXPERT", "QUANT", "STRATEGA"]);
  const dog = cand({ odds: 140, modelProb: 0.45, agree: 1 });
  assert.ok(backersOf(dog, hist(0)).has("CONTRARIAN"), "an underdog / plus-money pick");
  assert.ok(!backersOf(dog, hist(0)).has("STRATEGA"), "one scout is not convergence");
  assert.ok(!backersOf(c, hist(0)).has("CONTRARIAN"), "a favourite is not a contrarian angle");
});

test("the surcharge is the LARGEST among the agents backing the pick: not a sum, and never from a non-backer", () => {
  const c = cand();
  const knobs = { ...DEFAULT_KNOBS, surcharge: { COMMISSIONER: 0.003, STRATEGA: 0.006, NBA_EXPERT: 0.004, HISTORIAN: 0.02, CONTRARIAN: 0.03, MLB_EXPERT: 0.03 } };
  assert.equal(surchargeFor(c, hist(5), knobs), 0.006, "max of the backers (not 0.013); HISTORIAN has no track record to inform this pick; CONTRARIAN/MLB don't back it");
  assert.equal(surchargeFor(c, hist(25), knobs), 0.02, "…until HISTORIAN's measured record does back it");
  assert.equal(surchargeFor(c, hist(5), DEFAULT_KNOBS), 0);
});

test("a stepped-up agent raises the bar for the picks it backs, and only those", () => {
  const bar = DISCIPLINES.standard.minEv; // 2.2%
  const c = cand();
  assert.ok(c.ev > bar && c.ev < bar + 0.01, `the fixture clears the bar by under a point (EV ${(c.ev * 100).toFixed(2)}%)`);
  const run = (surcharge: Record<string, number>, cands = [c]) =>
    selectCard({ cands, discipline: "standard", knobs: { ...DEFAULT_KNOBS, surcharge } });

  assert.equal(run({}).card.length, 1, "built-in: released");
  assert.equal(run({ COMMISSIONER: 0.003 }).card.length, 1, "a small step still clears");
  const hit = run({ COMMISSIONER: 0.01 });
  assert.equal(hit.card.length, 0, "the card's own bar rose by a point");
  assert.match(hit.rejected[0].reason, /under the/, "…so the reason still reads as under the bar (and the pick stays a lean candidate)");
  assert.equal(run({ QUANT: 0.01 }).card.length, 0, "QUANT backs this pick, so QUANT's surcharge applies");
  assert.equal(run({ NBA_EXPERT: 0.01 }).card.length, 0, "…and so does the sport reviewer's");
  assert.equal(run({ CONTRARIAN: 0.03, MLB_EXPERT: 0.03, PROPS: 0.03 }).card.length, 1, "agents that do not back it cannot raise its bar");
});

test("RISK's ceilings shrink the biggest stakes and leave everything on the quarter-unit grid", () => {
  const big = cand({ modelProb: 0.72 }); // a huge edge: the stake is the ceiling
  const base = sizeOf(big, NEUTRAL);
  assert.equal(base, MAX_UNITS_BOOK);
  assert.equal(sizeOf(big, NEUTRAL, DEFAULT_KNOBS), base, "the default knobs are the old behaviour");
  assert.equal(sizeOf(big, NEUTRAL, { ...DEFAULT_KNOBS, capScale: 0.75 }), 1.5);
  assert.equal(sizeOf(big, NEUTRAL, { ...DEFAULT_KNOBS, capScale: 0.625 }), 1.25);
  const model = cand({ modelProb: 0.8, priceSource: "model", minOdds: -150, trust: 1 });
  assert.equal(sizeOf(model, NEUTRAL), MAX_UNITS_MODEL);
  assert.equal(sizeOf(model, NEUTRAL, { ...DEFAULT_KNOBS, capScale: 0.625 }), 0.5, "1u × 0.625 rounds DOWN to 0.5u");
  // a stake already below the ceiling is untouched
  const small = cand({ modelProb: 0.545 });
  assert.equal(sizeOf(small, NEUTRAL, { ...DEFAULT_KNOBS, capScale: 0.625 }), sizeOf(small, NEUTRAL));
});

test("HISTORIAN's thresholds move the cold line, and the default is the old one", () => {
  const rows = [
    ...Array.from({ length: 10 }, () => ({ sport: "nba", category: "spread", outcome: "win", odds: -110 })),
    ...Array.from({ length: 15 }, () => ({ sport: "nba", category: "spread", outcome: "loss", odds: -110 })),
  ];
  const key = bucketOf("nba", "spread");
  const z = zScore(rows).z; // ≈ −1.24: between −1.3 and −1.0
  assert.ok(z < -1.0 && z > COLD_Z, `fixture z ${z}`);
  assert.equal(computeHealth(rows).buckets.get(key)!.status, "ok", "built-in: not cold yet");
  assert.equal(computeHealth(rows, { coldZ: COLD_Z, frozenZ: FREEZE_Z }).buckets.get(key)!.status, "ok");
  const stricter = computeHealth(rows, { coldZ: -1.15, frozenZ: -1.8 }).buckets.get(key)!;
  assert.equal(stricter.status, "cold", "HISTORIAN stepped up: cooled sooner");
  assert.ok(stricter.stakeMult < 1 && stricter.evBump > 0);
});

// ---------------------------------------------------------------------------
// the text says what the code does (it used to drift)
// ---------------------------------------------------------------------------

const txt = (code: string): string => DEF_BY_CODENAME.get(code)!.prompt;
const one = (x: number): string => `${+(x * 100).toFixed(1)}%`;

test("every agent's text is substantial, says what kind of agent it is, and carries no leftovers", () => {
  for (const d of AGENT_DEFS) {
    assert.ok(d.prompt.length >= 500 && d.prompt.length <= 6000, `${d.codename}: ${d.prompt.length} chars`);
    assert.equal(d.prompt, d.render(0, {}), `${d.codename}: the built-in text is the rung-0 render`);
    assert.doesNotMatch(d.prompt, /SELF-CORRECTION|old loop|replaces the old/i, d.codename);
    assert.doesNotMatch(d.prompt, /\bMATCHUP\b/, `${d.codename} does not mention the retired MATCHUP scout`);
    if (d.kind === "deterministic") {
      assert.match(d.prompt, /DETERMINISTIC — no language model reads this text/, d.codename);
      assert.match(d.prompt, /MEASURED BY/, `${d.codename} says how it is scored`);
      assert.match(d.prompt, /PLAYBOOK: built-in settings/, d.codename);
    } else {
      assert.match(d.prompt, /^You are [A-Z_]+,/, `${d.codename} opens by naming its job`);
      assert.match(d.prompt, /CHECK, in this order:/, d.codename);
      assert.match(d.prompt, /WHAT YOU ARE SHOWN/, d.codename);
      assert.match(d.prompt, /most candidates deserve no comment/i, `${d.codename} is told silence is correct`);
      // the model is not shown bookkeeping that means nothing to it
      assert.doesNotMatch(d.prompt, /PLAYBOOK:|\bladder\b|surcharge|\+\d+(\.\d+)? pts? EV/i, `${d.codename}: no engine bookkeeping in a model's prompt`);
    }
  }
});

test("a rung's text states the settings of that rung (the spec cannot claim a number the engine isn't using)", () => {
  for (const d of AGENT_DEFS) {
    for (const [i, rung] of d.ladder.entries()) {
      const text = d.render(i + 1, rung.params);
      assert.notEqual(text, d.prompt, `${d.codename} rung ${i + 1} reads differently from built-in`);
      if (d.kind === "reviewer") assert.ok(text.includes(rung.stance!), `${d.codename} rung ${i + 1} carries its stance`);
      else assert.match(text, new RegExp(`step ${i + 1} of 3`), `${d.codename} says which rung it is on`);
    }
  }
  const quant3 = DEF_BY_CODENAME.get("QUANT")!.render(3, { tilt: 0.06 });
  assert.match(quant3, /at least 6% of one standard deviation/);
  assert.match(quant3, /built-in 3%/);
  assert.match(DEF_BY_CODENAME.get("SHARP")!.render(2, { maxVig: 0.01 }), /at most 1 pt/);
  assert.match(DEF_BY_CODENAME.get("RISK")!.render(2, { capScale: 0.75 }), /1\.5u per posted-line bet, 0\.75u per model-priced bet/);
  assert.match(DEF_BY_CODENAME.get("HISTORIAN")!.render(2, { coldZ: -1.0, frozenZ: -1.6 }), /COLD at z ≤ −1 \(built-in −1\.3\)/);
});

test("the specs quote the engine's real constants", () => {
  // COMMISSIONER: bars, confirming signals, sport extras
  const c = txt("COMMISSIONER");
  assert.ok(c.includes(`Strict ${one(DISCIPLINES.strict.minEv)}, Standard ${one(DISCIPLINES.standard.minEv)}, Loose ${one(DISCIPLINES.loose.minEv)}`), "discipline bars");
  assert.ok(c.includes(`Strict ${DISCIPLINES.strict.minAgree}, Standard ${DISCIPLINES.standard.minAgree}, Loose ${DISCIPLINES.loose.minAgree}`), "confirming signals");
  assert.deepEqual(Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, v.evBump])),
    { nba: 0, ncaab: 0.01, nfl: 0, ncaaf: 0.01, nhl: 0.01, mlb: 0.005 }, "the sport extras the text quotes (NBA/NFL 0, MLB 0.5 pt, NHL/NCAAB/NCAAF 1 pt)");
  assert.match(c, /NBA\/NFL 0, MLB 0\.5 pt, NHL\/NCAAB\/NCAAF 1 pt/);
  // RISK: ceilings and daily limits
  const r = txt("RISK");
  assert.ok(r.includes(`${MAX_UNITS_BOOK}u per posted-line bet, ${MAX_UNITS_MODEL}u per model-priced bet`), "per-bet ceilings");
  assert.ok(r.includes(`${PER_GAME_CAP}u on any one game`), "per-game ceiling");
  assert.ok(r.includes(`Strict ${DISCIPLINES.strict.dailyCap}u, Standard ${DISCIPLINES.standard.dailyCap}u, Loose ${DISCIPLINES.loose.dailyCap}u`), "daily limits");
  // HISTORIAN: the built-in cold / frozen lines
  const h = txt("HISTORIAN");
  assert.ok(h.includes(`z ≤ ${COLD_Z}`.replace("-", "−")) && h.includes(`z ≤ ${FREEZE_Z}`.replace("-", "−")), "cold / frozen thresholds");
  // the three nudges
  assert.ok(txt("QUANT").includes(`${Math.round(SHRINK.predictor * 100)}% weight`), "QUANT's weight");
  assert.ok(txt("MEDIC").includes(`${Math.round(SHRINK.injury * 100)}% of the effect`), "MEDIC keeps 25%");
  assert.ok(txt("CHRONO").includes(`${Math.round(SHRINK.rest * 100)}% of the effect`), "CHRONO keeps 35%");
  // SHARP: vig limit and the chalk limit
  const s = txt("SHARP");
  assert.ok(s.includes(`at most ${+(BUILT_IN.maxVig * 100).toFixed(2)} pts`), "SHARP's vig limit");
  assert.ok(s.includes(`${MAX_CHALK}`.replace("-", "−")), "the −350 chalk limit");
});
