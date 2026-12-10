import { test, before } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { sql } from "drizzle-orm";
import { LEGACY_DDL } from "./legacy-schema";

const client = new PGlite();
const pg = drizzle(client);
(globalThis as unknown as { __arenaNextJsPostgresqlDb: unknown }).__arenaNextJsPostgresqlDb = pg;

const rows = async (q: string): Promise<Record<string, unknown>[]> =>
  (await pg.execute(sql.raw(q))).rows as Record<string, unknown>[];

before(async () => {
  // A database exactly as a deployed v4 app left it…
  for (const ddl of LEGACY_DDL) await pg.execute(sql.raw(ddl));
  // …with real-looking data in it.
  await pg.execute(sql.raw(`INSERT INTO runs (owner_id, slate_date, sports, status, mode) VALUES ('house', '2026-10-10', '["ncaaf"]'::jsonb, 'completed', 'heuristic')`));
  await pg.execute(sql.raw(`INSERT INTO predictions
    (owner_id, dedupe_key, run_id, sort_order, slate_date, sport, event_id, matchup, category, pick, line_label, odds, units, confidence, edge, outcome, final_score, grade, agents)
    VALUES ('house', 'legacy-key-1', 1, 0, '2026-10-10', 'ncaaf', 'E1', 'AAA @ BBB', 'spread', 'BBB -3.5', 'spread -3.5', -110, 1.5, 64, 6.2, 'win', 'AAA 20 — BBB 31', '{"side":"home","line":-3.5}'::jsonb, '["QUANT","MEDIC","STRATEGA","CONTRARIAN","COMMISSIONER","RISK","HISTORIAN"]'::jsonb)`));
  // legacy agents incl. the retired MATCHUP scout and a drifted, self-rewritten prompt
  const legacyAgent = (id: string, code: string, layer: string, order: number, prompt: string, w = 40, l = 38) =>
    `INSERT INTO agents (id, owner_id, agent_key, codename, layer, sort_order, title, job, prompt, model, rating, wins, losses, pushes, improvements)
     VALUES ('${id}', 'house', '${id}', '${code}', '${layer}', ${order}, 'T', 'J', '${prompt}', 'heuristic-core', 1488.5, ${w}, ${l}, 2, '[]'::jsonb)`;
  await pg.execute(sql.raw(legacyAgent("scout-quant", "QUANT", "scout", 1, "You are QUANT. SELF-CORRECTION LOG: raise edge thresholds...")));
  await pg.execute(sql.raw(legacyAgent("scout-matchup", "MATCHUP", "scout", 5, "You are MATCHUP.")));
  await pg.execute(sql.raw(legacyAgent("council-risk", "RISK", "council", 17, "You are RISK.")));
});

test("the legacy database really lacks the v5 columns (so the test means something)", async () => {
  const cols = await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='predictions'`);
  const names = cols.map((c) => c.column_name);
  assert.ok(!names.includes("model_prob"));
  assert.ok(!names.includes("engine_version"));
  const t = await rows(`SELECT table_name FROM information_schema.tables WHERE table_name='user_bets'`);
  assert.equal(t.length, 0);
  assert.equal((await rows(`SELECT 1 FROM information_schema.tables WHERE table_name='forecasts'`)).length, 0, "no forecasts table before the upgrade");
});

test("ensureSchema upgrades a v4 database in place, keeping every legacy row", async () => {
  const { ensureSchema } = await import("../src/lib/schema");
  await ensureSchema();
  await ensureSchema(); // idempotent

  const names = (await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='predictions'`)).map((c) => c.column_name);
  for (const c of ["model_prob", "market_prob", "price_source", "min_price", "engine_version"]) assert.ok(names.includes(c), c);
  assert.ok((await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='runs'`)).some((c) => c.column_name === "discipline"));
  assert.ok((await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='agents'`)).some((c) => c.column_name === "prompt_version"));
  assert.equal((await rows(`SELECT 1 FROM information_schema.tables WHERE table_name='user_bets'`)).length, 1);
  assert.equal((await rows(`SELECT 1 FROM information_schema.tables WHERE table_name='forecasts'`)).length, 1, "the forecasts table is created");
  assert.equal((await rows(`SELECT 1 FROM information_schema.tables WHERE table_name='pregame_odds_snapshots'`)).length, 1, "full pregame market snapshots table is created");
  assert.equal((await rows(`SELECT 1 FROM information_schema.tables WHERE table_name='shadow_evaluations'`)).length, 1, "counterfactual shadow table is created");
  const shadowColumns = (await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='shadow_evaluations'`)).map((r) => r.column_name);
  for (const column of ["run_id", "experiment", "variant", "agent", "candidate_key", "category", "pick", "odds", "price_source", "model_prob", "model_prob_before", "model_prob_after", "market_prob", "shadow_units", "grade", "applied", "actual_released", "outcome", "final_score", "graded_at", "created_at"]) assert.ok(shadowColumns.includes(column), `shadow_evaluations.${column}`);
  for (const index of ["shadow_evaluations_identity_idx", "shadow_evaluations_pending_idx", "shadow_evaluations_run_idx"]) assert.equal((await rows(`SELECT 1 FROM pg_indexes WHERE indexname='${index}'`)).length, 1, index);
  const oddsColumns = (await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='pregame_odds_snapshots'`)).map((r) => r.column_name);
  for (const column of ["slate_date", "sport", "event_id", "odds", "captured_at"]) assert.ok(oddsColumns.includes(column), `pregame_odds_snapshots.${column}`);

  // legacy prediction survived, flagged as a v4 book-priced pick
  const [p] = await rows(`SELECT pick, outcome, engine_version, price_source, model_prob, min_price, confidence FROM predictions WHERE dedupe_key='legacy-key-1'`);
  assert.equal(p.pick, "BBB -3.5");
  assert.equal(p.outcome, "win");
  assert.equal(p.engine_version, 4);
  assert.equal(p.price_source, "book");
  assert.equal(p.model_prob, null);
  assert.equal(p.min_price, null);
  assert.equal(p.confidence, 64);
  // legacy run defaults to a standard discipline
  assert.equal((await rows(`SELECT discipline FROM runs LIMIT 1`))[0].discipline, "standard");
});

test("agents: playbooks upgrade, the retired scout is removed, history is archived not lost", async () => {
  const { ensureAgentsSeeded, AGENT_DEFS, PROMPT_VERSION } = await import("../src/lib/agents");
  await ensureAgentsSeeded("house");
  await ensureAgentsSeeded("house"); // idempotent: no duplicate log entries

  const all = await rows(`SELECT agent_key, codename, prompt, prompt_version, rating, wins, losses, improvements FROM agents WHERE owner_id='house'`);
  assert.equal(all.length, AGENT_DEFS.length, "exactly the 17 current agents");
  assert.ok(!all.some((a) => a.agent_key === "scout-matchup"), "retired agent removed");

  const quant = all.find((a) => a.agent_key === "scout-quant")!;
  assert.equal(quant.prompt_version, PROMPT_VERSION);
  assert.ok(!(quant.prompt as string).includes("SELF-CORRECTION"), "drifted prompt replaced");
  assert.match(quant.prompt as string, /market-anchored/i);
  assert.equal(quant.rating, 1500, "fresh slate for the new engine");
  assert.equal(quant.wins, 0);
  const log = quant.improvements as { reason: string; detail: string }[];
  assert.equal(log.length, 1, "archived exactly once");
  assert.match(log[0].reason, new RegExp(`upgraded to v${PROMPT_VERSION}`));
  assert.match(log[0].detail, /40W–38L/, "the old record is preserved in the log");
  assert.match(log[0].detail, /SELF-CORRECTION LOG/, "the replaced prompt is preserved in the log");
});

test("playbooks: a v5 database gains the playbook columns and table, and the old record is ARCHIVED as playbook 1, not wiped", async () => {
  const cols = (t: string) => rows(`SELECT column_name FROM information_schema.columns WHERE table_name='${t}'`).then((r) => r.map((c) => c.column_name));
  for (const c of ["voids", "playbook_no", "playbook_started_at", "playbook_source", "playbook_note", "ladder_step", "params", "exp_wins", "exp_var"]) {
    assert.ok((await cols("agents")).includes(c), `agents.${c}`);
  }
  assert.ok((await cols("predictions")).includes("playbooks"), "predictions.playbooks");
  for (const c of ["owner_id", "agent_key", "no", "source", "note", "prompt", "params", "ladder_step", "started_at", "ended_at", "wins", "losses", "pushes", "voids", "exp_wins", "exp_var", "rating_end"]) {
    assert.ok((await cols("agent_playbooks")).includes(c), `agent_playbooks.${c}`);
  }
  assert.equal((await rows(`SELECT 1 FROM pg_indexes WHERE indexname='agent_playbooks_owner_key_no_idx'`)).length, 1);

  // the legacy pick has no stamp: that means "playbook 1"
  assert.deepEqual((await rows(`SELECT playbooks FROM predictions WHERE dedupe_key='legacy-key-1'`))[0].playbooks, {});

  // QUANT's v4/v5 record (40W–38L–2P, with a drifted prompt) is preserved as playbook 1, and a new playbook 2 started at 0-0
  const [now] = await rows(`SELECT playbook_no, playbook_source, playbook_note, wins, losses, pushes, voids, ladder_step, params FROM agents WHERE agent_key='scout-quant'`);
  assert.equal(now.playbook_no, 2);
  assert.equal(now.playbook_source, "builtin");
  assert.match(now.playbook_note as string, /Playbook upgraded to v/);
  assert.deepEqual([now.wins, now.losses, now.pushes, now.voids, now.ladder_step], [0, 0, 0, 0, 0]);
  assert.deepEqual(now.params, {});
  const archived = await rows(`SELECT no, wins, losses, pushes, voids, prompt, rating_end, ended_at FROM agent_playbooks WHERE agent_key='scout-quant' AND owner_id='house'`);
  assert.equal(archived.length, 1, "archived once — and ensureAgentsSeeded ran twice");
  assert.equal(archived[0].no, 1);
  assert.deepEqual([archived[0].wins, archived[0].losses, archived[0].pushes], [40, 38, 2]);
  assert.match(archived[0].prompt as string, /SELF-CORRECTION LOG/, "the drifted prompt it ran is kept verbatim");
  assert.equal(archived[0].rating_end, 1488.5);
  assert.ok(archived[0].ended_at);
  // every outdated agent got the same treatment, and nothing was invented for the retired scout
  assert.equal((await rows(`SELECT 1 FROM agent_playbooks WHERE agent_key='scout-matchup'`)).length, 0);
  assert.equal((await rows(`SELECT 1 FROM agent_playbooks WHERE agent_key='council-risk'`)).length, 1);

  // …and a pick released before playbooks existed is credited to playbook 1, i.e. the archive, when it is finally graded
  const { settleAgentRatings } = await import("../src/lib/agents");
  await settleAgentRatings([{ agents: ["QUANT"], outcome: "win", modelProb: 0.6, confidence: 60, odds: -110, playbooks: {} }]);
  const [after] = await rows(`SELECT wins FROM agents WHERE agent_key='scout-quant'`);
  assert.equal(after.wins, 0, "the new playbook's record is untouched by a pre-playbook pick");
  assert.equal((await rows(`SELECT wins FROM agent_playbooks WHERE agent_key='scout-quant'`))[0].wins, 41, "the archive took the late result");
});

test("full pregame odds snapshots are writable and preserve every market in JSONB", async () => {
  const { db } = await import("../src/db");
  const { pregameOddsSnapshots } = await import("../src/db/schema");
  const quote = {
    provider: "Test Book", details: "AAA -2.5", homeSpread: -2.5,
    homeSpreadOdds: -110, awaySpreadOdds: -110, homeML: -145, awayML: 125,
    overUnder: 218.5, overOdds: -105, underOdds: -115,
    homeTeamTotal: 110.5, awayTeamTotal: 108, teamTotalsDerived: false,
  };
  await db.insert(pregameOddsSnapshots).values({
    slateDate: "2026-12-09", sport: "nba", eventId: "SNAP-1", matchup: "BBB @ AAA",
    startTime: new Date("2026-12-09T23:00:00.000Z"), odds: quote,
  });
  const [saved] = await db.select().from(pregameOddsSnapshots);
  assert.deepEqual(saved.odds, quote);
  assert.equal(saved.odds.homeSpread, -2.5);
  assert.equal(saved.odds.overUnder, 218.5);
  assert.equal(saved.odds.homeTeamTotal, 110.5);
});

test("the pre-existing prediction is still readable through the app's own schema", async () => {
  const { db } = await import("../src/db");
  const { predictions } = await import("../src/db/schema");
  const all = await db.select().from(predictions);
  assert.equal(all.length, 1);
  assert.equal(all[0].engineVersion, 4);
  assert.equal(all[0].modelProb, null);
  assert.deepEqual(all[0].agents.slice(0, 2), ["QUANT", "MEDIC"]);
});

test("forecasts: created on upgrade, one row per game, readable through the app's own schema", async () => {
  const { db } = await import("../src/db");
  const { forecasts } = await import("../src/db/schema");
  const cols = (await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='forecasts'`)).map((c) => c.column_name);
  for (const c of ["slate_date", "sport", "event_id", "matchup", "start_time", "pick", "side", "p_model", "p_market", "home_ml", "away_ml", "odds_provider", "note", "run_id", "engine_version", "outcome", "final_score", "graded_at", "created_at", "updated_at"]) assert.ok(cols.includes(c), c);
  assert.equal((await rows(`SELECT 1 FROM pg_indexes WHERE indexname='forecasts_game_idx'`)).length, 1);
  assert.equal((await rows(`SELECT 1 FROM pg_indexes WHERE indexname='forecasts_pending_idx'`)).length, 1);

  const row = { slateDate: "2026-11-24", sport: "nba", eventId: "E9", matchup: "AAA @ BBB", startTime: new Date("2026-11-24T23:00:00Z"), pick: "BBB", side: "home", pModel: 0.62, pMarket: null, homeMl: -135, awayMl: 115, oddsProvider: "ESPN BET" };
  await db.insert(forecasts).values(row);
  const [back] = await db.select().from(forecasts);
  assert.equal(back.pModel, 0.62);
  assert.equal(back.pMarket, null, "no market number is stored as null, not as a guess");
  assert.equal(back.homeMl, -135);
  assert.equal(back.awayMl, 115);
  assert.equal(back.oddsProvider, "ESPN BET");
  assert.equal(back.outcome, "pending");
  assert.equal(back.engineVersion, 5);
  assert.equal(back.note, "");
  await assert.rejects(() => db.insert(forecasts).values(row), "one forecast per game");
});


test("shadow evaluations are readable as no-stake counterfactuals and cannot duplicate within one run", async () => {
  const { db } = await import("../src/db");
  const { shadowEvaluations } = await import("../src/db/schema");
  const row = {
    runId: 1,
    slateDate: "2026-10-10",
    sport: "ncaaf",
    eventId: "SHADOW-1",
    matchup: "AAA @ BBB",
    startTime: new Date("2026-10-10T18:00:00Z"),
    experiment: "discipline",
    variant: "standard",
    agent: "",
    candidateKey: "shadow-identity-1",
    category: "moneyline",
    pick: "BBB",
    lineLabel: "moneyline",
    odds: -110,
    priceSource: "book",
    modelProb: 0.61,
    modelProbBefore: null,
    modelProbAfter: null,
    marketProb: 0.56,
    pPush: 0,
    shadowUnits: 0.75,
    grade: { side: "home", line: null },
    applied: 1,
    actualReleased: 0,
  };
  const shadowCols = (await rows(`SELECT column_name FROM information_schema.columns WHERE table_name='shadow_evaluations'`)).map((c) => c.column_name);
  assert.ok(shadowCols.includes("pre_review_selected"), "reviewer counterfactuals retain whether a vetoed candidate was initially selected");
  await db.insert(shadowEvaluations).values(row).onConflictDoNothing();
  await db.insert(shadowEvaluations).values(row).onConflictDoNothing();
  const saved = await db.select().from(shadowEvaluations);
  assert.equal(saved.length, 1, "idempotent identity index prevents a duplicate shadow observation");
  assert.equal(saved[0].shadowUnits, 0.75);
  assert.equal(saved[0].outcome, "pending");
  assert.equal(saved[0].actualReleased, 0);
  assert.equal(saved[0].preReviewSelected, 0);
});
