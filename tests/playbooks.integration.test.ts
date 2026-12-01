import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { and, asc, eq } from "drizzle-orm";

// The app's lazy `db` proxy reads this global, so everything below runs on real SQL.
(globalThis as unknown as Record<string, unknown>).__arenaNextJsPostgresqlDb = drizzle(new PGlite());

import { db } from "../src/db";
import { agentPlaybooks, agents } from "../src/db/schema";
import { ensureSchema } from "../src/lib/schema";
import {
  AGENT_DEFS,
  ensureAgentsSeeded,
  handTuneAgent,
  listAgents,
  playbookReport,
  resetAgentPlaybook,
  restorePlaybook,
  reviewPlaybooks,
  settleAgentRatings,
  startPlaybook,
} from "../src/lib/agents";
import { DEF_BY_CODENAME } from "../src/lib/roster";
import { breakEven, knobsFrom } from "../src/lib/playbook";

const HOUSE = "house";
const NOW = new Date("2026-12-10T12:00:00Z");
const daysBefore = (d: number): Date => new Date(NOW.getTime() - d * 86_400_000);

const row = async (key: string) => (await db.select().from(agents).where(and(eq(agents.ownerId, HOUSE), eq(agents.agentKey, key))))[0];
const patch = (key: string, set: Partial<typeof agents.$inferInsert>) =>
  db.update(agents).set(set).where(and(eq(agents.ownerId, HOUSE), eq(agents.agentKey, key)));
const history = (key: string) =>
  db.select().from(agentPlaybooks).where(and(eq(agentPlaybooks.ownerId, HOUSE), eq(agentPlaybooks.agentKey, key))).orderBy(asc(agentPlaybooks.no));

/** Put an agent's CURRENT playbook in the state "n graded bets at a 55% break-even, `wins` won, started `age` days ago". */
const setRecord = (key: string, wins: number, n: number, age: number, p = 0.55) =>
  patch(key, { wins, losses: n - wins, pushes: 0, voids: 0, expWins: n * p, expVar: n * p * (1 - p), playbookStartedAt: daysBefore(age) });

let savedAuto: string | undefined;
before(async () => {
  savedAuto = process.env.PLAYBOOK_AUTO;
  delete process.env.PLAYBOOK_AUTO;
  await ensureSchema();
  await ensureAgentsSeeded(HOUSE);
});
after(() => {
  if (savedAuto === undefined) delete process.env.PLAYBOOK_AUTO;
  else process.env.PLAYBOOK_AUTO = savedAuto;
});

// ---------------------------------------------------------------------------
test("a fresh roster starts every agent on playbook 1, built-in settings, an empty record", async () => {
  const all = await listAgents(HOUSE);
  assert.equal(all.length, 17);
  for (const a of all) {
    const def = DEF_BY_CODENAME.get(a.codename)!;
    assert.equal(a.playbookNo, 1, a.codename);
    assert.equal(a.ladderStep, 0, a.codename);
    assert.deepEqual(a.params, {}, a.codename);
    assert.equal(a.prompt, def.prompt, `${a.codename} runs its built-in text`);
    assert.equal(a.playbookSource, "builtin");
    assert.deepEqual([a.wins, a.losses, a.pushes, a.voids, a.expWins, a.expVar], [0, 0, 0, 0, 0, 0]);
  }
  assert.equal((await db.select().from(agentPlaybooks)).length, 0, "nothing to archive yet");
  assert.deepEqual(knobsFrom(all), knobsFrom([]), "built-in roster = built-in settings");
});

test("changing a prompt restarts the record: the old playbook is archived with everything it earned", async () => {
  await patch("expert-nba", { wins: 12, losses: 8, pushes: 1, voids: 2, expWins: 10.5, expVar: 5, rating: 1560 });
  const before1 = await row("expert-nba");

  const res = await handTuneAgent(before1, "You are NBA_EXPERT. Veto anything that depends on a listed-out starter. Otherwise stay silent.");
  assert.equal(res, "ok");
  const now1 = await row("expert-nba");
  assert.equal(now1.playbookNo, 2);
  assert.equal(now1.playbookSource, "handtune");
  assert.match(now1.prompt, /^You are NBA_EXPERT\. Veto anything/);
  assert.deepEqual([now1.wins, now1.losses, now1.pushes, now1.voids, now1.expWins, now1.expVar, now1.rating], [0, 0, 0, 0, 0, 0, 1500], "the new prompt starts at 0-0-0, 0 voids, rating 1500");
  assert.equal(now1.ladderStep, 0, "hand-tuning words does not move the ladder");
  assert.deepEqual(now1.params, {});
  assert.equal(now1.improvements.at(-1)!.reason, "Owner hand-tuned the prompt");

  const [h1] = await history("expert-nba");
  assert.equal(h1.no, 1);
  assert.deepEqual([h1.wins, h1.losses, h1.pushes, h1.voids, h1.expWins, h1.expVar, h1.ratingEnd], [12, 8, 1, 2, 10.5, 5, 1560]);
  assert.equal(h1.prompt, DEF_BY_CODENAME.get("NBA_EXPERT")!.prompt, "the replaced text is kept verbatim");
  assert.ok(h1.endedAt, "it is marked as finished");
  assert.equal(h1.source, "builtin");
});

test("only reviewers take a prompt: a deterministic agent's text is documentation, so editing it is refused", async () => {
  const q = await row("scout-quant");
  assert.equal(await handTuneAgent(q, "You are QUANT. Do something else entirely, please."), "deterministic");
  const after = await row("scout-quant");
  assert.equal(after.playbookNo, 1, "nothing changed");
  assert.equal(after.prompt, q.prompt);
  assert.equal((await history("scout-quant")).length, 0);
  assert.equal(await handTuneAgent({ ...q, agentKey: "scout-ghost" }, "You are a ghost agent that is not in the roster."), "unknown");
});

test("two requests can't both advance an agent (the second sees the playbook number has moved)", async () => {
  const stale = await row("expert-nba"); // playbook 2
  assert.equal(await resetAgentPlaybook(stale), true);
  const cur = await row("expert-nba");
  assert.equal(cur.playbookNo, 3);
  const again = await startPlaybook(stale, { prompt: "x".repeat(40), params: {}, ladderStep: 0, source: "handtune", reason: "late", detail: "late" });
  assert.equal(again, false, "the stale row loses");
  const unchanged = await row("expert-nba");
  assert.equal(unchanged.playbookNo, 3);
  assert.equal(unchanged.prompt, DEF_BY_CODENAME.get("NBA_EXPERT")!.prompt);
  const hs = await history("expert-nba");
  assert.deepEqual(hs.map((h) => h.no), [1, 2], "one archive row per finished playbook, no duplicates");
  assert.match(hs[1].prompt, /^You are NBA_EXPERT\. Veto anything/, "#2 kept the hand-tuned text it ran");
  assert.equal(unchanged.playbookSource, "reset");
});

test("restore runs an archived playbook again, as a new one with a clean record", async () => {
  const cur = await row("expert-nba"); // playbook 3 (built-in text)
  assert.equal(await restorePlaybook(cur, 99), "missing");
  assert.equal(await restorePlaybook(cur, 3), "missing", "the one running now can't be 'restored'");
  assert.equal(await restorePlaybook(cur, 2), "ok");
  const now2 = await row("expert-nba");
  assert.equal(now2.playbookNo, 4);
  assert.equal(now2.playbookSource, "restore");
  assert.match(now2.prompt, /^You are NBA_EXPERT\. Veto anything/);
  assert.equal(now2.wins + now2.losses, 0);
  assert.match(now2.playbookNote, /Restored playbook #2/);
});

// ---------------------------------------------------------------------------
test("a result is credited to the playbook the pick was released under — not to whatever is running when it is graded", async () => {
  // QUANT moves to playbook 2 (a reset), so playbook 1 is archived.
  assert.equal(await resetAgentPlaybook(await row("scout-quant")), true);
  await patch("scout-quant", { rating: 1500 });
  const [a1] = await history("scout-quant");
  assert.equal(a1.no, 1);

  await settleAgentRatings([
    // released under QUANT's playbook 2 (the current one), and the sport reviewer's playbook 4
    { agents: ["QUANT", "NBA_EXPERT"], outcome: "win", modelProb: 0.6, confidence: 60, odds: -110, playbooks: { QUANT: 2, NBA_EXPERT: 4 } },
    // released under playbook 1, graded after the switch → the archive, never the new record
    { agents: ["QUANT"], outcome: "loss", modelProb: 0.55, confidence: 55, odds: 150, playbooks: { QUANT: 1 } },
    // a pick from before playbooks existed has no stamp → it can only have been playbook 1
    { agents: ["QUANT"], outcome: "win", modelProb: 0.55, confidence: 55, odds: -110, playbooks: null },
    { agents: ["QUANT"], outcome: "win", modelProb: 0.55, confidence: 55, odds: -110 },
    // current playbook: a push and a void
    { agents: ["QUANT"], outcome: "push", modelProb: 0.55, confidence: 55, odds: -110, playbooks: { QUANT: 2 } },
    { agents: ["QUANT"], outcome: "void", modelProb: 0.55, confidence: 55, odds: -110, playbooks: { QUANT: 2 } },
    // not a result at all
    { agents: ["QUANT"], outcome: "pending", modelProb: 0.55, confidence: 55, odds: -110, playbooks: { QUANT: 2 } },
  ]);

  const q = await row("scout-quant");
  assert.deepEqual([q.wins, q.losses, q.pushes, q.voids], [1, 0, 1, 1], "the live record holds only what the CURRENT playbook earned");
  assert.ok(Math.abs(q.expWins - breakEven(-110)) < 1e-6, "expected wins count graded wins/losses only (not the push or the void)");
  assert.ok(Math.abs(q.rating - (1500 + 28 * (1 - 0.6) * 0.28 + 28 * (0.5 - 0.55) * 0.28)) < 0.06, `rating moved by the win and the push only, not the void or the archived picks: ${q.rating}`);

  const [h] = await history("scout-quant");
  assert.deepEqual([h.wins, h.losses, h.pushes, h.voids], [2, 1, 0, 0], "late results landed on playbook 1");
  assert.ok(Math.abs(h.expWins - (breakEven(150) + 2 * breakEven(-110))) < 1e-6);

  const nba = await row("expert-nba");
  assert.deepEqual([nba.wins, nba.losses], [1, 0], "the reviewer's current playbook #4 got its win");
});

test("a result for a playbook whose archive no longer exists is dropped, never guessed onto another one", async () => {
  const before2 = await row("scout-quant");
  await settleAgentRatings([{ agents: ["QUANT"], outcome: "win", modelProb: 0.6, confidence: 60, odds: -110, playbooks: { QUANT: -5 } }]);
  // -5 is older than the current playbook but has no archive → nothing is credited anywhere
  const after2 = await row("scout-quant");
  assert.deepEqual([after2.wins, after2.rating], [before2.wins, before2.rating]);
  assert.deepEqual((await history("scout-quant")).map((h) => h.wins), [2]);
});

test("voids are counted on the record (so the card shows them) and never move the rating", async () => {
  const c0 = await row("council-commissioner");
  await settleAgentRatings([
    { agents: ["COMMISSIONER"], outcome: "void", modelProb: 0.58, confidence: 58, odds: -110, playbooks: { COMMISSIONER: 1 } },
    { agents: ["COMMISSIONER"], outcome: "void", modelProb: 0.58, confidence: 58, odds: -110, playbooks: { COMMISSIONER: 1 } },
  ]);
  const c1 = await row("council-commissioner");
  assert.equal(c1.voids - c0.voids, 2);
  assert.equal(c1.rating, c0.rating);
  assert.equal(c1.wins + c1.losses, 0);
});

// ---------------------------------------------------------------------------
test("a slacking agent moves up exactly one rung; the new playbook starts clean and is judged on its own evidence", async () => {
  // NBA_EXPERT is on playbook 4 (restored hand-tuned text). Make it clearly slacking: 12-28 against 22 expected, 10 days old.
  await setRecord("expert-nba", 12, 40, 10);
  const moved = await reviewPlaybooks(NOW);
  assert.deepEqual(moved.map((m) => m.codename), ["NBA_EXPERT"], "no other agent has the evidence");
  assert.equal(moved[0].step, 1);
  assert.equal(moved[0].steps, 3);
  assert.deepEqual([moved[0].from, moved[0].to], [4, 5]);

  const nba = await row("expert-nba");
  assert.equal(nba.playbookNo, 5);
  assert.equal(nba.ladderStep, 1);
  assert.deepEqual(nba.params, { evSurcharge: 0.003 });
  assert.equal(nba.playbookSource, "auto");
  assert.match(nba.playbookNote, /Automatic upgrade — step 1 of 3: Trim earlier/);
  assert.deepEqual([nba.wins, nba.losses, nba.pushes, nba.voids, nba.expWins, nba.rating], [0, 0, 0, 0, 0, 1500], "clean slate");
  assert.match(nba.prompt, /^You are NBA_EXPERT\. Veto anything/, "the owner's own words survive…");
  assert.equal(nba.prompt.split("\n").filter((l) => l.startsWith("STANCE — ")).length, 1, "…and exactly one stance line was added");
  assert.match(nba.prompt, /STANCE — trim earlier/);
  assert.match(nba.improvements.at(-1)!.detail, /12-28 vs 22 expected/, "the log says WHY, with the numbers");

  const hs = await history("expert-nba");
  const last = hs.at(-1)!;
  assert.equal(last.no, 4);
  assert.deepEqual([last.wins, last.losses], [12, 28], "the slacking playbook's record is preserved");

  assert.deepEqual(await reviewPlaybooks(NOW), [], "an immediate second look changes nothing: the new playbook has no bets");
  assert.deepEqual(knobsFrom(await listAgents(HOUSE)).surcharge, { NBA_EXPERT: 0.003 }, "…and the engine now reads the stricter setting");
});

test("rung by rung to the top, then it stops and waits for the owner", async () => {
  for (const [step, sur] of [[2, 0.006], [3, 0.01]] as const) {
    await setRecord("expert-nba", 12, 40, 8);
    const moved = await reviewPlaybooks(NOW);
    assert.equal(moved.length, 1);
    assert.equal(moved[0].step, step);
    const nba = await row("expert-nba");
    assert.equal(nba.ladderStep, step);
    assert.deepEqual(nba.params, { evSurcharge: sur });
    assert.equal(nba.prompt.split("\n").filter((l) => l.startsWith("STANCE — ")).length, 1, "stances replace each other, never pile up");
  }
  await setRecord("expert-nba", 12, 40, 30);
  assert.deepEqual(await reviewPlaybooks(NOW), [], "top of the ladder: nothing left to do automatically");
  assert.equal((await row("expert-nba")).ladderStep, 3);
});

test("a deterministic agent's step rewrites its spec from the new settings", async () => {
  await setRecord("scout-medic", 10, 40, 9);
  const moved = await reviewPlaybooks(NOW);
  assert.deepEqual(moved.map((m) => m.codename), ["MEDIC"]);
  const m = await row("scout-medic");
  assert.deepEqual(m.params, { tilt: 0.04 });
  assert.match(m.prompt, /at least 4% of one standard deviation/);
  assert.match(m.prompt, /step 1 of 3/);
  assert.equal(knobsFrom(await listAgents(HOUSE)).tilt.MEDIC, 0.04);
});

test("nothing happens unless ALL the conditions hold", async () => {
  const k = "scout-chrono";
  const stays = async (why: string): Promise<void> => {
    assert.deepEqual(await reviewPlaybooks(NOW), [], why);
    const c = await row(k);
    assert.equal(c.playbookNo, 1, why);
    assert.equal(c.ladderStep, 0, why);
  };
  await setRecord(k, 22, 40, 30);
  await stays("on track");
  await setRecord(k, 11, 30, 30);
  await stays("a bad run, but only 30 graded");
  await setRecord(k, 12, 40, 3);
  await stays("slacking, but the playbook is 3 days old");
  await setRecord(k, 12, 40, 30);
  process.env.PLAYBOOK_AUTO = "off";
  try {
    await stays("automatic upgrades switched off");
    const view = (await playbookReport([await row(k)]))[k];
    assert.equal(view.autoUpgrades, false);
    assert.equal(view.standing.status, "slacking", "…it is still reported honestly");
  } finally {
    delete process.env.PLAYBOOK_AUTO;
  }
  await patch(k, { wins: 0, losses: 0, expWins: 0, expVar: 0 });
});

test("graded bets are what is judged: pushes and voids never make an agent look worse", async () => {
  const k = "scout-sharp";
  await patch(k, { wins: 22, losses: 18, pushes: 40, voids: 40, expWins: 22, expVar: 9.9, playbookStartedAt: daysBefore(30) });
  assert.deepEqual(await reviewPlaybooks(NOW), []);
  const view = (await playbookReport([await row(k)]))[k];
  assert.equal(view.standing.graded, 40);
  assert.equal(view.record.winPct, 55);
  assert.equal(view.record.voids, 40);
  await patch(k, { wins: 0, losses: 0, pushes: 0, voids: 0, expWins: 0, expVar: 0 });
});

// ---------------------------------------------------------------------------
test("the report: current playbook, record, standing, what comes next, and every earlier playbook (newest first)", async () => {
  const all = await listAgents(HOUSE);
  const report = await playbookReport(all);
  assert.equal(Object.keys(report).length, 17);

  const nba = report[(await row("expert-nba")).id];
  assert.equal(nba.kind, "reviewer");
  assert.equal(nba.no, 7);
  assert.equal(nba.step, 3);
  assert.equal(nba.steps, 3);
  assert.equal(nba.rungLabel, DEF_BY_CODENAME.get("NBA_EXPERT")!.ladder[2].label);
  assert.equal(nba.next, null, "nothing above the top rung");
  assert.equal(nba.source, "auto");
  assert.deepEqual(nba.history.map((h) => h.no), [6, 5, 4, 3, 2, 1], "every earlier playbook, newest first, never the current one");
  assert.ok(nba.history.every((h) => h.endedAt), "all finished");
  assert.deepEqual(nba.history.map((h) => h.source), ["auto", "auto", "restore", "reset", "handtune", "builtin"]);
  assert.equal(nba.history.find((h) => h.no === 4)!.wins, 12);
  assert.equal(nba.history.find((h) => h.no === 4)!.standing.status, "slacking", "how that playbook ended");

  const quant = report[(await row("scout-quant")).id];
  assert.equal(quant.kind, "deterministic");
  assert.equal(quant.next!.label, DEF_BY_CODENAME.get("QUANT")!.ladder[0].label);
  assert.equal(quant.rungLabel, "Built-in settings");
  assert.equal(quant.standing.status, "new");
  assert.equal(quant.autoUpgrades, true);
  assert.equal(quant.record.voids, 1);
});

test("the roster is still exactly the 17 agents, with no duplicate playbook rows", async () => {
  assert.equal((await listAgents(HOUSE)).length, AGENT_DEFS.length);
  const rows = await db.select().from(agentPlaybooks);
  const keys = rows.map((r) => `${r.ownerId}|${r.agentKey}|${r.no}`);
  assert.equal(new Set(keys).size, keys.length);
});
