import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { NextRequest } from "next/server";

// The route runs on real SQL.
(globalThis as unknown as Record<string, unknown>).__arenaNextJsPostgresqlDb = drizzle(new PGlite());

import { db } from "../src/db";
import { predictions, runs } from "../src/db/schema";
import { ensureSchema } from "../src/lib/schema";

const ADMIN = "wadminowner0001";
const VISITOR = "wvisitorowner02";
let savedAdmin: string | undefined;
let n = 0;

async function seed(): Promise<void> {
  const mk = async (ownerId: string) =>
    (await db.insert(runs).values({ ownerId, slateDate: "2026-12-01", sports: ["nba"], markets: [], discipline: "standard", status: "completed" }).returning())[0];
  const adminRun = await mk(ADMIN);
  const visitorRun = await mk(VISITOR);
  const base = { slateDate: "2026-12-01", sport: "nba", eventId: "E", matchup: "BOS @ NYK", category: "spread", lineLabel: "x", confidence: 55, edge: 2, grade: { side: "home" as const, line: -4.5 }, startTime: new Date("2026-12-01T00:00:00Z") };
  const add = (over: Partial<typeof predictions.$inferInsert> & { runId: number; ownerId: string }) =>
    db.insert(predictions).values({ ...base, dedupeKey: `k${++n}`, sortOrder: n, pick: `Pick ${n}`, odds: -110, units: 1, engineVersion: 5, outcome: "win", ...over });
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "win", agents: ["QUANT", "COMMISSIONER"], modelProb: 0.58 });
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "loss", pick: 'Over 221.5, "OT"' });
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "win", units: 0 }); // a lean
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "pending" });
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "void" });
  await add({ runId: visitorRun.id, ownerId: VISITOR, outcome: "win", odds: 150 });
  await add({ runId: adminRun.id, ownerId: ADMIN, outcome: "win", engineVersion: 4 }); // legacy
  // the same wager reached the ledger twice, from two workspaces: it must count once
  await add({ runId: adminRun.id, ownerId: ADMIN, dedupeKey: "dup-wager", outcome: "win", slateDate: "2026-12-02" });
  await add({ runId: visitorRun.id, ownerId: VISITOR, dedupeKey: "dup-wager", outcome: "loss", slateDate: "2026-12-02" });
}

before(async () => {
  savedAdmin = process.env.ADMIN_OWNER_ID;
  process.env.ADMIN_OWNER_ID = ADMIN;
  await ensureSchema();
  await seed();
});
after(() => {
  if (savedAdmin === undefined) delete process.env.ADMIN_OWNER_ID;
  else process.env.ADMIN_OWNER_ID = savedAdmin;
});

async function get(query = ""): Promise<{ status: number; type: string | null; text: string }> {
  const route = await import("../src/app/api/ledger/export/route");
  // no owner header at all: the export is public, like the ledger itself
  const res = await route.GET(new NextRequest(`http://x/api/ledger/export${query}`));
  return { status: res.status, type: res.headers.get("content-type"), text: await res.text() };
}
const overall = (t: string): string => t.split("\n").find((l) => l.startsWith("# OVERALL"))!;
const rows = (t: string): string[] => t.split("\n").filter((l) => l && !l.startsWith("#")).slice(1);

test("the export is public plain text, defaults to the new engine, and counts the Ledger's way", async () => {
  const r = await get();
  assert.equal(r.status, 200);
  assert.match(r.type ?? "", /^text\/plain/);
  assert.match(r.text.split("\n")[0], /engine: new engine \(v5\)/);
  // v5 staked + graded: admin win, admin loss, visitor win (+150), and ONE of the two copies of the duplicate wager
  assert.match(overall(r.text), /^# OVERALL: 3W-1L/m, overall(r.text));
  assert.match(r.text, /# {3}1 pending · 1 void · leans 1 \(1W-0L/);
  assert.equal(rows(r.text).length, 4);
});

test("official and community are labels (the site owner's rows vs everyone else's), and no workspace id is ever in the text", async () => {
  const r = await get("?agents=1");
  assert.match(r.text, /# by source:/);
  assert.doesNotMatch(r.text, new RegExp(`${ADMIN}|${VISITOR}`));
  assert.equal(rows(r.text).filter((l) => l.includes(",official,")).length, 3, "admin: win, loss, and the earlier copy of the duplicate");
  assert.equal(rows(r.text).filter((l) => l.includes(",community,")).length, 1);
  // quotes and commas in a pick name are escaped
  assert.ok(rows(r.text).some((l) => l.includes('"Over 221.5, ""OT"""')));
});

test("engine scopes: legacy and all, and an unknown value falls back to the default — and says so on line one", async () => {
  const legacy = await get("?engine=legacy");
  assert.match(overall(legacy.text), /^# OVERALL: 1W-0L/m);
  assert.match(legacy.text.split("\n")[0], /engine: legacy \(v4\)/);

  const all = await get("?engine=all");
  assert.match(overall(all.text), /^# OVERALL: 4W-1L/m);
  assert.match(all.text, /# by engine:/);

  const bad = await get("?engine=banana");
  assert.equal(bad.status, 200);
  assert.match(bad.text.split("\n")[0], /engine: new engine \(v5\)/);
  assert.equal(overall(bad.text), overall((await get()).text));
});

test("?limit lists only the newest rows while the summary still covers everything; ?agents=1 adds the column", async () => {
  const one = await get("?limit=1");
  assert.equal(rows(one.text).length, 1);
  assert.match(one.text, /listing the latest 1 of 4 graded picks \(the summary above covers all 4\)/);
  assert.match(overall(one.text), /^# OVERALL: 3W-1L/m);
  assert.ok(rows(one.text)[0].startsWith("2026-12-02,"), "the newest day");
  const bogus = await get("?limit=-5");
  assert.equal(rows(bogus.text).length, 4, "a nonsense limit falls back to the default");
  assert.ok(!(await get()).text.includes(",agents\n"));
  assert.ok((await get("?agents=1")).text.includes(",profit_u,agents\n"));
});
