import { and, asc, desc, eq, gte, inArray, gt, sql } from "drizzle-orm";
import { db } from "@/db";
import { forecasts, predictions } from "@/db/schema";
import { scoreForecasts } from "@/lib/forecast";
import { summarizeMoneylineBets } from "@/lib/scoreboard-bets";
import { ensureSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";
// The forecast record includes every game, bet or no bet. The separate BET record only includes
// released, positive-unit moneyline and fight-winner Ledger rows; it never reads private My Bets tracker entries.
export async function GET() {
  try {
    await ensureSchema();
    const graded = await db
      .select()
      .from(forecasts)
      .where(sql`${forecasts.outcome} in ('win', 'loss') and ${gte(forecasts.engineVersion, 5)}`)
      .orderBy(desc(forecasts.id))
      .limit(5000);
    const [pend] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(forecasts)
      .where(eq(forecasts.outcome, "pending"));
    // A heartbeat: when was a forecast last written? (so the owner can tell the daily job is alive).
    const [last] = await db.select({ at: sql<Date | string | null>`max(${forecasts.updatedAt})` }).from(forecasts);
    const board = scoreForecasts(
      graded.map((r) => ({ sport: r.sport, pModel: r.pModel, pMarket: r.pMarket, outcome: r.outcome === "win" ? ("win" as const) : ("loss" as const) })),
    );
    // Query only the columns needed for anonymous aggregate counts. No owner/workspace IDs are selected or returned.
    const moneylineRows = await db
      .select({
        id: predictions.id,
        dedupeKey: predictions.dedupeKey,
        category: predictions.category,
        units: predictions.units,
        outcome: predictions.outcome,
        modelProb: predictions.modelProb,
      })
      .from(predictions)
      .where(and(inArray(predictions.category, ["moneyline", "fight_ml"]), gt(predictions.units, 0)))
      .orderBy(asc(predictions.id));
    return Response.json({
      asOf: new Date().toISOString(),
      /** the earliest game in the scored window */
      since: graded.length ? graded.reduce((m, r) => (r.slateDate < m ? r.slateDate : m), graded[0].slateDate) : null,
      pending: pend?.n ?? 0,
      /** when a forecast was last written or refreshed (null when there are none) */
      lastForecastAt: last?.at ? new Date(last.at).toISOString() : null,
      ...board,
      moneylineBets: summarizeMoneylineBets(moneylineRows),
      /** the last results, newest first — so the numbers can be checked against real games */
      recent: graded.slice(0, 12).map((r) => ({
        slateDate: r.slateDate,
        sport: r.sport,
        matchup: r.matchup,
        pick: r.pick,
        side: r.side === "home" ? "home" : "away",
        pModel: r.pModel,
        pMarket: r.pMarket,
        homeML: r.homeMl,
        awayML: r.awayMl,
        oddsProvider: r.oddsProvider,
        outcome: r.outcome,
        finalScore: r.finalScore,
      })),
    });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "could not load the scoreboard" }, { status: 500 });
  }
}
