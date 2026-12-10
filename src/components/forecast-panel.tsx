"use client";

import { useEffect, useMemo, useState } from "react";
import type { ForecastC, RunC } from "./types";
import { Chip, cx } from "./ui";

const pct = (x: number): string => `${(x * 100).toFixed(0)}%`;
const pts = (x: number): string => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(1)} pts`;

/** Loads the slate's saved forecasts once and indexes them for their matching game cards. */
export function useForecastRows(date: string, sports: string[], runId: number) {
  const sportsKey = [...sports].sort().join(",");
  const base = `${date}|${sportsKey}`;
  const [loaded, setLoaded] = useState<{ base: string; rows: ForecastC[]; error: string | null } | null>(null);

  useEffect(() => {
    if (!sportsKey) return;
    let alive = true;
    fetch(`/api/forecasts?date=${encodeURIComponent(date)}&sports=${encodeURIComponent(sportsKey)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error ?? `HTTP ${r.status}`);
        return (j.forecasts ?? []) as ForecastC[];
      })
      .then((rows) => {
        if (alive) setLoaded({ base, rows, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setLoaded({ base, rows: [], error: e instanceof Error ? e.message : "could not load forecasts" });
      });
    return () => {
      alive = false;
    };
  }, [date, sportsKey, base, runId]);

  const current = loaded?.base === base ? loaded : null;
  const byGame = useMemo(
    () => new Map((current?.rows ?? []).map((f) => [`${f.sport}|${f.eventId}`, f])),
    [current?.rows],
  );
  return { byGame, error: current?.error ?? null, loading: !!sportsKey && !current };
}

/** Compact, saved analysis for one game. It remains visually active after the game starts because it is a snapshot. */
export function ForecastAnalysis({ forecast, card }: { forecast: ForecastC; card: RunC | null }) {
  const picks = (card?.predictions ?? []).filter((p) => p.sport === forecast.sport && p.eventId === forecast.eventId);
  const plays = picks.filter((p) => p.units > 0);
  const stake = plays.length
    ? { label: `BET ${Number(plays.reduce((sum, p) => sum + p.units, 0).toFixed(2))}u`, tone: "green" }
    : picks.length
      ? { label: "LEAN", tone: "violet" }
      : { label: "no bet", tone: "slate" };
  const gap = forecast.pMarket == null ? null : forecast.pModel - forecast.pMarket;
  const against = forecast.pMarket != null && forecast.pMarket < 0.5;

  return (
    <div className="mt-3 rounded-md border border-[#37ff8b]/20 bg-[#37ff8b]/[0.035] p-3">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#37ff8b]">saved forecast analysis · not a live update</div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone={stake.tone}>{stake.label}</Chip>
          {forecast.outcome === "win" && <Chip tone="green">right</Chip>}
          {forecast.outcome === "loss" && <Chip tone="red">wrong</Chip>}
          {against && <Chip tone="amber">market favours other side</Chip>}
        </div>
      </div>
      <div className="font-mono text-[11px] leading-relaxed text-[#b9c8dc]">
        We favour <b className="text-[#e8f1fb]">{forecast.pick}</b> at{" "}
        <b className={cx(forecast.pModel >= 0.62 ? "text-[#37ff8b]" : forecast.pModel >= 0.55 ? "text-[#39d5ff]" : "text-[#d7e3f0]")}>{pct(forecast.pModel)}</b>
        {forecast.pMarket != null ? (
          <>
            {" "}· market <b className="text-[#d7e3f0]">{pct(forecast.pMarket)}</b>{" "}
            <span className={cx(gap != null && gap >= 0.02 ? "text-[#37ff8b]" : "text-[#71839c]")}>{pts(gap ?? 0)}</span>
          </>
        ) : (
          <> · no posted moneyline to compare</>
        )}
      </div>
      {forecast.note && <div className="mt-1 font-mono text-[10px] leading-relaxed text-[#71839c]">{forecast.note}</div>}
    </div>
  );
}
