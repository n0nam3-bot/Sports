import type { OddsInfo } from "./espn";

export type PregameOddsSource = "feed" | "saved" | "forecast" | "unavailable";
export type PregameGameStatus = "pre" | "in" | "post";

export interface PregameOddsSelection {
  odds: OddsInfo | null;
  source: PregameOddsSource;
}

/** A quote is useful when it contains at least one actual market line or price. */
export function hasPregameMarket(odds: OddsInfo | null | undefined): odds is OddsInfo {
  if (!odds) return false;
  return [
    odds.homeSpread,
    odds.homeSpreadOdds,
    odds.awaySpreadOdds,
    odds.homeML,
    odds.awayML,
    odds.overUnder,
    odds.overOdds,
    odds.underOdds,
    odds.homeTeamTotal,
    odds.awayTeamTotal,
  ].some((value) => value != null && Number.isFinite(value)) || Boolean(odds.details?.trim());
}

/** Counts fields present, allowing a richer saved pregame quote to beat a later partial feed response. */
export function pregameOddsCoverage(odds: OddsInfo | null | undefined): number {
  if (!odds) return 0;
  return [
    odds.details?.trim() ? 1 : 0,
    odds.homeSpread,
    odds.homeSpreadOdds,
    odds.awaySpreadOdds,
    odds.homeML,
    odds.awayML,
    odds.overUnder,
    odds.overOdds,
    odds.underOdds,
    odds.homeTeamTotal,
    odds.awayTeamTotal,
  ].filter((value) => value != null).length;
}

/**
 * Select only pregame quotes for historical display. Once a game starts, a current feed quote is
 * ignored: only the persisted pregame snapshot (or the legacy forecast moneyline fallback) is used.
 */
export function selectPregameOdds(input: {
  status: PregameGameStatus;
  current?: OddsInfo | null;
  saved?: OddsInfo | null;
  forecastHomeML?: number | null;
  forecastAwayML?: number | null;
  forecastProvider?: string | null;
}): PregameOddsSelection {
  const current = hasPregameMarket(input.current) ? input.current : null;
  const saved = hasPregameMarket(input.saved) ? input.saved : null;

  if (input.status === "pre" && current && (!saved || pregameOddsCoverage(current) >= pregameOddsCoverage(saved))) {
    return { odds: current, source: "feed" };
  }
  if (saved) return { odds: saved, source: "saved" };

  // Forecast rows created before full-market snapshots only retained the two moneylines.
  if (input.forecastHomeML != null && input.forecastAwayML != null) {
    return {
      odds: {
        provider: input.forecastProvider ?? "",
        details: "",
        homeSpread: null,
        homeSpreadOdds: null,
        awaySpreadOdds: null,
        homeML: input.forecastHomeML,
        awayML: input.forecastAwayML,
        overUnder: null,
        overOdds: null,
        underOdds: null,
        homeTeamTotal: null,
        awayTeamTotal: null,
        teamTotalsDerived: false,
      },
      source: "forecast",
    };
  }
  return { odds: null, source: "unavailable" };
}
