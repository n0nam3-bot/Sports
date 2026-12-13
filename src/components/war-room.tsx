"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Ban, Brain, CalendarDays, CheckCircle2, CircleDot, Cpu, Flame, ChevronDown,
  Gauge, Loader2, Lock, Play, RefreshCw, ShieldAlert, Siren, Sparkles, Ticket,
  TrendingUp, Users2, XOctagon, Repeat, SlidersHorizontal, Shuffle, ToggleLeft, ToggleRight,
} from "lucide-react";
import type { BetC, Discipline, ForecastC, GameC, PredC, RunC, SlateResp } from "./types";
import { CategoryChip, Chip, ConfBar, NeonButton, OutcomeChip, Panel, PriceChip, ProbBar, TeamMark, cx, fmtOdds } from "./ui";
import { BetControl, type BetSavePayload } from "./bet-control";
import { ForecastAnalysis, useForecastRows } from "./forecast-panel";
import { MARKET_OPTIONS, optionsForSports, type MarketOption } from "@/lib/markets";
import { DISCIPLINES } from "@/lib/discipline";
import { fairAmerican } from "@/lib/edge";
import { selectPregameOdds } from "@/lib/pregame-odds";
import { summarizeNewWarRoomPlays } from "@/lib/war-room-summary";

const LAYER_DOT: Record<string, string> = {
  scout: "#39d5ff",
  analyst: "#9d7bff",
  council: "#ff3d81",
  system: "#37ff8b",
};

function etTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      timeZone: "America/New_York", hour: "numeric", minute: "2-digit",
    });
  } catch { return "—"; }
}

function restTag(days: number, b2b: boolean, threein4: boolean, travel: boolean): { label: string; tone: string } | null {
  if (b2b) return { label: travel ? "B2B+TRVL" : "B2B", tone: "red" };
  if (threein4) return { label: "3-IN-4", tone: "amber" };
  if (days >= 2) return { label: `${days}D+ REST`, tone: "green" };
  if (days === 1) return { label: "STD REST", tone: "slate" };
  return null;
}

export default function WarRoom(props: {
  date: string;
  setDate: (d: string) => void;
  sports: string[];
  allSports: readonly { id: string; label: string }[];
  toggleSport: (id: string) => void;
  markets: string[];
  setMarkets: (m: string[]) => void;
  llmMode: "off" | "on";
  setLlmMode: (mode: "off" | "on") => void;
  excludedEvents: string[];
  setExcludedEvents: (ids: string[]) => void;
  slate: SlateResp | null;
  slateLoading: boolean;
  slateError?: string | null;
  reloadSlate: () => void;
  launch: () => void;
  running: boolean;
  launching?: boolean;
  activeRun: RunC | null;
  card: RunC | null;
  discipline: Discipline;
  setDiscipline: (d: Discipline) => void;
  betsByPred: Map<number, BetC>;
  onSaveBet: (p: BetSavePayload) => Promise<string | null>;
  onRemoveBet: (predictionId: number) => Promise<void>;
}) {
  const { slate, activeRun, card } = props;
  const forecastState = useForecastRows(props.date, props.sports, card?.id ?? 0);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = consoleRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeRun?.trace.length]);

  const marketOpts = useMemo(() => optionsForSports(props.sports), [props.sports]);
  const mmaGroups = useMemo(() => {
    const groups = new Map<string, MarketOption[]>();
    for (const o of marketOpts.filter((m) => m.group === "combat")) {
      const k = o.sub ?? "MMA";
      groups.set(k, [...(groups.get(k) ?? []), o]);
    }
    return [...groups.entries()];
  }, [marketOpts]);
  const hasDerived = useMemo(
    () => props.markets.some((id) => {
      const o = MARKET_OPTIONS.find((m) => m.id === id);
      return !!o && o.group !== "combat" && o.group !== "core";
    }) || props.markets.includes("team_total"),
    [props.markets],
  );
  const toggleMarket = (id: string) =>
    props.setMarkets(props.markets.includes(id) ? props.markets.filter((x) => x !== id) : [...props.markets, id]);

  const showConsole = activeRun != null;
  const everyPick = card?.status === "completed" ? card.predictions : [];
  // A lean has no suggested stake (units 0); plays are the staked picks.
  const predictions = everyPick.filter((p) => p.units > 0);
  const leanPicks = everyPick.filter((p) => p.units === 0);
  // After a re-run the slip shows the day's whole card: this run's new plays plus earlier ones that still stand.
  // The commissioner's headline counts only what this run adds, so the exposure figure reconciles the two.
  const exposureUnits = Number(predictions.reduce((s, p) => s + p.units, 0).toFixed(2));
  const newPlaySummary = summarizeNewWarRoomPlays(predictions);
  const newUnits = newPlaySummary.units;
  const standingCount = predictions.filter((p) => p.carried).length;
  const hasStanding = standingCount > 0;
  const council = card?.council;
  const allV5 = predictions.length > 0 && predictions.every((p) => p.modelProb != null);
  const includedCount = useMemo(
    () => slate?.games.filter((g) => g.status === "pre" && !props.excludedEvents.includes(g.eventId)).length ?? 0,
    [slate, props.excludedEvents],
  );

  return (
    <div className="space-y-6">
      {/* ============ control deck ============ */}
      <Panel className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f7089]">
              <CalendarDays className="h-3.5 w-3.5 text-[#39d5ff]" /> slate date
            </label>
            <input
              type="date"
              value={props.date}
              onChange={(e) => props.setDate(e.target.value)}
              className="clip-tag border border-[#39d5ff]/25 bg-[#0d1424] px-3.5 py-2.5 font-mono text-[13px] font-bold text-[#d7e3f0] outline-none transition focus:border-[#39d5ff]/60"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f7089]">
              <Users2 className="h-3.5 w-3.5 text-[#9d7bff]" /> sports feed
            </label>
            <div className="flex flex-wrap gap-1.5">
              {props.allSports.map((s) => {
                const on = props.sports.includes(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => props.toggleSport(s.id)}
                    className={cx(
                      "clip-tag border px-3 py-2.5 font-mono text-[11px] font-bold tracking-[0.14em] transition-all",
                      on
                        ? "border-[#9d7bff]/45 bg-[#9d7bff]/14 text-[#9d7bff] shadow-[0_0_12px_-3px_rgba(157,123,255,0.5)]"
                        : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25 hover:text-[#8fa3bd]",
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full">
            <label className="mb-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f7089]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#ffb020]" /> market focus
              <span className="normal-case tracking-normal text-[#3d4c63]">
                — leave on mixed for a balanced card, or pick exactly what you want to bet
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => props.setMarkets([])}
                className={cx(
                  "clip-tag flex items-center gap-1.5 border px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] transition-all",
                  props.markets.length === 0
                    ? "border-[#37ff8b]/45 bg-[#37ff8b]/14 text-[#37ff8b] shadow-[0_0_12px_-3px_rgba(55,255,139,0.5)]"
                    : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25 hover:text-[#8fa3bd]",
                )}
              >
                <Shuffle className="h-3.5 w-3.5" /> mixed (default)
              </button>
              {marketOpts.filter((m) => m.group !== "combat").map((m) => (
                <MarketChip key={m.id} m={m} on={props.markets.includes(m.id)} toggle={toggleMarket} />
              ))}
            </div>
            {mmaGroups.length > 0 && (
              <div className="mt-3 space-y-3 border-t border-white/6 pt-3">
                <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#ff3d81]">
                  MMA markets
                  <span className="normal-case tracking-normal text-[#5f7089]">
                    {props.sports.filter((x) => ["ufc", "dwcs", "pfl"].includes(x)).map((x) => x.toUpperCase()).join(" / ")} — pick any combination
                  </span>
                </div>
                {mmaGroups.map(([sub, opts]) => {
                  const allOn = opts.every((o) => props.markets.includes(o.id));
                  return (
                    <div key={sub}>
                      <div className="mb-1.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5f7089]">
                        {sub}
                        <button
                          onClick={() =>
                            props.setMarkets(
                              allOn
                                ? props.markets.filter((id) => !opts.some((o) => o.id === id))
                                : [...new Set([...props.markets, ...opts.map((o) => o.id)])],
                            )
                          }
                          className="text-[#39d5ff]/80 hover:text-[#39d5ff]"
                        >
                          {allOn ? "none" : "all"}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {opts.map((m) => (
                          <MarketChip key={m.id} m={m} on={props.markets.includes(m.id)} toggle={toggleMarket} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {props.markets.length > 0 && (
              <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#ffc966]">
                focused card — the council only releases the {props.markets.length} selected market
                {props.markets.length === 1 ? "" : "s"} and passes entirely if none clear the bar
              </p>
            )}
            {hasDerived && (
              <p className="mt-1.5 max-w-3xl font-mono text-[10px] leading-relaxed tracking-[0.04em] text-[#8fa3bd]">
                <b className="text-[#ffb020]">Heads-up:</b> the free data feed has no posted line for team totals, halves, quarters or player props, so
                those picks are <b>model lines</b> — each says the line or price you must beat, and you should check your own book before betting.
              </p>
            )}
          </div>

          {/* discipline: the explicit volume-vs-quality dial */}
          <div className="w-full">
            <label className="mb-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f7089]">
              <Gauge className="h-3.5 w-3.5 text-[#37ff8b]" /> discipline
              <span className="normal-case tracking-normal text-[#3d4c63]">
                — fewer picks means a higher bar. passing is a valid result.
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(DISCIPLINES) as Discipline[]).map((d) => {
                const cfg = DISCIPLINES[d];
                const on = props.discipline === d;
                return (
                  <button
                    key={d}
                    onClick={() => props.setDiscipline(d)}
                    aria-pressed={on}
                    className={cx(
                      "clip-tag border px-3 py-2 text-left font-mono transition-all",
                      on
                        ? "border-[#37ff8b]/45 bg-[#37ff8b]/12 text-[#37ff8b] shadow-[0_0_12px_-3px_rgba(55,255,139,0.5)]"
                        : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25 hover:text-[#8fa3bd]",
                    )}
                  >
                    <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em]">{cfg.label}</span>
                    <span className="block text-[9px] normal-case tracking-normal opacity-80">
                      {cfg.hint} · up to {cfg.maxPicks} picks · {cfg.dailyCap}u cap
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => props.setLlmMode(props.llmMode === "on" ? "off" : "on")}
              className={cx(
                "clip-tag flex items-center gap-2 border px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] transition-all",
                props.llmMode === "on"
                  ? "border-[#37ff8b]/45 bg-[#37ff8b]/12 text-[#37ff8b]"
                  : "border-[#39d5ff]/35 bg-[#39d5ff]/10 text-[#39d5ff]",
              )}
              title="Use saved AI keys only when you explicitly enable them"
            >
              {props.llmMode === "on" ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
              llm {props.llmMode === "on" ? "enabled" : "disabled"}
            </button>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5f7089]">
              {includedCount} selected game{includedCount === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mb-0.5 ml-auto flex flex-wrap items-center gap-2.5">
            <NeonButton tone="slate" onClick={props.reloadSlate} disabled={props.slateLoading}>
              <RefreshCw className={cx("h-3.5 w-3.5", props.slateLoading && "animate-spin")} />
              scan board
            </NeonButton>
            <NeonButton
              onClick={props.launch}
              disabled={props.running || props.launching || props.slateLoading || !slate || slate.counts.pre === 0}
              className="!px-7 !py-3 text-[13px]"
            >
              {props.launching || props.running ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> cluster running…</>
              ) : (
                <><Play className="h-4 w-4" /> run the cluster</>
              )}
            </NeonButton>
          </div>
        </div>

        {props.slateError && (
          <div className="mt-4 flex items-start gap-2.5 border border-[#ff4757]/30 bg-[#ff4757]/8 px-3.5 py-3">
            <XOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#ff4757]" />
            <div className="font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.12em] text-[#ff8296]">
              slate fetch failed — {props.slateError}
              <div className="mt-1 text-[#8fa3bd] normal-case tracking-normal">
                Run the self-test at <span className="text-[#39d5ff]">/api/diag</span> to see whether the
                database, the sports feed, or the host is at fault.
              </div>
            </div>
          </div>
        )}

        {slate && slate.degraded && slate.degraded.length > 0 && (
          <div className="mt-4 flex items-center gap-2 border border-[#ffb020]/25 bg-[#ffb020]/8 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#ffc966]">
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            partial intel: {slate.degraded.join(" · ")} — agents still run on everything available
          </div>
        )}

        {/* slate vitals */}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/6 pt-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5f7089]">
          <span className="flex items-center gap-1.5"><CircleDot className="h-3 w-3 text-[#37ff8b]" />
            {slate ? `${slate.counts.pre} queued for analysis` : "board not scanned"}</span>
          <span className="flex items-center gap-1.5"><Siren className="h-3 w-3 text-[#ff3d81]" />
            {slate ? `${slate.counts.live} live — auto-skipped` : "—"}</span>
          <span className="flex items-center gap-1.5"><Lock className="h-3 w-3 text-[#ffb020]" />
            {slate ? `${slate.counts.final} final — auto-skipped` : "—"}</span>
          <span className="flex items-center gap-1.5"><Cpu className="h-3 w-3 text-[#37ff8b]" />
            {slate && slate.providers.length
              ? `swarm: ${slate.providers.join(" ・ ")}`
              : "swarm: built-in quant core — free, no keys needed. tap ADD AI KEYS up top to plug in your own gemini / grok / openrouter / ollama."}
          </span>
        </div>
      </Panel>

      {/* ============ kernel console ============ */}
      {props.launching && !activeRun && (
        <Panel className="panel-glow rise flex items-center gap-3 px-4 py-3.5">
          <Brain className="h-4 w-4 text-[#37ff8b] blink" />
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5f7089]">
            dispatching agents — server cluster is booting the run (can take ~20-50s on hosted tiers)…
          </span>
        </Panel>
      )}
      {showConsole && activeRun && (
        <Panel className={cx("rise overflow-hidden", activeRun.status === "running" && "panel-glow")}>
          <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
            <div className="flex items-center gap-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#5f7089]">
              <Brain className={cx("h-4 w-4 text-[#37ff8b]", activeRun.status === "running" && "blink")} />
              agent mesh // run #{activeRun.id} — {activeRun.slateDate}
              <Chip tone={activeRun.mode === "llm" ? "green" : "cyan"}>{activeRun.mode === "llm" ? "LLM SWARM" : "QUANT CORE"}</Chip>
            </div>
            <span className={cx("font-mono text-[10px] font-bold uppercase tracking-[0.18em]",
              activeRun.status === "running" ? "text-[#ffb020] blink" : activeRun.status === "completed" ? "text-[#37ff8b]" : "text-[#ff4757]")}>
              {activeRun.status === "running" ? "● processing" : activeRun.status}
            </span>
          </div>
          <div ref={consoleRef} className="max-h-[330px] space-y-1.5 overflow-y-auto px-4 py-3.5 font-mono text-[11.5px] leading-relaxed">
            {activeRun.trace.map((t, i) => (
              <div key={i} className="trace-line flex items-start gap-2.5" style={{ animationDelay: "0ms" }}>
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: LAYER_DOT[t.layer] ?? "#37ff8b" }} />
                <span className="shrink-0 font-bold uppercase tracking-[0.1em]" style={{ color: LAYER_DOT[t.layer] ?? "#37ff8b" }}>
                  [{t.agent}]
                </span>
                <span className={cx("text-[#b8c6da]", t.mood === "warn" && "text-[#ffb020]", t.mood === "error" && "text-[#ff4757]")}>
                  {t.message}
                </span>
              </div>
            ))}
            {activeRun.status === "running" && (
              <div className="flex items-center gap-2 pt-1 text-[#5f7089]">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="blink">agents conferring…</span>
              </div>
            )}
          </div>
        </Panel>
      )}

      {/* ============ the slip ============ */}
      {council && predictions.length > 0 && (
        <section className="rise space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Ticket className="h-6 w-6 text-[#37ff8b]" />
            <h2 className="font-display text-2xl font-bold uppercase tracking-tight title-stroke">
              The Slip <span className="text-[#37ff8b]">{"//"} {newPlaySummary.count} new play{newPlaySummary.count === 1 ? "" : "s"}</span>
            </h2>
            <Chip tone="green"><Flame className="h-3 w-3" /> council approved</Chip>
            {council.discipline && <Chip tone="slate">{council.discipline} discipline</Chip>}
            {hasStanding && <Chip tone="cyan">{standingCount} earlier standing</Chip>}
          </div>

          <Panel className="panel-glow p-4 sm:p-5">
            <details className="group">
              <summary
                aria-label={`Show or hide commissioner analysis for ${newPlaySummary.count} new plays`}
                className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg outline-none transition hover:bg-white/[0.025] focus-visible:ring-2 focus-visible:ring-[#39d5ff]/60 [&::-webkit-details-marker]:hidden"
              >
                <span className="min-w-0">
                  <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#d7e3f0] sm:text-xs">
                    {newPlaySummary.count > 0 ? `${newPlaySummary.count} play${newPlaySummary.count === 1 ? "" : "s"}` : "no new plays"}
                    {" · "}{newUnits.toFixed(2).replace(/\.?0+$/, "")}u risked
                  </span>
                  <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7089]">
                    commissioner&apos;s verdict · slate analysis · risk notes
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {hasStanding && (
                    <span className="hidden font-mono text-[9px] uppercase tracking-[0.1em] text-[#39d5ff] sm:inline">
                      {standingCount} earlier picks stand
                    </span>
                  )}
                  <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#8fa3bd] group-open:hidden">show details</span>
                  <span className="hidden font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[#8fa3bd] group-open:inline">hide details</span>
                  <ChevronDown aria-hidden="true" className="h-4 w-4 text-[#39d5ff] transition-transform duration-200 group-open:rotate-180" />
                </span>
              </summary>

              <div className="mt-4 border-t border-white/6 pt-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-3xl">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.26em] text-[#ff3d81]">commissioner&apos;s verdict</div>
                    <h3 className="mt-1 font-display text-xl font-bold text-[#d7e3f0]">{council.headline}</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#8fa3bd]">{council.memo}</p>
                  </div>
                  <div className="flex gap-5 font-mono text-right text-[11px]">
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.2em] text-[#5f7089]">total exposure</div>
                      <div className="text-xl font-bold text-[#37ff8b]">{exposureUnits}u</div>
                      {hasStanding && (
                        <div className="mt-0.5 text-[9px] tracking-[0.06em] text-[#5f7089]" title="what this run adds vs. what earlier runs already put on the ledger">
                          {newUnits}u new · {Number((exposureUnits - newUnits).toFixed(2))}u on ledger
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-[9px] uppercase tracking-[0.2em] text-[#5f7089]">{allV5 ? "avg win prob" : "avg conf"}</div>
                      <div className="text-xl font-bold text-[#39d5ff]">
                        {(predictions.reduce((s, p) => s + (p.modelProb != null ? p.modelProb * 100 : p.confidence), 0) / predictions.length).toFixed(0)}
                        {allV5 ? "%" : ""}
                      </div>
                    </div>
                  </div>
                </div>
                {!!council.repeats?.length && (
                  <div className="mt-3 border-t border-white/6 pt-3">
                    <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#39d5ff]">
                      <Repeat className="h-3.5 w-3.5" /> already on your ledger — not re-staked
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {council.repeats.slice(0, 8).map((r, i) => (
                        <span
                          key={i}
                          className="clip-tag border border-[#39d5ff]/20 bg-[#39d5ff]/6 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#7fd4f5]"
                          title={`first released on run #${r.firstRunId} — counts once`}
                        >
                          {r.pick} · run #{r.firstRunId} · {r.outcome}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <Funnel council={council} />
                <Passed items={council.avoided} />
              </div>
            </details>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            {predictions.map((p, i) => (
              <BetCard key={p.id} rank={i + 1} p={p} bet={props.betsByPred.get(p.id)} onSave={props.onSaveBet} onRemove={props.onRemoveBet} />
            ))}
          </div>
        </section>
      )}

      {council && predictions.length === 0 && card?.status === "completed" && (
        <Panel className="rise p-5">
          <div className="flex items-start gap-3">
            <Ban className="mt-0.5 h-5 w-5 shrink-0 text-[#ffb020]" />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold">{council.headline}</div>
              <div className="mt-1 text-[13px] leading-relaxed text-[#8fa3bd]">{council.memo}</div>
              {props.discipline !== "loose" && (
                <button
                  onClick={() => props.setDiscipline("loose")}
                  className="clip-tag mt-3 border border-[#ffb020]/30 bg-[#ffb020]/10 px-3 py-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#ffb020] transition hover:brightness-125"
                >
                  lower the bar (loose) and run again
                </button>
              )}
            </div>
          </div>
          <Funnel council={council} />
          <Passed items={council.avoided} />
        </Panel>
      )}

      {/* ============ leans: positive but below the bar, no stake suggested ============ */}
      {council && leanPicks.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-[20px] font-bold uppercase tracking-tight text-[#b9a4ff]">
              Leans <span className="text-[#9d7bff]">{"//"} {leanPicks.length}</span>
            </h3>
            <Chip tone="violet">no stake suggested</Chip>
          </div>
          <p className="max-w-3xl font-mono text-[11px] leading-relaxed text-[#8fa3bd]">
            A lean is a small positive edge that isn&apos;t strong or confirmed enough to recommend. They&apos;re graded separately — they never touch the
            Ledger&apos;s record or P/L — so over time you can see whether the bar is set right. Bet one only if you want to, and log it in My Bets.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {leanPicks.map((p, i) => (
              <BetCard key={p.id} rank={i + 1} p={p} bet={props.betsByPred.get(p.id)} onSave={props.onSaveBet} onRemove={props.onRemoveBet} />
            ))}
          </div>
        </div>
      )}

      {/* ============ slate board ============ */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Activity className="h-6 w-6 text-[#39d5ff]" />
          <h2 className="font-display text-2xl font-bold uppercase tracking-tight title-stroke">
            Tonight&apos;s Board
          </h2>
          {slate && <Chip tone="cyan">{slate.counts.total} games scanned</Chip>}
          {props.slateLoading && <Loader2 className="h-4 w-4 animate-spin text-[#39d5ff]" />}
          {forecastState.error && <span className="font-mono text-[9px] text-[#ff8296]">forecast data unavailable: {forecastState.error}</span>}
        </div>

        {!slate && !props.slateLoading && (
          <Panel className="p-8 text-center font-mono text-[12px] uppercase tracking-[0.2em] text-[#5f7089]">
            select date + sports · hit scan board
          </Panel>
        )}
        {slate && slate.games.length === 0 && (
          <Panel className="p-8 text-center">
            <XOctagon className="mx-auto mb-2 h-6 w-6 text-[#ffb020]" />
            <div className="font-mono text-[12px] uppercase tracking-[0.2em] text-[#8fa3bd]">
              no games scheduled for {props.date} in {props.sports.map((s) => s.toUpperCase()).join(" / ")}
            </div>
            <div className="mx-auto mt-3 max-w-xl text-[12px] leading-relaxed text-[#5f7089]">
              This is the league&apos;s calendar, not an error — off-day or off-season. Leagues run:
              <span className="text-[#39d5ff]"> NFL/NCAAF</span> Sep–Jan ·
              <span className="text-[#9d7bff]"> NBA/NCAAB/NHL</span> Oct–Jun ·
              <span className="text-[#ffb020]"> MLB</span> Mar–Oct. Try tomorrow&apos;s date, or select
              several sports at once to find a live board.
            </div>
          </Panel>
        )}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {slate?.games.map((g) => (
            <GameCard
              key={`${g.sport}-${g.eventId}`}
              g={g}
              forecast={forecastState.byGame.get(`${g.sport}|${g.eventId}`)}
              card={card}
              excluded={props.excludedEvents.includes(g.eventId)}
              toggleExcluded={() =>
                props.setExcludedEvents(
                  props.excludedEvents.includes(g.eventId)
                    ? props.excludedEvents.filter((id) => id !== g.eventId)
                    : [...props.excludedEvents, g.eventId],
                )
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}

/* ================= bet card ================= */

function BetCard({
  rank,
  p,
  bet,
  onSave,
  onRemove,
}: {
  rank: number;
  p: PredC;
  bet?: BetC;
  onSave: (b: BetSavePayload) => Promise<string | null>;
  onRemove: (predictionId: number) => Promise<void>;
}) {
  const lean = p.units === 0;
  const hot = !lean && rank <= 3 && p.outcome === "pending";
  const v5 = p.modelProb != null;
  const model = p.priceSource === "model";
  const fair = v5 ? fairAmerican(p.modelProb!) : null;
  return (
    <Panel className={cx("rise flex flex-col gap-3 p-4", hot && "panel-glow")} >
      <div className="flex items-center gap-3">
        <span className={cx(
          "font-display text-[34px] font-bold leading-none",
          lean ? "text-[#6f5bb8]" : rank <= 3 ? "text-[#37ff8b]" : "text-[#2b3a52]",
          p.outcome === "win" && "text-[#37ff8b]",
          p.outcome === "loss" && "text-[#ff4757]/70",
        )}>
          {lean ? `L${rank}` : String(rank).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryChip category={p.category} />
            {v5 && <PriceChip source={p.priceSource} />}
            {lean && <Chip tone="violet">LEAN</Chip>}
          </div>
          <div className="mt-1 font-display text-[15px] font-bold leading-snug text-[#e8f1fb]">{p.pick}</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <OutcomeChip outcome={p.outcome} />
          {p.carried && (
            <span
              className="clip-tag border border-[#39d5ff]/25 bg-[#39d5ff]/8 px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[#7fd4f5]"
              title="already staked on an earlier run — shown here but graded once"
            >
              already staked
            </span>
          )}
          {p.isDuplicate && p.canonRunId && (
            <span
              className="clip-tag border border-[#5f7089]/30 bg-[#5f7089]/8 px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[#8fa3bd]"
              title={`same pick as run #${p.canonRunId} — graded there, not here`}
            >
              ★ same as run #{p.canonRunId}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#5f7089]">
        <span className="text-[#d7e3f0]">{p.matchup}</span>
        <span>{etTime(p.startTime)} ET</span>
        {model && p.minPrice != null ? (
          <span className="text-[#ffb020]" title="Model price: your book sets the real number. Don't take a worse price than this.">
            play at {fmtOdds(p.minPrice)} or better
          </span>
        ) : (
          <span className="text-[#ffb020]">odds {fmtOdds(p.odds)}</span>
        )}
        {lean ? (
          <span className="text-[#9d7bff]">no stake suggested</span>
        ) : (
          <span className="text-[#37ff8b]">{p.units.toFixed(2).replace(/\.?0+$/, "")}u suggested</span>
        )}
      </div>

      {v5 ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <ProbBar value={p.modelProb! * 100} />
          <span className="font-mono text-[10.5px] text-[#8fa3bd]">
            {p.marketProb != null && <>market {(p.marketProb * 100).toFixed(1)}% · </>}
            fair {fair != null ? fmtOdds(fair) : "—"}
            {!model && p.edge ? <> · <b className={p.edge > 0 ? "text-[#37ff8b]" : "text-[#ff4757]"}>EV {p.edge > 0 ? "+" : ""}{p.edge.toFixed(1)}%</b></> : null}
          </span>
        </div>
      ) : (
        <ConfBar value={p.confidence} />
      )}

      <p className="text-[12px] leading-relaxed text-[#8fa3bd]">{p.reasoning}</p>

      <div className="flex flex-wrap items-center gap-1 border-t border-white/6 pt-2.5">
        <span className="mr-1 font-mono text-[9px] uppercase tracking-[0.2em] text-[#3d4c63]">backed by</span>
        {p.agents.slice(0, 8).map((a) => (
          <span key={a} className="clip-tag border border-white/10 bg-white/[0.04] px-1.5 py-px font-mono text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#8fa3bd]">{a}</span>
        ))}
        {p.finalScore && (
          <span className="ml-auto flex items-center gap-1 font-mono text-[10px] font-bold text-[#5f7089]">
            <CheckCircle2 className="h-3 w-3 text-[#37ff8b]" /> {p.finalScore}
          </span>
        )}
      </div>

      <BetControl
        pick={{ id: p.id, odds: p.odds, units: p.units, outcome: p.outcome, modelProb: p.modelProb, priceSource: p.priceSource, minPrice: p.minPrice }}
        bet={bet}
        onSave={onSave}
        onRemove={onRemove}
      />
    </Panel>
  );
}

function FunnelStep({ n, label }: { n: number; label: string }) {
  return (
    <span className="whitespace-nowrap">
      <b className="text-[#e8f1fb]">{n}</b> {label}
    </span>
  );
}

/** Where the slate went. Makes "why so few picks?" answerable at a glance. */
function Funnel({ council }: { council: NonNullable<RunC["council"]> }) {
  const f = council.funnel;
  if (!f) return null;
  return (
    <div className="mt-3 border-t border-white/6 pt-3">
      <div className="mb-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#5f7089]">how the slate was filtered</div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#8fa3bd]">
        <FunnelStep n={f.games} label="games" /> <span className="text-[#3d4c63]">→</span>
        <FunnelStep n={f.priced} label="priced" /> <span className="text-[#3d4c63]">→</span>
        <FunnelStep n={f.candidates} label="candidates" /> <span className="text-[#3d4c63]">→</span>
        <span className="whitespace-nowrap">
          <b className="text-[#37ff8b]">{f.plays}</b> play{f.plays === 1 ? "" : "s"}
        </span>
        {f.leans > 0 && (
          <>
            <span className="text-[#3d4c63]">+</span>
            <span className="whitespace-nowrap"><b className="text-[#9d7bff]">{f.leans}</b> lean{f.leans === 1 ? "" : "s"}</span>
          </>
        )}
        {!!f.repeats && (
          <>
            <span className="text-[#3d4c63]">+</span>
            <span className="whitespace-nowrap"><b className="text-[#39d5ff]">{f.repeats}</b> already on your ledger</span>
          </>
        )}
      </div>
      {f.bestEv != null && (
        <div className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-[#5f7089]">
          Best expected value on the whole board:{" "}
          <b className={f.bestEv >= f.bar ? "text-[#37ff8b]" : f.bestEv >= 0 ? "text-[#39d5ff]" : "text-[#ff8296]"}>
            {f.bestEv >= 0 ? "+" : ""}
            {(f.bestEv * 100).toFixed(1)}%
          </b>{" "}
          · a play needs +{(f.bar * 100).toFixed(1)}% after the vig.
          {f.bestEv < 0 && " Every posted price was at or above fair — there was nothing to beat."}
        </div>
      )}
      {f.gaps.length > 0 && (
        <div className="mt-1.5 font-mono text-[10.5px] leading-relaxed text-[#ffb020]">
          Couldn&apos;t be priced: {f.gaps.map((g) => `${g.n}× ${g.reason}`).join("; ")}.
        </div>
      )}
    </div>
  );
}

/** Near-misses and data gaps: what the council looked at but did not release, and why. */
function Passed({ items }: { items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-3 border-t border-white/6 pt-3">
      <div className="mb-1.5 flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#ff8296]">
        <ShieldAlert className="h-3 w-3" /> looked at, not released
      </div>
      <ul className="space-y-1">
        {items.slice(0, 10).map((a) => (
          <li key={a} className="font-mono text-[10.5px] leading-snug text-[#8fa3bd]">
            <span className="text-[#ff4757]/70">· </span>{a}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MarketChip({ m, on, toggle }: { m: MarketOption; on: boolean; toggle: (id: string) => void }) {
  return (
    <button
      title={m.hint}
      aria-pressed={on}
      onClick={() => toggle(m.id)}
      className={cx(
        "clip-tag border px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] transition-all",
        on
          ? "border-[#ffb020]/50 bg-[#ffb020]/14 text-[#ffb020] shadow-[0_0_12px_-3px_rgba(255,176,32,0.5)]"
          : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25 hover:text-[#8fa3bd]",
      )}
    >
      {m.label}
    </button>
  );
}

/* ================= game card ================= */

function GameCard({
  g,
  forecast,
  card,
  excluded,
  toggleExcluded,
}: {
  g: GameC;
  forecast?: ForecastC;
  card: RunC | null;
  excluded: boolean;
  toggleExcluded: () => void;
}) {
  const dead = g.status !== "pre";
  const o = g.odds;
  const pregameSelection = selectPregameOdds({
    status: g.status,
    current: o,
    saved: g.pregameOdds ?? null,
    forecastHomeML: forecast?.homeML,
    forecastAwayML: forecast?.awayML,
    forecastProvider: forecast?.oddsProvider,
  });
  const pregameOdds = pregameSelection.odds;
  const pregameMl = {
    homeML: pregameOdds?.homeML ?? null,
    awayML: pregameOdds?.awayML ?? null,
  };
  const missingMarket = pregameSelection.source === "unavailable" ? "not captured" : "—";
  const spreadLabel = pregameOdds?.details?.trim() || (pregameOdds?.homeSpread != null
    ? `${g.home.abbr} ${pregameOdds.homeSpread > 0 ? "+" : ""}${pregameOdds.homeSpread}`
    : missingMarket);
  const teamTotalsLabel = pregameOdds?.homeTeamTotal != null && pregameOdds.awayTeamTotal != null
    ? `${g.away.abbr} ${pregameOdds.awayTeamTotal} · ${g.home.abbr} ${pregameOdds.homeTeamTotal}`
    : missingMarket;
  const homeRest = g.rest ? restTag(g.rest.homeDays, g.rest.homeB2B, g.rest.home3in4, g.rest.homeTravel) : null;
  const awayRest = g.rest ? restTag(g.rest.awayDays, g.rest.awayB2B, g.rest.away3in4, g.rest.awayTravel) : null;

  return (
    <Panel className="relative overflow-hidden p-4">
      {/* header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#39d5ff]">{g.sportLabel}</span>
          {g.status === "pre" && (
            <button
              onClick={toggleExcluded}
              className={cx(
                "clip-tag border px-1.5 py-px font-mono text-[8px] font-bold uppercase tracking-[0.14em] transition-all",
                excluded
                  ? "border-[#ff4757]/35 bg-[#ff4757]/10 text-[#ff8296]"
                  : "border-[#37ff8b]/30 bg-[#37ff8b]/8 text-[#37ff8b]",
              )}
              title={excluded ? "excluded from analysis" : "included in analysis"}
            >
              {excluded ? "excluded" : "included"}
            </button>
          )}
        </div>
        {g.status === "pre" ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5f7089]">{etTime(g.startTime)} ET</span>
        ) : g.status === "in" ? (
          <span className="flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#ff3d81]">
            <span className="blink h-1.5 w-1.5 rounded-full bg-[#ff3d81]" /> live
          </span>
        ) : (
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffb020]">{g.statusDetail || "final"}</span>
        )}
      </div>

      {/* Full pregame quote is frozen at kickoff and never replaced by live prices. */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.16em]">
        <span className="text-[#8fa3bd]">pregame odds snapshot</span>
        <span className="text-[#5f7089]">
          {pregameSelection.source === "saved"
            ? `${pregameOdds?.provider || "sportsbook"} · saved`
            : pregameSelection.source === "feed"
              ? `${pregameOdds?.provider || "sportsbook feed"} · captured pregame`
              : pregameSelection.source === "forecast"
                ? `${pregameOdds?.provider || "legacy forecast"} · moneyline only`
                : "no pregame snapshot captured"}
        </span>
      </div>
      {/* teams */}
      <div className="space-y-2.5">
        {[
          { t: g.away, ml: pregameMl.awayML, rest: awayRest, away: true },
          { t: g.home, ml: pregameMl.homeML, rest: homeRest, away: false },
        ].map(({ t, ml, rest, away }) => (
          <div key={t.abbr + away} className="flex items-center gap-3">
            {g.combat ? (
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border border-[#ff3d81]/25 bg-[#ff3d81]/8 font-mono text-[10px] font-bold text-[#ff3d81]">
                {away ? "A" : "B"}
              </span>
            ) : (
              <TeamMark src={t.logo} abbr={t.abbr} size={38} />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-display text-[14.5px] font-bold text-[#e8f1fb]">{t.name}</span>
                {rest && <Chip tone={rest.tone} className={cx("!px-1.5 !text-[8.5px]", dead && "opacity-55 saturate-50")}>{rest.label}</Chip>}
              </div>
              <div className={cx("font-mono text-[10px] uppercase tracking-[0.12em] text-[#5f7089]", dead && "opacity-55 saturate-50")}>
                {t.record}{away && t.awayRecord ? ` · road ${t.awayRecord}` : ""}{!away && t.homeRecord ? ` · home ${t.homeRecord}` : ""}
              </div>
            </div>
            {g.combat && ml == null ? (
              (() => {
                const fm = away ? g.combat.model.fairAwayML : g.combat.model.fairHomeML;
                const pr = away ? g.combat.model.pAway : g.combat.model.pHome;
                return (
                  <span className="text-right">
                    <span className={cx("block font-mono text-[12px] font-bold", fm < 0 ? "text-[#37ff8b]" : "text-[#8fa3bd]")}>
                      {fm > 0 ? `+${fm}` : fm}
                    </span>
                    <span className="block font-mono text-[8.5px] uppercase tracking-[0.1em] text-[#3d4c63]">
                      {(pr * 100).toFixed(0)}% model
                    </span>
                  </span>
                );
              })()
            ) : (
              <span className={cx("font-mono text-[12px] font-bold", ml == null ? "text-[#3d4c63]" : ml < 0 ? "text-[#37ff8b]" : "text-[#8fa3bd]")}>
                {ml == null ? "—" : ml > 0 ? `+${ml}` : ml}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* market strip */}
      {g.combat ? (
        <>
          <div className="mt-3 grid grid-cols-4 gap-1.5 border-t border-white/6 pt-3 font-mono text-center">
            <div className="rounded bg-white/[0.03] px-1 py-1.5">
              <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">division</div>
              <div className="text-[10px] font-bold text-[#ff3d81]">{g.combat.weightClass}</div>
            </div>
            <div className="rounded bg-white/[0.03] px-1 py-1.5">
              <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">rounds</div>
              <div className="text-[10px] font-bold text-[#9d7bff]">{g.combat.scheduledRounds}</div>
            </div>
            <div className="rounded bg-white/[0.03] px-1 py-1.5" title="model price that the fight ends inside the distance">
              <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">finish</div>
              <div className="text-[10px] font-bold text-[#37ff8b]">
                {g.combat.model.fairFinish > 0 ? `+${g.combat.model.fairFinish}` : g.combat.model.fairFinish}
              </div>
            </div>
            <div className="rounded bg-white/[0.03] px-1 py-1.5" title="model price on the round total">
              <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">o{g.combat.model.roundLine} rds</div>
              <div className="text-[10px] font-bold text-[#39d5ff]">
                {g.combat.model.fairRoundsOver > 0 ? `+${g.combat.model.fairRoundsOver}` : g.combat.model.fairRoundsOver}
              </div>
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#5f7089]">
            <Gauge className="h-3 w-3 text-[#ffb020]" />
            {g.combat.priceSource === "espn"
              ? "moneyline from ESPN · other markets are model prices"
              : "model prices — ESPN publishes no MMA lines"}
            <span className={cx("ml-1 rounded px-1 py-px", g.combat.model.statsUsed ? "text-[#37ff8b]" : "text-[#ff8296]")}>
              · {g.combat.model.statsUsed ? "career stats" : "records only"}
            </span>
          </div>
        </>
      ) : (
      <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/6 pt-3 font-mono text-center">
        <div className="rounded bg-white/[0.03] px-1 py-1.5" title="Saved pregame point spread and original spread prices, when supplied by the book.">
          <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">spread</div>
          <div className="text-[11px] font-bold text-[#39d5ff]">{spreadLabel}</div>
          {(pregameOdds?.homeSpreadOdds != null || pregameOdds?.awaySpreadOdds != null) && (
            <div className="mt-0.5 text-[9px] text-[#71839c]">
              {g.home.abbr} {pregameOdds.homeSpreadOdds != null ? fmtOdds(pregameOdds.homeSpreadOdds) : "—"} · {g.away.abbr} {pregameOdds.awaySpreadOdds != null ? fmtOdds(pregameOdds.awaySpreadOdds) : "—"}
            </div>
          )}
        </div>
        <div className="rounded bg-white/[0.03] px-1 py-1.5" title="Saved pregame game total and original over/under prices, when supplied by the book.">
          <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">total</div>
          <div className="text-[11px] font-bold text-[#9d7bff]">{pregameOdds?.overUnder ?? missingMarket}</div>
          {(pregameOdds?.overOdds != null || pregameOdds?.underOdds != null) && (
            <div className="mt-0.5 text-[9px] text-[#71839c]">
              O {pregameOdds.overOdds != null ? fmtOdds(pregameOdds.overOdds) : "—"} · U {pregameOdds.underOdds != null ? fmtOdds(pregameOdds.underOdds) : "—"}
            </div>
          )}
        </div>
        <div className="rounded bg-white/[0.03] px-1 py-1.5" title={pregameOdds?.teamTotalsDerived ? "Derived from the pregame game total and spread; not separately posted by the book." : "Saved pregame team totals."}>
          <div className="text-[8.5px] uppercase tracking-[0.18em] text-[#3d4c63]">tm totals</div>
          <div className="text-[10px] font-bold text-[#8fa3bd]">{teamTotalsLabel}</div>
          {pregameOdds?.teamTotalsDerived && <div className="mt-0.5 text-[8px] text-[#5f7089]">derived</div>}
        </div>
      </div>
      )}

      {/* Supporting pregame context fades after kickoff; sportsbook prices and market lines above remain readable. */}
      <div className={cx(dead && "opacity-55 saturate-50")}>
      {(g.context.awayProbables.length > 0 || g.context.homeProbables.length > 0 || g.context.notes.length > 0) && (
        <div className="mt-2.5 space-y-1.5 border-t border-white/6 pt-2.5">
          {g.context.awayProbables.length > 0 || g.context.homeProbables.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {g.context.awayProbables.map((p) => (
                <span key={`a-${p.name}`} className="clip-tag border border-[#39d5ff]/20 bg-[#39d5ff]/8 px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-[#7fd4f5]" title={p.record || p.role}>
                  {g.away.abbr} {p.position || p.role}: {p.shortName}{p.record ? ` ${p.record}` : ""}
                </span>
              ))}
              {g.context.homeProbables.map((p) => (
                <span key={`h-${p.name}`} className="clip-tag border border-[#39d5ff]/20 bg-[#39d5ff]/8 px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-[#7fd4f5]" title={p.record || p.role}>
                  {g.home.abbr} {p.position || p.role}: {p.shortName}{p.record ? ` ${p.record}` : ""}
                </span>
              ))}
            </div>
          ) : null}
          {g.context.notes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {g.context.notes.slice(0, 3).map((n) => (
                <span key={n} className="clip-tag border border-white/10 bg-white/[0.04] px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-[#8fa3bd]">
                  {n}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* injuries */}
      <InjuryList injuries={g.injuries} />
      </div>

      {forecast && <ForecastAnalysis forecast={forecast} card={card} />}
    </Panel>
  );
}

/* ================= expandable injury list ================= */

function InjuryList({ injuries }: { injuries: { team: string; player: string; status: string; detail: string }[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!injuries.length) return null;
  const shown = expanded ? injuries : injuries.slice(0, 3);
  const hasMore = injuries.length > 3;
  return (
    <div className="mt-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <ShieldAlert className="h-3 w-3 text-[#ffb020]" />
        {shown.map((inj) => (
          <span
            key={inj.player}
            className="clip-tag border border-[#ffb020]/20 bg-[#ffb020]/8 px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-[#ffc966]"
            title={`${inj.player} — ${inj.status}${inj.detail ? ` (${inj.detail})` : ""}`}
          >
            {inj.player} · {inj.status}{inj.detail ? ` · ${inj.detail}` : ""}
          </span>
        ))}
        {hasMore && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="font-mono text-[9px] uppercase text-[#39d5ff] hover:text-[#7fd4f5] transition"
          >
            {expanded ? "show less" : `+${injuries.length - 3} more — tap to expand`}
          </button>
        )}
      </div>
    </div>
  );
}
