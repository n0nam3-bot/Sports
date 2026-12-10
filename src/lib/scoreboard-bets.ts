export interface MoneylineBetRow {
  id: number;
  dedupeKey: string;
  category: string;
  units: number;
  outcome: string;
  modelProb: number | null;
}

export interface MoneylineBetCalibrationBin {
  lo: number;
  hi: number;
  n: number;
  wins: number;
  actual: number | null;
}

export interface MoneylineBetSummary {
  total: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  pending: number;
  decided: number;
  hitRate: number | null;
  calibration: MoneylineBetCalibrationBin[];
}

const EDGES = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 1.000000001] as const;

/**
 * Count actual positive-unit team moneylines and combat fight-winner Ledger rows. Repeated/carried picks are
 * deduplicated using the Ledger's stable key; leans, other markets and visitor My Bets entries are excluded.
 */
export function summarizeMoneylineBets(rows: readonly MoneylineBetRow[]): MoneylineBetSummary {
  const seen = new Set<string>();
  const unique: MoneylineBetRow[] = [];
  for (const row of [...rows].sort((a, b) => a.id - b.id)) {
    if ((row.category !== "moneyline" && row.category !== "fight_ml") || !Number.isFinite(row.units) || row.units <= 0) continue;
    const key = row.dedupeKey || String(row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }

  let wins = 0;
  let losses = 0;
  let pushes = 0;
  let voids = 0;
  let pending = 0;
  const bins = EDGES.slice(0, -1).map((lo, i) => ({ lo, hi: Math.min(1, EDGES[i + 1]), n: 0, wins: 0 }));

  for (const row of unique) {
    if (row.outcome === "win") wins++;
    else if (row.outcome === "loss") losses++;
    else if (row.outcome === "push") pushes++;
    else if (row.outcome === "void") voids++;
    else pending++;

    if (row.outcome !== "win" && row.outcome !== "loss") continue;
    const p = row.modelProb;
    if (typeof p !== "number" || !Number.isFinite(p) || p < 0.5 || p > 1) continue;
    const index = Math.min(EDGES.length - 2, EDGES.findIndex((edge, i) => i < EDGES.length - 1 && p >= edge && p < EDGES[i + 1]));
    if (index < 0) continue;
    bins[index].n++;
    if (row.outcome === "win") bins[index].wins++;
  }

  const decided = wins + losses;
  return {
    total: unique.length,
    wins,
    losses,
    pushes,
    voids,
    pending,
    decided,
    hitRate: decided ? wins / decided : null,
    calibration: bins.map((bin) => ({ ...bin, actual: bin.n ? bin.wins / bin.n : null })),
  };
}
