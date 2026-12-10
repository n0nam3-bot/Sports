import { and, eq, inArray, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { pregameOddsSnapshots } from "@/db/schema";
import { cachedSlate } from "@/lib/engine";
import { configuredProviders, keysFromRequest, llmEnabledFromRequest } from "@/lib/llm";
import { SPORT_PATHS } from "@/lib/espn";
import { hasPregameMarket, pregameOddsCoverage, selectPregameOdds } from "@/lib/pregame-odds";
import { ensureSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
// Hobby-tier functions default to 10s; the slate needs room to enrich.
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? "";
  const sports = (url.searchParams.get("sports") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => SPORT_PATHS[s]);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "invalid date (expected YYYY-MM-DD)" }, { status: 400 });
  }
  if (!sports.length) {
    return Response.json({ error: "select at least one sport" }, { status: 400 });
  }

  try {
    const { games, degraded } = await cachedSlate(date, sports);
    let snapshots: (typeof pregameOddsSnapshots.$inferSelect)[] = [];
    try {
      await ensureSchema();
      const where = and(eq(pregameOddsSnapshots.slateDate, date), inArray(pregameOddsSnapshots.sport, sports));
      const existing = await db.select().from(pregameOddsSnapshots).where(where);
      const existingByGame = new Map(existing.map((row) => [`${row.sport}|${row.eventId}`, row]));
      const toSave = games.filter((game) => {
        if (game.status !== "pre" || !hasPregameMarket(game.odds)) return false;
        const previous = existingByGame.get(`${game.sport}|${game.eventId}`);
        return !previous || pregameOddsCoverage(game.odds) >= pregameOddsCoverage(previous.odds);
      });
      if (toSave.length) {
        await db.insert(pregameOddsSnapshots).values(toSave.map((game) => ({
          slateDate: date,
          sport: game.sport,
          eventId: game.eventId,
          matchup: game.matchup,
          startTime: new Date(game.startTime),
          odds: game.odds!,
        }))).onConflictDoUpdate({
          target: [pregameOddsSnapshots.slateDate, pregameOddsSnapshots.sport, pregameOddsSnapshots.eventId],
          set: {
            matchup: sql`excluded.matchup`,
            startTime: sql`excluded.start_time`,
            odds: sql`excluded.odds`,
            capturedAt: new Date(),
          },
        });
      }
      snapshots = await db.select().from(pregameOddsSnapshots).where(where);
    } catch (snapshotError) {
      // A snapshot write must never take down the board; pregame feed prices still render this request.
      console.warn("[slate] pregame odds snapshot persistence unavailable", snapshotError);
    }

    const snapshotByGame = new Map(snapshots.map((row) => [`${row.sport}|${row.eventId}`, row.odds]));
    const gamesWithPregameOdds = games.map((game) => ({
      ...game,
      pregameOdds: selectPregameOdds({
        status: game.status,
        current: game.odds,
        saved: snapshotByGame.get(`${game.sport}|${game.eventId}`) ?? null,
      }).odds,
    }));

    return Response.json({
      date,
      sports,
      games: gamesWithPregameOdds,
      degraded,
      providers: configuredProviders(keysFromRequest(req), llmEnabledFromRequest(req)).map((p) => p.label),
      counts: {
        total: games.length,
        pre: games.filter((g) => g.status === "pre").length,
        live: games.filter((g) => g.status === "in").length,
        final: games.filter((g) => g.status === "post").length,
      },
    });
  } catch (e) {
    return Response.json(
      {
        error: e instanceof Error ? e.message : "slate fetch failed",
        hint: "The upstream sports feed did not respond. Retry, or try fewer sports at once.",
      },
      { status: 502 },
    );
  }
}
