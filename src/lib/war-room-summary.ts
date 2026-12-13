/** Summary displayed above the War Room pick cards. Carried picks remain context,
 * not fresh releases, and therefore do not contribute to this run's play count or risk.
 */
export interface WarRoomSummaryPick {
  units: number;
  carried?: boolean | null;
}

export interface WarRoomNewPlaySummary {
  count: number;
  units: number;
}

export function summarizeNewWarRoomPlays(
  predictions: readonly WarRoomSummaryPick[],
): WarRoomNewPlaySummary {
  const freshPlays = predictions.filter(
    (prediction) => prediction.carried !== true && Number.isFinite(prediction.units) && prediction.units > 0,
  );
  const units = freshPlays.reduce((sum, prediction) => sum + prediction.units, 0);
  return {
    count: freshPlays.length,
    units: Math.round((units + Number.EPSILON) * 100) / 100,
  };
}
/** Shared compact label for the run-level commissioner disclosure in War Room and Ledger. */
export function formatNewWarRoomPlaySummary(summary: WarRoomNewPlaySummary): string {
  const units = summary.units.toFixed(2).replace(/\.?0+$/, "");
  const plays = summary.count > 0
    ? `${summary.count} PLAY${summary.count === 1 ? "" : "S"}`
    : "NO NEW PLAYS";
  return `${plays} · ${units}u RISKED`;
}

