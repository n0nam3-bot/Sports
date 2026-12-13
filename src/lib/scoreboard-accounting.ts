/**
 * Scoreboard reconciliation helpers.
 * Pure functions only: no DB, clock, network or mutation.
 *
 * Forecasts are one-per-game observations; Ledger BETs are positive-unit public
 * wagers. Their identities and records must never be merged.
 */

export interface ForecastIdentity {
  id: number;
  sport: string;
  eventId: string;
  slateDate: string;
  matchup: string;
  outcome?: string;
}

const SPORT_ALIASES: Record<string, string> = {
  nba: "NBA",
  basketballnba: "NBA",
  nbabasketball: "NBA",
  nationalbasketballassociation: "NBA",
  nfl: "NFL",
  americanfootballnfl: "NFL",
  nationalfootballleague: "NFL",
  ncaaf: "NCAAF",
  ncaafootball: "NCAAF",
  cfb: "NCAAF",
  collegefootball: "NCAAF",
  americanfootballncaaf: "NCAAF",
  ncaab: "NCAAB",
  collegebasketball: "NCAAB",
  menscollegebasketball: "NCAAB",
  basketballncaab: "NCAAB",
  ncaabasketball: "NCAAB",
  ncaabbasketball: "NCAAB",
  mlb: "MLB",
  baseballmlb: "MLB",
  majorleaguebaseball: "MLB",
  nhl: "NHL",
  hockeynhl: "NHL",
  nationalhockeyleague: "NHL",
  ufc: "UFC",
  mixedmartialartsufc: "UFC",
  ultimatefightingchampionship: "UFC",
  dwcs: "DWCS",
  danawhitecontenderseries: "DWCS",
  danawhitescontenderseries: "DWCS",
  pfl: "PFL",
  professionalfightersleague: "PFL",
};

/** Normalize known provider/legacy aliases without merging distinct competitions. */
export function canonicalSport(sport: string | null | undefined): string {
  const raw = (sport ?? "").trim();
  if (!raw) return "UNKNOWN";
  const key = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  return SPORT_ALIASES[key] ?? raw.replace(/\s+/g, " ").toUpperCase();
}

/** Identity shared by historical sport aliases for the same event. */
export function forecastIdentity(row: Pick<ForecastIdentity, "sport" | "eventId" | "slateDate" | "matchup">): string {
  const sport = canonicalSport(row.sport);
  const eventId = row.eventId?.trim();
  const fallback = `${row.slateDate ?? ""}|${(row.matchup ?? "").trim().toLowerCase().replace(/\s+/g, " ")}`;
  return `${sport}|${eventId || fallback}`;
}

/**
 * De-duplicate forecasts created under historical sport aliases. Prefer a graded
 * outcome over a pending duplicate; otherwise retain the newest row by id.
 * The source rows are not modified and the database is not rewritten.
 */
export function dedupeForecastRows<T extends ForecastIdentity>(rows: readonly T[]): (T & { sport: string })[] {
  const newestFirst = [...rows].sort((a, b) => b.id - a.id);
  const kept = new Map<string, T & { sport: string }>();
  for (const source of newestFirst) {
    const row = { ...source, sport: canonicalSport(source.sport) };
    const key = forecastIdentity(row);
    const current = kept.get(key);
    if (!current) {
      kept.set(key, row);
      continue;
    }
    const terminal = (value: string | undefined): boolean => value === "win" || value === "loss" || value === "void";
    // A settled record wins over a later duplicate that is still pending.
    if (terminal(row.outcome) && !terminal(current.outcome)) kept.set(key, row);
  }
  return [...kept.values()].sort((a, b) => b.id - a.id);
}

export interface PublicMoneylineBetRow {
  id: number;
  dedupeKey: string | null;
  sport: string;
  category: string;
  units: number;
  modelProb: number | null;
  outcome: string;
}

export interface BetCalibrationBin {
  lo: number;
  hi: number;
  n: number;
  predicted: number;
  actual: number;
}

export interface MoneylineBetSummary {
  wins: number;
  losses: number;
  decided: number;
  hitRate: number | null;
  pending: number;
  pushes: number;
  voids: number;
  calibration: BetCalibrationBin[];
}

export interface MoneylineBetSportSummary {
  sport: string;
  wins: number;
  losses: number;
  decided: number;
  hitRate: number | null;
  pending: number;
  pushes: number;
  voids: number;
}

export interface MoneylineBetAccounting {
  overall: MoneylineBetSummary;
  bySport: MoneylineBetSportSummary[];
}

const BET_CATEGORIES = new Set(["moneyline", "fight_ml"]);
const BET_OUTCOMES = new Set(["win", "loss", "pending", "push", "void"]);
const CALIBRATION_EDGES = [0, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 1.0000001];

function preferredDuplicate(current: PublicMoneylineBetRow, candidate: PublicMoneylineBetRow): PublicMoneylineBetRow {
  const terminal = (outcome: string): boolean => outcome === "win" || outcome === "loss" || outcome === "push" || outcome === "void";
  if (terminal(candidate.outcome) && !terminal(current.outcome)) return candidate;
  if (terminal(current.outcome) && !terminal(candidate.outcome)) return current;
  return candidate.id > current.id ? candidate : current;
}

function betIdentity(row: PublicMoneylineBetRow): string {
  const raw = row.dedupeKey?.trim();
  if (!raw) return `row:${row.id}`;
  // dedupeKey is a pipe-delimited wager identity whose second component is sport.
  // Normalize that component so historical aliases cannot split one wager.
  const parts = raw.split("|");
  if (parts.length >= 4) {
    parts[1] = canonicalSport(parts[1]);
    parts[3] = row.category.trim().toLowerCase();
    // Historical fight picks may carry the legacy FIGHT segment while newer
    // picks use FULL. The Ledger treats those as the same full-bout market.
    if (parts[9]?.toUpperCase() === "FIGHT") parts[9] = "FULL";
    return parts.join("|");
  }
  return raw;
}

function dedupeBets(rows: readonly PublicMoneylineBetRow[]): PublicMoneylineBetRow[] {
  const selected = new Map<string, PublicMoneylineBetRow>();
  for (const row of rows) {
    if (!(row.units > 0) || !BET_CATEGORIES.has(row.category.trim().toLowerCase())) continue;
    const outcome = row.outcome.trim().toLowerCase();
    if (!BET_OUTCOMES.has(outcome)) continue;
    const key = betIdentity(row);
    const normalized = { ...row, sport: canonicalSport(row.sport), category: row.category.trim().toLowerCase(), outcome };
    const current = selected.get(key);
    selected.set(key, current ? preferredDuplicate(current, normalized) : normalized);
  }
  return [...selected.values()];
}

function emptySummary(): MoneylineBetSummary {
  return { wins: 0, losses: 0, decided: 0, hitRate: null, pending: 0, pushes: 0, voids: 0, calibration: [] };
}

function summarizeRows(rows: readonly PublicMoneylineBetRow[]): MoneylineBetSummary {
  const result = emptySummary();
  const settledWithProbability: { probability: number; won: boolean }[] = [];
  for (const row of rows) {
    if (row.outcome === "win") result.wins += 1;
    else if (row.outcome === "loss") result.losses += 1;
    else if (row.outcome === "pending") result.pending += 1;
    else if (row.outcome === "push") result.pushes += 1;
    else if (row.outcome === "void") result.voids += 1;

    if ((row.outcome === "win" || row.outcome === "loss") && row.modelProb != null && Number.isFinite(row.modelProb) && row.modelProb >= 0 && row.modelProb <= 1) {
      settledWithProbability.push({ probability: row.modelProb, won: row.outcome === "win" });
    }
  }
  result.decided = result.wins + result.losses;
  result.hitRate = result.decided ? result.wins / result.decided : null;
  for (let index = 0; index < CALIBRATION_EDGES.length - 1; index += 1) {
    const lo = CALIBRATION_EDGES[index];
    const rawHi = CALIBRATION_EDGES[index + 1];
    const inBin = settledWithProbability.filter((row) => row.probability >= lo && row.probability < rawHi);
    if (!inBin.length) continue;
    result.calibration.push({
      lo,
      hi: Math.min(rawHi, 1),
      n: inBin.length,
      predicted: inBin.reduce((sum, row) => sum + row.probability, 0) / inBin.length,
      actual: inBin.filter((row) => row.won).length / inBin.length,
    });
  }
  return result;
}

/** Aggregate the shared Ledger only: positive-unit team moneyline / fight-winner picks. */
export function summarizePublicMoneylineBets(rows: readonly PublicMoneylineBetRow[]): MoneylineBetAccounting {
  const unique = dedupeBets(rows);
  const groups = new Map<string, PublicMoneylineBetRow[]>();
  for (const row of unique) {
    const group = groups.get(row.sport) ?? [];
    group.push(row);
    groups.set(row.sport, group);
  }
  const bySport = [...groups.entries()]
    .map(([sport, bets]) => ({ sport, ...summarizeRows(bets) }))
    .sort((a, b) => a.sport.localeCompare(b.sport));
  return { overall: summarizeRows(unique), bySport };
}
