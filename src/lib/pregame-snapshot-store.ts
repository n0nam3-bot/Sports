import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { pregameOddsSnapshots } from "@/db/schema";
import type { GameInfo } from "./espn";
import { mergePregameSnapshot, hasPregameSnapshot } from "./pregame-snapshot";
import { ensureSchema } from "./schema";

/** Persist pregame quotes from any ingestion path (War Room or unattended daily forecast job). */
export async function storePregameSnapshots(
  date: string,
  sports: string[],
  games: GameInfo[],
): Promise<(typeof pregameOddsSnapshots.$inferSelect)[]> {
  if (!sports.length) return [];
  await ensureSchema();
  const where = and(
    eq(pregameOddsSnapshots.slateDate, date),
    inArray(pregameOddsSnapshots.sport, sports),
  );
  const existing = await db.select().from(pregameOddsSnapshots).where(where);
  const existingByGame = new Map(existing.map((row) => [`${row.sport}|${row.eventId}`, row]));
  const toSave: {
    slateDate: string;
    sport: string;
    eventId: string;
    matchup: string;
    startTime: Date;
    odds: (typeof pregameOddsSnapshots.$inferInsert)["odds"];
  }[] = [];

  for (const game of games) {
    if (game.status !== "pre" || (!hasPregameSnapshot(game.odds) && !game.combat)) continue;
    const previous = existingByGame.get(`${game.sport}|${game.eventId}`);
    const merged = mergePregameSnapshot(game.odds, game.combat, previous?.odds ?? null);
    if (!merged.changed) continue;
    toSave.push({
      slateDate: date,
      sport: game.sport,
      eventId: game.eventId,
      matchup: game.matchup,
      startTime: new Date(game.startTime),
      odds: merged.odds,
    });
  }

  if (toSave.length) {
    await db.insert(pregameOddsSnapshots).values(toSave).onConflictDoUpdate({
      target: [pregameOddsSnapshots.slateDate, pregameOddsSnapshots.sport, pregameOddsSnapshots.eventId],
      set: {
        matchup: sql`excluded.matchup`,
        startTime: sql`excluded.start_time`,
        odds: sql`excluded.odds`,
        capturedAt: new Date(),
      },
    });
  }
  return db.select().from(pregameOddsSnapshots).where(where);
}
