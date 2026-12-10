import type { GameInfo, OddsInfo } from "./espn";
import { hasPregameMarket } from "./pregame-odds";

/**
 * The existing snapshot JSON column intentionally carries this extension instead of requiring a new
 * database column. `__pregameCombat` is a frozen copy of ESPN's combat model and is ignored by the
 * sportsbook-odds selectors; it is restored separately to GameInfo.combat for the existing card UI.
 */
export type StoredPregameOdds = OddsInfo & {
  __pregameCombat?: NonNullable<GameInfo["combat"]>;
};

const EMPTY_ODDS: OddsInfo = {
  provider: "",
  details: "",
  homeSpread: null,
  homeSpreadOdds: null,
  awaySpreadOdds: null,
  homeML: null,
  awayML: null,
  overUnder: null,
  overOdds: null,
  underOdds: null,
  homeTeamTotal: null,
  awayTeamTotal: null,
  teamTotalsDerived: false,
};

export function readPregameCombat(odds: OddsInfo | null | undefined): GameInfo["combat"] | null {
  if (!odds) return null;
  return (odds as StoredPregameOdds).__pregameCombat ?? null;
}

function sportsbookPart(odds: OddsInfo | null | undefined): OddsInfo | null {
  if (!hasPregameMarket(odds)) return null;
  const { __pregameCombat: _combat, ...plain } = odds as StoredPregameOdds;
  return plain;
}

function populated(value: unknown): boolean {
  return value !== null && value !== undefined && value !== "";
}

/** Prefer the newest populated field while carrying forward values omitted by a partial feed response. */
function mergeKnown<T>(saved: T | null | undefined, incoming: T | null | undefined): T | undefined {
  if (!populated(incoming)) return populated(saved) ? saved as T : undefined;
  if (!populated(saved)) return incoming as T;
  if (
    typeof saved === "object" && saved !== null && !Array.isArray(saved) &&
    typeof incoming === "object" && incoming !== null && !Array.isArray(incoming)
  ) {
    const out: Record<string, unknown> = { ...(saved as Record<string, unknown>) };
    for (const [key, value] of Object.entries(incoming as Record<string, unknown>)) {
      const merged = mergeKnown(out[key], value);
      if (merged !== undefined) out[key] = merged;
    }
    return out as T;
  }
  if (Array.isArray(incoming) && incoming.length === 0 && Array.isArray(saved) && saved.length > 0) return saved;
  return incoming as T;
}

function mergeOdds(
  saved: OddsInfo | null | undefined,
  incoming: OddsInfo | null | undefined,
): OddsInfo | null {
  const oldMarket = sportsbookPart(saved);
  const newMarket = sportsbookPart(incoming);
  if (!oldMarket && !newMarket) return null;
  if (!oldMarket) return newMarket;
  if (!newMarket) return oldMarket;
  return {
    provider: mergeKnown(oldMarket.provider, newMarket.provider) ?? "",
    details: mergeKnown(oldMarket.details, newMarket.details) ?? "",
    homeSpread: mergeKnown(oldMarket.homeSpread, newMarket.homeSpread) ?? null,
    homeSpreadOdds: mergeKnown(oldMarket.homeSpreadOdds, newMarket.homeSpreadOdds) ?? null,
    awaySpreadOdds: mergeKnown(oldMarket.awaySpreadOdds, newMarket.awaySpreadOdds) ?? null,
    homeML: mergeKnown(oldMarket.homeML, newMarket.homeML) ?? null,
    awayML: mergeKnown(oldMarket.awayML, newMarket.awayML) ?? null,
    overUnder: mergeKnown(oldMarket.overUnder, newMarket.overUnder) ?? null,
    overOdds: mergeKnown(oldMarket.overOdds, newMarket.overOdds) ?? null,
    underOdds: mergeKnown(oldMarket.underOdds, newMarket.underOdds) ?? null,
    homeTeamTotal: mergeKnown(oldMarket.homeTeamTotal, newMarket.homeTeamTotal) ?? null,
    awayTeamTotal: mergeKnown(oldMarket.awayTeamTotal, newMarket.awayTeamTotal) ?? null,
    teamTotalsDerived: newMarket.teamTotalsDerived ?? oldMarket.teamTotalsDerived,
  };
}

export interface PregameSnapshotMerge {
  odds: OddsInfo;
  changed: boolean;
}

/**
 * Merge independent sportsbook and combat portions of a pregame snapshot. New populated fields win, while
 * missing fields in partial feed responses retain the last known pregame values. The stored extension remains
 * inside the existing JSONB column, so this fix is backward-compatible and needs no schema migration.
 */
export function mergePregameSnapshot(
  incomingOdds: OddsInfo | null | undefined,
  incomingCombat: GameInfo["combat"] | null | undefined,
  savedOdds: OddsInfo | null | undefined,
): PregameSnapshotMerge {
  const selectedMarket = mergeOdds(savedOdds, incomingOdds);
  const savedCombat = readPregameCombat(savedOdds);
  const nextCombat = incomingCombat ?? readPregameCombat(incomingOdds);
  const selectedCombat = mergeKnown(savedCombat, nextCombat);

  const packed = {
    ...(selectedMarket ?? EMPTY_ODDS),
    ...(selectedCombat ? { __pregameCombat: selectedCombat } : {}),
  } as StoredPregameOdds;
  const canonical = (value: unknown): string => {
    if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
    }
    return JSON.stringify(value) ?? "undefined";
  };
  const changed = canonical(packed) !== canonical(savedOdds ?? null);
  return { odds: packed, changed };
}

export function hasPregameSnapshot(odds: OddsInfo | null | undefined): boolean {
  return hasPregameMarket(odds) || Boolean(readPregameCombat(odds));
}
