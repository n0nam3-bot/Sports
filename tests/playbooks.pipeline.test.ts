import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { and, asc, eq } from "drizzle-orm";

// Everything below runs the real pipeline on real SQL against the fake ESPN feed.
(globalThis as unknown as Record<string, unknown>).__arenaNextJsPostgresqlDb = drizzle(new PGlite());

import { installFakeEspn, newState, type FakeState } from "./fake-espn";
import { db } from "../src/db";
import { agentPlaybooks, agents, forecasts, predictions, runs, userBets, type PredictionRow } from "../src/db/schema";
import { ensureSchema } from "../src/lib/schema";
import { ensureAgentsSeeded, resetAgentPlaybook } from "../src/lib/agents";
import { clearSlateCache, gradePending, runPipeline } from "../src/lib/engine";
import type { PlaybookParams } from "../src/lib/playbook";

const OWNER = "wtestowner0001";
const D = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
let state: FakeState;
let restore: () => void;

const house = (code: string) => and(eq(agents.ownerId, "house"), eq(agents.codename, code));
const rowOf = async (code: string) => (await db.select().from(agents).where(house(code)))[0];
const setParams = (code: string, params: PlaybookParams) => db.update(agents).set({ params }).where(house(code));

before(async () => {
  state = newState(D);
  restore = installFakeEspn(state);
  await ensureSchema();
  await ensureAgentsSeeded("house");
});
after(() => restore());
beforeEach(async () => {
  // every test starts from the built-in settings and an empty ledger
  await db.update(agents).set({ params: {} });
  await db.delete(userBets);
  await db.delete(predictions);
  await db.delete(forecasts);
  await db.delete(runs);
  state.phase = "pre";
  state.leanGame = false;
  state.extraEdgeGame = false;
  clearSlateCache();
});

/** One fresh run on an empty ledger; returns what it put on it. */
async function fresh(sports: string[], discipline = "standard"): Promise<PredictionRow[]> {
  await db.delete(predictions);
  await db.delete(runs);
  clearSlateCache();
  const [r] = await db.insert(runs).values({ ownerId: OWNER, slateDate: D, sports, markets: [], discipline, status: "running" }).returning();
  await runPipeline(r.id, {}, OWNER, false);
  return db.select().from(predictions).orderBy(asc(predictions.id));
}
const plays = (ps: PredictionRow[]) => ps.filter((p) => p.units > 0);
const pick = (ps: PredictionRow[], name: string) => ps.find((p) => p.pick === name);

test("baseline: the built-in settings give the card the rest of this file compares against", async () => {
  const ps = await fresh(["nba", "ufc", "dwcs"]);
  const bos = pick(ps, "Boston Celtics -4.5")!;
  assert.ok(bos && bos.units === 2, "BOS is a play, at the 2u ceiling");
  assert.ok(bos.agents.includes("QUANT") && bos.agents.includes("MEDIC") && bos.agents.includes("CHRONO"));
  assert.ok(bos.agents.includes("RISK"), "its stake sat at RISK's ceiling, so RISK is credited");
  assert.ok(plays(ps).filter((p) => p.category.startsWith("fight_")).length >= 1, "and the lopsided bout gives MMA plays");
});

test("every pick is stamped with the playbook each backing agent was running when it was released", async () => {
  const ps = await fresh(["nba", "ufc", "dwcs"]);
  assert.ok(ps.length >= 3);
  const roster = await db.select().from(agents).where(eq(agents.ownerId, "house"));
  const noOf = new Map(roster.map((a) => [a.codename, a.playbookNo]));
  for (const p of ps) {
    assert.deepEqual(Object.keys(p.playbooks).sort(), [...new Set(p.agents)].sort(), p.pick);
    for (const [who, no] of Object.entries(p.playbooks)) assert.equal(no, noOf.get(who), `${p.pick}: ${who}`);
  }
});

// ---------------------------------------------------------------------------
// each stored setting changes what the pipeline does
// ---------------------------------------------------------------------------

test("COMMISSIONER's surcharge raises the bar for every pick, end to end (a marginal play becomes a lean)", async () => {
  state.leanGame = true;
  const base = await fresh(["nba"], "loose");
  const sac = pick(base, "Sacramento Kings ML")!;
  assert.ok(sac.units > 0, "under Loose, a 1.3% edge clears the 1.2% bar: a play");
  assert.ok(Math.abs(sac.edge - 1.3) < 0.05);

  await setParams("COMMISSIONER", { evSurcharge: 0.01 }); // the bar is now 2.2%
  const stricter = await fresh(["nba"], "loose");
  assert.equal(pick(stricter, "Sacramento Kings ML")!.units, 0, "the same pick is now only a lean");
  assert.ok(pick(stricter, "Boston Celtics -4.5")!.units > 0, "a 12% edge is untouched");
});

test("a surcharge on an agent that does NOT back the pick changes nothing", async () => {
  state.leanGame = true;
  await setParams("MLB_EXPERT", { evSurcharge: 0.03 }); // no MLB game on this slate
  await setParams("PROPS", { evSurcharge: 0.03 }); // derived markets aren't in focus
  const ps = await fresh(["nba"], "loose");
  assert.ok(pick(ps, "Sacramento Kings ML")!.units > 0, "still a play");
});

test("the sport reviewer's surcharge applies to its own sport", async () => {
  state.leanGame = true;
  await setParams("NBA_EXPERT", { evSurcharge: 0.01 });
  const ps = await fresh(["nba"], "loose");
  assert.equal(pick(ps, "Sacramento Kings ML")!.units, 0);
});

test("the scouts' backing threshold decides how many scouts a pick has — and so whether it is released", async () => {
  const base = await fresh(["nba"]);
  assert.ok(base.some((p) => p.pick === "Boston Celtics -4.5" && p.units > 0));

  for (const scout of ["QUANT", "MEDIC", "CHRONO"]) await setParams(scout, { tilt: 0.2 });
  const ps = await fresh(["nba"]);
  assert.ok(!plays(ps).some((p) => p.pick === "Boston Celtics -4.5"), "with all three scouts pickier, nothing backs it twice");
  assert.ok(plays(ps).every((p) => !p.agents.some((a) => ["QUANT", "MEDIC", "CHRONO"].includes(a))), "and no pick lists a scout that did not clear its threshold");
});

test("RISK's setting shrinks the stake ceilings", async () => {
  const base = await fresh(["nba", "ufc"]);
  const bos0 = pick(base, "Boston Celtics -4.5")!;
  assert.equal(bos0.units, 2);

  await setParams("RISK", { capScale: 0.25 });
  const ps = await fresh(["nba", "ufc"]);
  const bos = pick(ps, "Boston Celtics -4.5")!;
  assert.equal(bos.units, 0.5, "2u × 0.25");
  for (const p of plays(ps)) assert.ok(p.units <= (p.priceSource === "model" ? 0.25 : 0.5) + 1e-9, `${p.pick}: ${p.units}u`);
  assert.ok(bos.agents.includes("RISK"));
});

test("MMA_EXPERT's setting lifts every MMA probability floor", async () => {
  const base = plays(await fresh(["ufc", "dwcs"])).filter((p) => p.category.startsWith("fight_"));
  const ml0 = pick(base, "Away Fighter ML");
  assert.ok(ml0 && ml0.modelProb! > 0.62 && ml0.modelProb! < 0.72, "the moneyline clears the 0.62 floor, but not 0.62 + 0.10");

  await setParams("MMA_EXPERT", { probLift: 0.1 });
  const lifted = plays(await fresh(["ufc", "dwcs"])).filter((p) => p.category.startsWith("fight_"));
  assert.ok(!pick(lifted, "Away Fighter ML"), "the pick below the lifted floor is gone");
  // Picks compete for slots (two per bout), so a candidate that was crowded out before may take the slot the lift freed — but it
  // had to clear the LIFTED floor itself (the lowest floor, for method picks, is 0.40 + 0.10). Here the card is also no bigger.
  for (const p of lifted) assert.ok(p.modelProb! >= 0.5 - 1e-9, `${p.pick}: ${p.modelProb}`);
  assert.ok(lifted.length <= base.length, `${lifted.length} <= ${base.length}`);
  const distance = pick(lifted, "Away Fighter vs Home Fighter — does not go the distance");
  assert.ok(distance && distance.modelProb! >= 0.72, "a pick that clears the lifted floor is untouched");
});

test("a stored setting outside the allowed range is pulled back: the engine can never get looser than built-in", async () => {
  state.leanGame = true;
  const base = await fresh(["nba"], "loose");
  // someone (or a bug) writes values that would LOOSEN everything
  await setParams("COMMISSIONER", { evSurcharge: -0.05 });
  await setParams("QUANT", { tilt: 0.0001 });
  await setParams("RISK", { capScale: 50 });
  await setParams("MMA_EXPERT", { probLift: -1 });
  const ps = await fresh(["nba"], "loose");
  assert.deepEqual(ps.map((p) => [p.pick, p.units]), base.map((p) => [p.pick, p.units]), "identical to built-in");
});

// ---------------------------------------------------------------------------
// the guarantee you asked for: a new playbook starts at 0-0, and old picks credit the old one
// ---------------------------------------------------------------------------

test("a pick is credited to the playbook it was released under, even if the agent has moved on by the time it is graded", async () => {
  const ps = await fresh(["nba"]);
  const bos = pick(ps, "Boston Celtics -4.5")!;
  const nba0 = await rowOf("NBA_EXPERT");
  const com0 = await rowOf("COMMISSIONER");
  assert.equal(bos.playbooks.NBA_EXPERT, nba0.playbookNo);

  // After the pick was released, the owner changes NBA_EXPERT's playbook (a reset starts a new one at 0-0)…
  assert.equal(await resetAgentPlaybook(nba0), true);
  const nba1 = await rowOf("NBA_EXPERT");
  assert.equal(nba1.playbookNo, nba0.playbookNo + 1);
  assert.deepEqual([nba1.wins, nba1.losses, nba1.pushes, nba1.voids], [0, 0, 0, 0]);

  // …and then the game ends and the pick is graded.
  const past = new Date(Date.now() - 4 * 3600_000);
  await db.update(predictions).set({ startTime: past });
  state.phase = "final";
  clearSlateCache();
  const res = await gradePending();
  assert.ok(res.graded >= 1, "graded");
  const graded = pick(await db.select().from(predictions), "Boston Celtics -4.5")!;
  assert.ok(["win", "loss"].includes(graded.outcome));

  // The NEW playbook is untouched: its record is still 0-0.
  const nba2 = await rowOf("NBA_EXPERT");
  assert.deepEqual([nba2.wins, nba2.losses, nba2.pushes, nba2.voids], [0, 0, 0, 0], "the new prompt's record did not inherit the old prompt's pick");
  assert.equal(nba2.rating, 1500);
  // The OLD one, now in the archive, took the result.
  const [old] = await db.select().from(agentPlaybooks).where(and(eq(agentPlaybooks.agentKey, "expert-nba"), eq(agentPlaybooks.ownerId, "house"), eq(agentPlaybooks.no, nba0.playbookNo)));
  assert.equal(old.wins + old.losses, 1, "the archive holds the graded pick");
  assert.equal(old.wins, graded.outcome === "win" ? 1 : 0);
  // An agent that did NOT change got the same result on its current playbook.
  const com1 = await rowOf("COMMISSIONER");
  assert.equal(com1.playbookNo, com0.playbookNo);
  assert.ok(com1.wins + com1.losses >= 1);
});

test("the same pick graded WITHOUT a playbook change credits the live record — with its price as the benchmark", async () => {
  const ps = await fresh(["nba"]);
  const bos = pick(ps, "Boston Celtics -4.5")!;
  const past = new Date(Date.now() - 4 * 3600_000);
  await db.update(predictions).set({ startTime: past });
  state.phase = "final";
  clearSlateCache();
  await gradePending();
  const nba = await rowOf("NBA_EXPERT");
  const won = (await db.select().from(predictions)).find((p) => p.id === bos.id)!.outcome === "win";
  assert.deepEqual([nba.wins, nba.losses], won ? [1, 0] : [0, 1]);
  // break-even of the -110 it was graded at: 52.38 %
  assert.ok(Math.abs(nba.expWins - 110 / 210) < 1e-4, `expWins ${nba.expWins}`);
  assert.ok(Math.abs(nba.expVar - (110 / 210) * (100 / 210)) < 1e-4);
});

test("gradePending reevaluates eligible playbooks even when there are no pending wagers", async () => {
  const previousAuto = process.env.PLAYBOOK_AUTO;
  delete process.env.PLAYBOOK_AUTO;
  try {
    await db.delete(predictions);
    const quant0 = await rowOf("QUANT");
    assert.equal(await resetAgentPlaybook(quant0), true, "start from a clean QUANT playbook");
    const quant1 = await rowOf("QUANT");
    await db.update(agents).set({
      wins: 10,
      losses: 30,
      pushes: 0,
      voids: 0,
      expWins: 22,
      expVar: 10.56,
      playbookStartedAt: new Date(Date.now() - 10 * 86_400_000),
    }).where(house("QUANT"));

    const result = await gradePending();
    assert.equal(result.graded, 0, "there were no wagers to grade");
    assert.ok(result.playbooks?.some((change) => change.codename === "QUANT"), "the scheduled playbook review still ran");
    const quant2 = await rowOf("QUANT");
    assert.equal(quant2.playbookNo, quant1.playbookNo + 1);
    assert.equal(quant2.ladderStep, 1);
    assert.deepEqual([quant2.wins, quant2.losses, quant2.pushes, quant2.voids], [0, 0, 0, 0], "the new playbook starts with a clean record");
  } finally {
    if (previousAuto === undefined) delete process.env.PLAYBOOK_AUTO;
    else process.env.PLAYBOOK_AUTO = previousAuto;
  }
});
