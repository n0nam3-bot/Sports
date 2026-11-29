import { NextRequest } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { dailyDates, runDailyJob } from "@/lib/daily";
import { SPORT_PATHS } from "@/lib/espn";
import { isAdminRequest } from "@/lib/owner";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The daily job (src/lib/daily.ts): forecast every upcoming game, then grade everything that has finished.
// It never creates a run or releases a pick — only forecasts (predictions, no stake) and grades.
//
// Who may run it — two ways in, and FAIL-CLOSED when neither is configured, so deploying this code switches
// nothing on by itself:
//  1. a scheduler: `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends it automatically once CRON_SECRET is
//     set and the project is redeployed; any other scheduler can send the same header);
//  2. the app's admin (ADMIN_OWNER_ID): so the owner can run it by hand from a phone, where crafting a header
//     is not an option (the Scoreboard tab has a button for it).
function check(req: NextRequest): "ok" | "off" | "denied" {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    // compare digests so the comparison takes the same time whatever the header holds
    const got = createHash("sha256").update(req.headers.get("authorization") ?? "").digest();
    const want = createHash("sha256").update(`Bearer ${secret}`).digest();
    if (timingSafeEqual(got, want)) return "ok";
  }
  if (isAdminRequest(req)) return "ok";
  return secret || process.env.ADMIN_OWNER_ID ? "denied" : "off";
}

async function handle(req: NextRequest) {
  const auth = check(req);
  if (auth === "off") {
    return Response.json({ error: "the daily job is switched off: set CRON_SECRET (for a scheduler) or ADMIN_OWNER_ID (to run it by hand from the app) on the server" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  if (auth === "denied") {
    return Response.json({ error: "unauthorised" }, { status: 401, headers: { "cache-control": "no-store" } });
  }

  // optional narrowing, e.g. ?sports=nba,nhl&days=1&grade=0 (handy to split the work across schedules)
  const q = new URL(req.url).searchParams;
  const sports = (q.get("sports") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => SPORT_PATHS[s]);
  const days = Number(q.get("days") ?? 2);
  try {
    const result = await runDailyJob({
      dates: dailyDates(new Date(), Number.isFinite(days) ? days : 2),
      sports: sports.length ? sports : undefined,
      grade: q.get("grade") !== "0",
    });
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message.slice(0, 200) : "the daily job failed" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}

export const GET = handle; // Vercel Cron calls GET
export const POST = handle; // any other scheduler, or a manual trigger
