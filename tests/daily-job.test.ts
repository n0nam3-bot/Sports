import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { and, asc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
(globalThis as unknown as Record<string, unknown>).__arenaNextJsPostgresqlDb = drizzle(new PGlite());

import { installFakeEspn, newState, type FakeState } from "./fake-espn";
import { db } from "../src/db";
import { agents, forecasts, predictions, runs, userBets } from "../src/db/schema";
import { ensureSchema } from "../src/lib/schema";
import { clearSlateCache, runPipeline } from "../src/lib/engine";
import { dailyDates, etDate, runDailyJob } from "../src/lib/daily";

const OWNER = "wtestowner0001";
const D = etDate(new Date());
const SECRET = "s3cret-value-for-tests";
let state: FakeState;
let restore: () => void;
before(async () => {
  state = newState(D);
  restore = installFakeEspn(state);
  await ensureSchema();
});
after(() => restore());
afterEach(() => {
  delete process.env.CRON_SECRET;
  delete process.env.ADMIN_OWNER_ID;
  state.phase = "pre";
  clearSlateCache();
});

const wipe = async () => {
  await db.delete(userBets);
  await db.delete(predictions);
  await db.delete(forecasts);
  await db.delete(runs);
  state.phase = "pre";
  clearSlateCache();
};

test("dailyDates: today and tomorrow in Eastern time — added as calendar days, so daylight saving cannot repeat or skip a date", () => {
  assert.deepEqual(dailyDates(new Date("2026-11-27T15:00:00Z")), ["2026-11-27", "2026-11-28"]);
  assert.deepEqual(dailyDates(new Date("2026-11-27T03:00:00Z")), ["2026-11-26", "2026-11-27"], "03:00Z is still the evening of the 26th in New York");
  // The two instants below are where 24-hour steps really go wrong (verified by breaking the code on purpose):
  // 00:30 on the 25-hour day daylight saving ends — +24h is still the 1st at 23:30, so the 1st would be repeated…
  assert.deepEqual(dailyDates(new Date("2026-11-01T04:30:00Z")), ["2026-11-01", "2026-11-02"], "the 25-hour day: the 1st must not repeat");
  // …and 23:30 the evening before the 23-hour day it starts — +24h lands on the 9th, so the 8th would be skipped.
  assert.deepEqual(dailyDates(new Date("2026-03-08T04:30:00Z")), ["2026-03-07", "2026-03-08"], "before the 23-hour day: the 8th must not be skipped");
  assert.deepEqual(dailyDates(new Date("2026-03-08T04:30:00Z"), 3), ["2026-03-07", "2026-03-08", "2026-03-09"]);
  assert.deepEqual(dailyDates(new Date("2026-12-31T15:00:00Z")), ["2026-12-31", "2027-01-01"], "across a year end");
  assert.deepEqual(dailyDates(new Date("2026-11-27T15:00:00Z"), 1), ["2026-11-27"]);
  assert.equal(dailyDates(new Date("2026-11-27T15:00:00Z"), 99).length, 3, "capped at three days");
  assert.deepEqual(dailyDates(new Date("2026-11-27T15:00:00Z"), 0), ["2026-11-27"], "at least today");
});

test("the endpoint refuses everything until CRON_SECRET is set, and then only the exact bearer token gets in", async () => {
  await wipe();
  const { GET, POST } = await import("../src/app/api/cron/daily/route");
  const req = (method: "GET" | "POST", auth?: string) =>
    new NextRequest("http://x/api/cron/daily?sports=nba&days=1&grade=0", { method, headers: auth ? { authorization: auth } : {} });

  delete process.env.CRON_SECRET;
  assert.equal((await GET(req("GET", "Bearer anything"))).status, 503, "fail closed: with no secret configured nothing is allowed");
  assert.equal((await POST(req("POST"))).status, 503);
  assert.equal((await POST(req("POST", `Bearer ${SECRET}`))).status, 503, "even the would-be secret does nothing while it is unset");

  process.env.CRON_SECRET = SECRET;
  assert.equal((await GET(req("GET"))).status, 401, "no header");
  assert.equal((await GET(req("GET", "Bearer nope"))).status, 401);
  assert.equal((await GET(req("GET", `Bearer ${SECRET}-`))).status, 401, "a near miss");
  assert.equal((await GET(req("GET", SECRET))).status, 401, "without the Bearer prefix");
  assert.equal((await GET(req("GET", `Bearer ${SECRET.toUpperCase()}`))).status, 401, "case matters");
  assert.equal((await GET(req("GET", "Bearer "))).status, 401, "an empty token");
  assert.equal((await db.select().from(forecasts)).length, 0, "none of the refusals ran anything");

  const ok = await GET(req("GET", `Bearer ${SECRET}`));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  const body = (await ok.json()) as { ok: boolean; dates: string[]; slates: { sports: string[] }[]; graded: unknown; forecastsStored: number };
  assert.equal(body.ok, true);
  assert.equal(body.dates.length, 1, "?days=1 narrows it to today");
  assert.deepEqual(body.slates.map((s) => s.sports), [["nba"]], "?sports=nba narrows it to one sport");
  assert.equal(body.graded, null, "?grade=0 skips grading");
  assert.equal(body.forecastsStored, 2);
  assert.equal((await POST(req("POST", `Bearer ${SECRET}`))).status, 200, "POST works too, for schedulers that cannot send GET");
});

test("the app's admin can run it by hand from a phone — and only the admin, through either door", async () => {
  await wipe();
  const { POST } = await import("../src/app/api/cron/daily/route");
  const ADMIN = "wadminworkspace0000000001";
  const OTHER = "wsomeoneelse000000000001";
  const req = (owner?: string, auth?: string) =>
    new NextRequest("http://x/api/cron/daily?sports=nba&days=1&grade=0", {
      method: "POST",
      headers: { ...(owner ? { "x-neonslip-owner": owner } : {}), ...(auth ? { authorization: auth } : {}) },
    });

  assert.equal((await POST(req(ADMIN))).status, 503, "nothing configured: an owner-looking header opens nothing");

  process.env.ADMIN_OWNER_ID = ADMIN;
  assert.equal((await POST(req())).status, 401, "no identity");
  assert.equal((await POST(req(OTHER))).status, 401, "another workspace");
  assert.equal((await POST(req("house"))).status, 401, "the shared house id is not admin");
  assert.equal((await POST(req(undefined, `Bearer ${SECRET}`))).status, 401, "a bearer token means nothing while CRON_SECRET is unset");
  assert.equal((await db.select().from(forecasts)).length, 0, "none of the refusals ran anything");

  const ok = await POST(req(ADMIN));
  assert.equal(ok.status, 200);
  assert.equal(((await ok.json()) as { forecastsStored: number }).forecastsStored, 2);

  // both doors configured: each works for its own holder, and neither opens for the other's mistake
  process.env.CRON_SECRET = SECRET;
  assert.equal((await POST(req(undefined, `Bearer ${SECRET}`))).status, 200, "the scheduler's token still works");
  assert.equal((await POST(req(ADMIN))).status, 200, "and so does the admin");
  assert.equal((await POST(req(OTHER, "Bearer nope"))).status, 401);
});

test("the daily job records forecasts and NOTHING else: no run, no pick, no ledger row", async () => {
  await wipe();
  const res = await runDailyJob({ dates: [D], grade: false });
  assert.equal(res.ok, true);
  assert.equal(res.graded, null);

  const rows = await db.select().from(forecasts).orderBy(asc(forecasts.eventId));
  assert.equal(rows.length, 5, "2 NBA + 2 UFC + 1 DWCS — the same five a full run forecasts");
  assert.equal(res.forecastsStored, 5);
  assert.equal((await db.select().from(runs)).length, 0, "no run was created");
  assert.equal((await db.select().from(predictions)).length, 0, "no pick was released — a scheduled job must never change the track record");
  for (const r of rows) {
    assert.equal(r.runId, null, "not tied to any run");
    assert.equal(r.outcome, "pending");
    assert.ok(r.pModel >= 0.5 && r.pModel < 1);
  }

  const by = Object.fromEntries(res.slates.map((s) => [s.sports.join("+"), s]));
  assert.equal(by["nba"].forecasts, 2, "the third NBA game has no readable injury report, so it is passed");
  assert.ok(by["nba"].games >= 3);
  assert.equal(by["ufc+dwcs"].forecasts, 3, "UFC and DWCS are loaded together — they share one ESPN card feed");
  assert.equal(by["nhl"].games, 0, "a quiet sport is loaded and costs nothing");
  assert.equal(res.skipped.length, 0);
  assert.deepEqual(res.warnings, [], "a normal day raises no alarm");
});

test("the daily job and a full run write the SAME forecast numbers — one scout, one number", async () => {
  await wipe();
  await runDailyJob({ dates: [D], grade: false });
  const fromJob = await db.select().from(forecasts).orderBy(asc(forecasts.eventId));

  const [r] = await db.insert(runs).values({ ownerId: OWNER, slateDate: D, sports: ["nba", "ufc", "dwcs"], markets: [], discipline: "standard", status: "running" }).returning();
  await runPipeline(r.id, {}, OWNER, false);
  const fromRun = await db.select().from(forecasts).orderBy(asc(forecasts.eventId));

  assert.equal(fromRun.length, fromJob.length, "same games, updated in place");
  for (const [i, f] of fromJob.entries()) {
    assert.equal(fromRun[i].id, f.id);
    assert.equal(fromRun[i].pModel, f.pModel);
    assert.equal(fromRun[i].pMarket, f.pMarket);
    assert.equal(fromRun[i].pick, f.pick);
    assert.equal(fromRun[i].runId, r.id, "the manual run took the row over");
  }
});

test("running the job twice never duplicates a forecast", async () => {
  await wipe();
  await runDailyJob({ dates: [D], grade: false });
  const first = await db.select().from(forecasts).orderBy(asc(forecasts.id));
  clearSlateCache();
  await runDailyJob({ dates: [D], grade: false });
  const second = await db.select().from(forecasts).orderBy(asc(forecasts.id));
  assert.deepEqual(second.map((f) => f.id), first.map((f) => f.id));
  assert.ok(second.every((f, i) => f.updatedAt.getTime() >= first[i].updatedAt.getTime()), "only the timestamp moves");
});

test("it grades what has finished — forecasts and bets — and grade:false leaves everything alone", async () => {
  await wipe();
  const [r] = await db.insert(runs).values({ ownerId: OWNER, slateDate: D, sports: ["nba", "ufc", "dwcs"], markets: [], discipline: "standard", status: "running" }).returning();
  await runPipeline(r.id, {}, OWNER, false);
  assert.equal((await db.select().from(forecasts)).length, 5);
  assert.ok((await db.select().from(predictions)).length > 0);
  // every game ends, 4 hours ago (fake kick-offs are fixed clock times, so move them: the test must not depend on the time of day)
  const past = new Date(Date.now() - 4 * 3600_000);
  await db.update(forecasts).set({ startTime: past });
  await db.update(predictions).set({ startTime: past });
  state.phase = "final";
  clearSlateCache();

  const skipped = await runDailyJob({ dates: [D], grade: false });
  assert.equal(skipped.graded, null);
  assert.equal((await db.select().from(forecasts)).filter((f) => f.outcome === "pending").length, 5, "grade:false grades nothing");

  const res = await runDailyJob({ dates: [D] });
  assert.ok(res.graded, "grading ran");
  assert.equal(res.graded.forecasts?.graded, 5);
  assert.ok((res.graded.bets?.graded ?? 0) > 0, "and the bets too");
  assert.equal((await db.select().from(forecasts)).filter((f) => f.outcome === "pending").length, 0);
  assert.equal(res.forecastsStored, 0, "finished games are not forecast again");
});

test("when grading steps a slacking agent up its ladder, the job says so — it runs unattended", async () => {
  await wipe();
  const [r] = await db.insert(runs).values({ ownerId: OWNER, slateDate: D, sports: ["nba", "ufc", "dwcs"], markets: [], discipline: "standard", status: "running" }).returning();
  await runPipeline(r.id, {}, OWNER, false);
  const past = new Date(Date.now() - 4 * 3600_000);
  await db.update(forecasts).set({ startTime: past });
  await db.update(predictions).set({ startTime: past });
  state.phase = "final";
  clearSlateCache();
  const where = and(eq(agents.ownerId, "house"), eq(agents.codename, "COMMISSIONER"));
  const [before] = await db.select().from(agents).where(where);
  // clearly below what its prices needed (12-28 against 22 expected), on a playbook that is 10 days old
  await db.update(agents).set({ wins: 12, losses: 28, expWins: 22, expVar: 9.9, playbookStartedAt: new Date(Date.now() - 10 * 86_400_000) }).where(where);

  const res = await runDailyJob({ dates: [D] });
  assert.ok((res.graded?.bets?.graded ?? 0) > 0, "bets were graded");
  assert.ok(res.warnings.some((w) => /1 agent playbook stepped up after grading: COMMISSIONER → step 1\/3/.test(w)), `warnings: ${JSON.stringify(res.warnings)}`);
  const [after] = await db.select().from(agents).where(where);
  assert.equal(after.playbookNo, before.playbookNo + 1);
  assert.equal(after.ladderStep, 1);
  assert.equal(after.playbookSource, "auto");
  // …and the picks that were just graded were credited to the playbook they were RELEASED under, not the new one
  assert.equal(after.wins + after.losses, 0, "the new playbook starts clean");
  const [archived] = await db.execute(`select wins, losses from agent_playbooks where agent_key='council-commissioner' and owner_id='house' and no=${before.playbookNo}`).then((x) => x.rows as { wins: number; losses: number }[]);
  assert.ok(archived.wins + archived.losses > 40, "the graded picks landed on the finished playbook's record");
  await db.update(agents).set({ wins: 0, losses: 0, expWins: 0, expVar: 0 }).where(where);
});

test("one sport's outage skips that sport only — the rest still get their forecasts", async () => {
  await wipe();
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("hockey/nhl")) throw new Error("ESPN is down");
    return real(input, init);
  };
  let res;
  try {
    res = await runDailyJob({ dates: [D], sports: ["nba", "nhl"], grade: false });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(res.ok, true, "the job survived");
  assert.equal(res.forecastsStored, 2, "NBA was forecast");
  const nhlHandled = res.skipped.some((s) => s.sports[0] === "nhl") || res.slates.some((s) => s.sports[0] === "nhl" && s.games === 0);
  assert.ok(nhlHandled, "and the outage is reported, not hidden or fatal");
});

test("a day where every sport reports zero games is flagged — that is exactly what an ESPN outage looks like", async () => {
  await wipe();
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.includes("espn.com")) throw new Error("ESPN is down");
    return real(input, init);
  };
  let res;
  try {
    res = await runDailyJob({ dates: [D], grade: false });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(res.ok, true, "an outage is not a crash");
  assert.equal(res.forecastsStored, 0);
  assert.ok(res.warnings.some((w) => /no games found for any sport/.test(w) && /\/api\/diag/.test(w)), `expected an outage warning, got ${JSON.stringify(res.warnings)}`);
  // but a narrow run is not alarming: one quiet sport on its own proves nothing
  clearSlateCache();
  const quiet = await runDailyJob({ dates: [D], sports: ["nhl"], grade: false });
  assert.deepEqual(quiet.warnings, []);
});

test("when time runs out it stops starting work and says so — it never overruns or throws", async () => {
  await wipe();
  const res = await runDailyJob({ dates: [D], budgetMs: 1, grade: false });
  assert.equal(res.ok, true);
  assert.equal(res.forecastsStored, 0);
  assert.equal(res.slates.length, 0);
  assert.ok(res.skipped.length > 0 && res.skipped.every((s) => s.reason === "out of time"));
  assert.ok(res.warnings.some((w) => /skipped/.test(w)), "and the warning says work was skipped");
  assert.equal((await db.select().from(forecasts)).length, 0);
});

test("unknown sports are ignored, and an empty list does nothing at all", async () => {
  await wipe();
  const res = await runDailyJob({ dates: [D], sports: ["curling", "quidditch"], grade: false });
  assert.equal(res.slates.length + res.skipped.length, 0);
  assert.equal(res.forecastsStored, 0);
});

test("the scoreboard shows a heartbeat: when a forecast was last written", async () => {
  await wipe();
  const { GET } = await import("../src/app/api/scoreboard/route");
  assert.equal(((await (await GET()).json()) as { lastForecastAt: string | null }).lastForecastAt, null, "none yet");
  await runDailyJob({ dates: [D], grade: false });
  const rows = await db.select().from(forecasts);
  const newest = Math.max(...rows.map((f) => f.updatedAt.getTime()));
  const got = ((await (await GET()).json()) as { lastForecastAt: string | null }).lastForecastAt;
  assert.ok(got);
  assert.equal(new Date(got!).getTime(), newest);
});

test("vercel.json schedules the endpoint exactly once a day — more often would fail a free-plan deploy", () => {
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { crons: { path: string; schedule: string }[] };
  assert.equal(cfg.crons.length, 1);
  assert.equal(cfg.crons[0].path, "/api/cron/daily");
  // "M H * * *": one fixed minute and hour, every day — the most a Hobby plan allows
  assert.match(cfg.crons[0].schedule, /^\d{1,2} \d{1,2} \* \* \*$/);
  const [m, h] = cfg.crons[0].schedule.split(" ").map(Number);
  assert.ok(m >= 0 && m <= 59 && h >= 0 && h <= 23);
  // the schedule must match a real route
  assert.doesNotThrow(() => readFileSync(new URL("../src/app/api/cron/daily/route.ts", import.meta.url), "utf8"));
});
