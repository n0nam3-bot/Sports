import { NextRequest } from "next/server";
import { db } from "@/db";
import { predictions } from "@/db/schema";
import { gte, lt } from "drizzle-orm";
import { ensureSchema } from "@/lib/schema";
import { adminOwnerId } from "@/lib/owner";
import { buildLedgerExport, DEFAULT_MAX_ROWS, type EngineScope } from "@/lib/ledger-export";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ENGINES: readonly EngineScope[] = ["all", "v5", "legacy"];

/**
 * The Ledger as plain text, for pasting into a chat or a spreadsheet (see `src/lib/ledger-export.ts`).
 * Public and read-only, like `/api/runs`: it only re-states picks the shared Ledger already shows, and it never
 * serialises a workspace id (a row is labelled "official" or "community").
 *
 *   ?engine=v5 (default) | all | legacy     which engine's picks
 *   ?limit=n                                list at most n rows, the newest (default 1500, max 5000); the summary covers all
 *   ?agents=1                               add each pick's backing agents as a last column
 */
export async function GET(req: NextRequest) {
  await ensureSchema();
  const q = req.nextUrl.searchParams;
  const asked = q.get("engine") ?? "v5";
  // an unknown value falls back to the default; the first line of the output always says which engine it used
  const engine: EngineScope = (ENGINES as readonly string[]).includes(asked) ? (asked as EngineScope) : "v5";
  // a missing, non-numeric, zero or negative limit means "the default"
  const askedLimit = Number.parseInt(q.get("limit") ?? "", 10);
  const limit = Number.isFinite(askedLimit) && askedLimit > 0 ? Math.min(5000, askedLimit) : DEFAULT_MAX_ROWS;

  const scope = engine === "v5" ? gte(predictions.engineVersion, 5) : engine === "legacy" ? lt(predictions.engineVersion, 5) : undefined;
  const rows = await db
    .select({
      id: predictions.id,
      dedupeKey: predictions.dedupeKey,
      ownerId: predictions.ownerId,
      slateDate: predictions.slateDate,
      sport: predictions.sport,
      category: predictions.category,
      matchup: predictions.matchup,
      pick: predictions.pick,
      odds: predictions.odds,
      units: predictions.units,
      outcome: predictions.outcome,
      modelProb: predictions.modelProb,
      priceSource: predictions.priceSource,
      engineVersion: predictions.engineVersion,
      agents: predictions.agents,
    })
    .from(predictions)
    .where(scope);

  const out = buildLedgerExport(rows, { engine, adminId: adminOwnerId(), now: new Date(), maxRows: limit, withAgents: q.get("agents") === "1" });
  return new Response(out.text, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
