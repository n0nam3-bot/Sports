import { and, desc, eq, gt, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { forecasts, predictions } from "@/db/schema";
import { scoreForecasts } from "@/lib/forecast";
import { dedupeForecastRows, forecastIdentity, summarizePublicMoneylineBets } from "@/lib/scoreboard-accounting";
import { ensureSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * The Scoreboard has two independent ledgers:
 *  - every unique forecast, whether or not it became a bet;
 *  - released shared Ledger moneyline / fight-winner picks with positive units.
 * My Bets is a separate table; the retired public-run-feed setting is NOT a Ledger visibility flag.
 */
export async function GET() {
  try {
    await ensureSchema();

    const gradedRows = await db
      .select()
      .from(forecasts)
      .where(and(inArray(forecasts.outcome, ["win", "loss"]), gte(forecasts.engineVersion, 5)))
      .orderBy(desc(forecasts.id))
      .limit(10000);
    const graded = dedupeForecastRows(gradedRows).slice(0, 5000);
    const gradedIdentities = new Set(graded.map((row) => forecastIdentity(row)));

    const pendingRows = await db
      .select({
        id: forecasts.id,
        sport: forecasts.sport,
        eventId: forecasts.eventId,
        slateDate: forecasts.slateDate,
        matchup: forecasts.matchup,
        outcome: forecasts.outcome,
      })
      .from(forecasts)
      .where(and(eq(forecasts.outcome, "pending"), gte(forecasts.engineVersion, 5)))
      .orderBy(desc(forecasts.id))
      .limit(10000);
    const pending = dedupeForecastRows(pendingRows).filter((row) => !gradedIdentities.has(forecastIdentity(row))).length;

    const [last] = await db
      .select({ at: sql<Date | string | null>`max(${forecasts.updatedAt})` })
      .from(forecasts)
      .where(gte(forecasts.engineVersion, 5));

    const board = scoreForecasts(
      graded.map((row) => ({
        sport: row.sport,
        pModel: row.pModel,
        pMarket: row.pMarket,
        outcome: row.outcome === "win" ? ("win" as const) : ("loss" as const),
      })),
    );

    const ledgerRows = await db
      .select({
        id: predictions.id,
        dedupeKey: predictions.dedupeKey,
        sport: predictions.sport,
        category: predictions.category,
        units: predictions.units,
        modelProb: predictions.modelProb,
        outcome: predictions.outcome,
      })
      .from(predictions)
      .where(
        and(
          gt(predictions.units, 0),
          inArray(predictions.category, ["moneyline", "fight_ml"]),
        ),
      )
      .orderBy(desc(predictions.id));
    const moneyline = summarizePublicMoneylineBets(ledgerRows);

    return Response.json({
      asOf: new Date().toISOString(),
      since: graded.length ? graded.reduce((minimum, row) => (row.slateDate < minimum ? row.slateDate : minimum), graded[0].slateDate) : null,
      pending,
      lastForecastAt: last?.at ? new Date(last.at).toISOString() : null,
      ...board,
      moneylineBets: moneyline.overall,
      moneylineBySport: moneyline.bySport,
      recent: graded.slice(0, 12).map((row) => ({
        slateDate: row.slateDate,
        sport: row.sport,
        matchup: row.matchup,
        pick: row.pick,
        side: row.side === "home" ? "home" : "away",
        pModel: row.pModel,
        pMarket: row.pMarket,
        homeML: row.homeMl,
        awayML: row.awayMl,
        oddsProvider: row.oddsProvider,
        outcome: row.outcome,
        finalScore: row.finalScore,
      })),
    });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "could not load the scoreboard" }, { status: 500 });
  }
}
