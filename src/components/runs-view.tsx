"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown, CircleCheck, Filter, Globe, Lock, RefreshCw, ScrollText,
  Star, Target, TrendingUp, Vault,
} from "lucide-react";
import type { BetC, CouncilC, PredC, RunC } from "./types";
import { CategoryChip, Chip, OutcomeChip, Panel, cx, fmtOdds } from "./ui";
import { vaultFetch, loadLlmMode } from "./keys";
import { BetControl, type BetSavePayload } from "./bet-control";
import { groupRunsByDate, predictionProfitUnits, predictionsForSection, runKind, shouldAutoScrollToExpandedDate, splitRuns, summarizeDailyLedger, toggleExpandedDate } from "./ledger";
import { LedgerExport } from "./ledger-export";
import { formatNewWarRoomPlaySummary, summarizeNewWarRoomPlays } from "@/lib/war-room-summary";

const profit = predictionProfitUnits;

function StatBlock({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <Panel className="min-w-[100px] flex-1 px-3 py-2.5">
      <div className="font-mono text-[8px] uppercase tracking-[0.22em] text-[#5f7089]">{label}</div>
      <div className={cx("mt-0.5 font-mono text-[20px] font-bold", tone)}>{value}</div>
    </Panel>
  );
}

type ViewMode = "all" | "official" | "community";
type EngineMode = "all" | "v5" | "legacy";
type Section = "ledger" | "log";

const isV5 = (p: PredC): boolean => (p.engineVersion ?? 4) >= 5;
const isModelPriced = (p: PredC): boolean => p.priceSource === "model";

const ALL_SPORT_FILTERS = ["nfl", "nba", "mlb", "nhl", "ncaaf", "ncaab", "ufc", "dwcs", "pfl"] as const;

function LedgerCommissionerDisclosure({
  council,
  predictions,
  isAdmin,
}: {
  council: CouncilC;
  predictions: PredC[];
  isAdmin: boolean;
}) {
  const summary = summarizeNewWarRoomPlays(predictions);
  const pricedProbabilities = predictions.filter(
    (pick) => pick.carried !== true && pick.units > 0 && pick.modelProb != null && Number.isFinite(pick.modelProb),
  );
  const averageProbability = pricedProbabilities.length
    ? pricedProbabilities.reduce((sum, pick) => sum + (pick.modelProb ?? 0), 0) / pricedProbabilities.length
    : null;
  const funnel = council.funnel;
  const repeats = council.repeats ?? [];
  const avoided = council.avoided ?? [];

  return (
    <details className="group mb-4 overflow-hidden rounded-md border border-white/8 bg-[#05080f]">
      <summary
        aria-label={`Show or hide commissioner analysis: ${formatNewWarRoomPlaySummary(summary)}`}
        className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 py-3 outline-none transition hover:bg-white/[0.025] focus-visible:ring-2 focus-visible:ring-[#39d5ff]/60 sm:px-4 [&::-webkit-details-marker]:hidden"
      >
        <span className="min-w-0">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#e8f1fb] sm:text-[11px]">
            {formatNewWarRoomPlaySummary(summary)}
          </span>
          <span className="mt-1 block font-mono text-[8px] uppercase tracking-[0.14em] text-[#5f7089] sm:text-[9px]">
            commissioner analysis · slate funnel · risk notes
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[#8fa3bd] group-open:hidden sm:text-[9px]">show details</span>
          <span className="hidden font-mono text-[8px] font-bold uppercase tracking-[0.12em] text-[#8fa3bd] group-open:inline sm:text-[9px]">hide details</span>
          <ChevronDown aria-hidden="true" className="h-4 w-4 text-[#5f7089] transition-transform duration-200 group-open:rotate-180 group-open:text-[#d7e3f0]" />
        </span>
      </summary>

      <div className="space-y-3 border-t border-white/6 px-3 py-3 sm:px-4 sm:py-4">
        {(council.headline || council.memo) && (
          <div className="flex items-start gap-3 border-l-2 border-white/10 pl-3">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-[#8fa3bd]" />
            <div className="min-w-0">
              {council.headline && (
                <div className={cx("font-display text-[14px] font-bold", isAdmin ? "text-[#e8f1fb]" : "text-[#8fa3bd]")}>{council.headline}</div>
              )}
              {council.memo && <p className="mt-1 text-[12px] leading-relaxed text-[#8fa3bd]">{council.memo}</p>}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded border border-white/7 bg-white/[0.02] px-3 py-2">
            <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7089]">new risk</div>
            <div className="mt-0.5 font-mono text-[15px] font-bold text-[#37ff8b]">{summary.units.toFixed(2).replace(/\.?0+$/, "")}u</div>
          </div>
          {council.exposure != null && (
            <div className="rounded border border-white/7 bg-white/[0.02] px-3 py-2">
              <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7089]">council exposure</div>
              <div className="mt-0.5 font-mono text-[15px] font-bold text-[#37ff8b]">{council.exposure.toFixed(2).replace(/\.?0+$/, "")}u</div>
            </div>
          )}
          {averageProbability != null && (
            <div className="rounded border border-white/7 bg-white/[0.02] px-3 py-2">
              <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7089]">avg win probability</div>
              <div className="mt-0.5 font-mono text-[15px] font-bold text-[#39d5ff]">{(averageProbability * 100).toFixed(0)}%</div>
            </div>
          )}
          {council.discipline && (
            <div className="rounded border border-white/7 bg-white/[0.02] px-3 py-2">
              <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#5f7089]">discipline</div>
              <div className="mt-0.5 font-mono text-[15px] font-bold uppercase text-[#d7e3f0]">{council.discipline}</div>
            </div>
          )}
        </div>

        {repeats.length > 0 && (
          <div className="border-t border-white/6 pt-3">
            <div className="mb-2 font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-[#39d5ff]">earlier picks still stand · not re-staked</div>
            <div className="flex flex-wrap gap-1.5">
              {repeats.slice(0, 8).map((repeat, index) => (
                <span key={`${repeat.firstRunId}-${index}`} className="rounded border border-[#39d5ff]/20 bg-[#39d5ff]/[0.05] px-2 py-1 font-mono text-[8px] uppercase tracking-[0.08em] text-[#7fd4f5]" title={`first released on run #${repeat.firstRunId} — counts once`}>
                  {repeat.pick} · run #{repeat.firstRunId} · {repeat.outcome}
                </span>
              ))}
            </div>
          </div>
        )}

        {funnel && (
          <div className="border-t border-white/6 pt-3">
            <div className="mb-2 font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-[#8fa3bd]">slate funnel</div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {[
                ["games", funnel.games], ["analyzed", funnel.analyzed], ["priced", funnel.priced],
                ["candidates", funnel.candidates], ["plays", funnel.plays], ["leans", funnel.leans],
              ].map(([label, value]) => (
                <div key={label} className="rounded border border-white/7 bg-white/[0.02] px-2 py-1.5">
                  <div className="font-mono text-[7px] uppercase tracking-[0.12em] text-[#5f7089]">{label}</div>
                  <div className="font-mono text-[13px] font-bold text-[#d7e3f0]">{value}</div>
                </div>
              ))}
            </div>
            {(funnel.bestEv != null || Number.isFinite(funnel.bar)) && (
              <div className="mt-2 font-mono text-[9px] text-[#5f7089]">
                {funnel.bestEv != null && <>best posted-price EV {(funnel.bestEv * 100).toFixed(1)}%</>}
                {funnel.bestEv != null && Number.isFinite(funnel.bar) && " · "}
                {Number.isFinite(funnel.bar) && <>release bar {(funnel.bar * 100).toFixed(1)}%</>}
              </div>
            )}
            {!!funnel.gaps?.length && (
              <div className="mt-2 space-y-0.5">
                {funnel.gaps.slice(0, 4).map((gap) => (
                  <div key={gap.reason} className="font-mono text-[8px] leading-relaxed text-[#5f7089]">{gap.reason}: {gap.n}</div>
                ))}
              </div>
            )}
          </div>
        )}

        {!!avoided.length && (
          <div className="border-t border-white/6 pt-3">
            <div className="mb-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-[#ffb020]">looked at · not released / risk notes</div>
            <ul className="space-y-1">
              {avoided.slice(0, 6).map((item) => (
                <li key={item} className="font-mono text-[9px] leading-relaxed text-[#5f7089]">· {item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

export default function RunsView({
  runs,
  grade,
  syncing,
  betsByPred,
  onSaveBet,
  onRemoveBet,
}: {
  runs: RunC[];
  grade: () => Promise<void> | void;
  syncing: boolean;
  betsByPred: Map<number, BetC>;
  onSaveBet: (p: BetSavePayload) => Promise<string | null>;
  onRemoveBet: (predictionId: number) => Promise<void>;
}) {
  // Ledger = runs that released something new. Log = passes, re-runs that only repeated earlier picks, and
  // failures (the rules live in ./ledger). The server keeps the two in separate windows, so idle runs can
  // never push real ones out of the Ledger.
  const [section, setSection] = useState<Section>("ledger");
  const { ledger: ledgerRuns, log: logRuns } = useMemo(() => splitRuns(runs), [runs]);
  const sectionRuns = section === "log" ? logRuns : ledgerRuns;
  const [publishing, setPublishing] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [engine, setEngine] = useState<EngineMode>("all");
  const [sportFilter, setSportFilter] = useState<string | null>(null);
  /** the pick whose bet editor is open (rendered as its own row) */
  const [editingId, setEditingId] = useState<number | null>(null);
  const matchesEngine = (p: PredC): boolean => engine === "all" || (engine === "v5" ? isV5(p) : !isV5(p));

  async function togglePublic(runId: number, currentlyPublic: boolean) {
    setPublishing(runId);
    try {
      await vaultFetch("/api/runs/public", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ runId, public: !currentlyPublic }),
      }, undefined, { llmMode: loadLlmMode() });
    } finally {
      setPublishing(null);
    }
  }

  // ---- filtering ----
  const filtered = useMemo(() => {
    let list = sectionRuns;
    if (viewMode === "official") list = list.filter((r) => r.isViewerRun);
    if (viewMode === "community") list = list.filter((r) => !r.isViewerRun);
    if (sportFilter) list = list.filter((r) => r.sports.includes(sportFilter));
    if (engine !== "all") {
      list = list.filter(
        (r) =>
          r.predictions.some((p) => (engine === "v5" ? isV5(p) : !isV5(p))) ||
          // an intentional pass belongs to the new engine
          (engine === "v5" && !r.predictions.some((p) => p.units > 0) && r.status === "completed" && !!r.council?.noPlay),
      );
    }
    return list;
  }, [sectionRuns, viewMode, sportFilter, engine]);

  // ---- stats computation ----
  function computeStats(runList: RunC[]) {
    const seen = new Set<string>();
    const preds = runList.flatMap((r) => r.predictions).filter((p) => !p.carried).filter(matchesEngine);
    let w = 0, l = 0, push = 0, pnlSum = 0, pendingCount = 0, modelPnl = 0, modelN = 0;
    let leanW = 0, leanL = 0;
    for (const p of preds) {
      // Only count each unique wager once across all runs
      const key = p.dedupeKey || `${p.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // A lean has no suggested stake: tallied on its own, never in the record or the P/L.
      if (p.units === 0) {
        if (p.outcome === "win") leanW++;
        else if (p.outcome === "loss") leanL++;
        continue;
      }
      if (p.outcome === "pending") { pendingCount++; continue; }
      if (p.outcome === "win") { w++; const g = profit(p); pnlSum += g; if (isModelPriced(p)) { modelPnl += g; modelN++; } }
      else if (p.outcome === "loss") { l++; pnlSum -= p.units; if (isModelPriced(p)) { modelPnl -= p.units; modelN++; } }
      else if (p.outcome === "push") { push++; }
    }
    const d = w + l;
    return { wins: w, losses: l, strike: d ? (w / d) * 100 : null, pnl: pnlSum, pending: pendingCount, total: seen.size, modelPnl, modelN, leanW, leanL };
  }

  // Records come from the Ledger only: a Log run releases nothing of its own, it just re-shows earlier picks.
  const officialStats = useMemo(() => computeStats(ledgerRuns.filter((r) => r.isViewerRun)), [ledgerRuns, engine]); // eslint-disable-line react-hooks/exhaustive-deps
  const communityStats = useMemo(() => computeStats(ledgerRuns.filter((r) => !r.isViewerRun)), [ledgerRuns, engine]); // eslint-disable-line react-hooks/exhaustive-deps
  const filteredStats = useMemo(() => computeStats(filtered), [filtered, engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Map of dedupeKey -> first run that staked it
  const firstStakes = useMemo(() => {
    const map = new Map<string, RunC>();
    [...runs].sort((a, b) => a.id - b.id).forEach(r => {
      r.predictions.forEach(p => {
        if (p.dedupeKey && !map.has(p.dedupeKey)) {
          map.set(p.dedupeKey, r);
        }
      });
    });
    return map;
  }, [runs]);

  // sort: Date first, then official on top
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (a.slateDate !== b.slateDate) {
        return b.slateDate.localeCompare(a.slateDate);
      }
      if (a.isViewerRun && !b.isViewerRun) return -1;
      if (!a.isViewerRun && b.isViewerRun) return 1;
      return b.id - a.id;
    });
  }, [filtered]);
  const dateGroups = useMemo(() => groupRunsByDate(sorted), [sorted]);
  // One slate date at a time; the most recent date is open initially.
  const [expandedDate, setExpandedDate] = useState<string | null>(dateGroups[0]?.date ?? null);
  const dateHeaderRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const previousExpandedDate = useRef<string | null>(expandedDate);

  // Replacing a long open day can collapse a large block above the newly selected day.
  // Scroll its header back to the top after React commits the new layout so users land
  // at the beginning of that day's runs instead of halfway down its transcript/details.
  useEffect(() => {
    const previousDate = previousExpandedDate.current;
    previousExpandedDate.current = expandedDate;
    if (!shouldAutoScrollToExpandedDate(previousDate, expandedDate)) return;

    const target = dateHeaderRefs.current.get(expandedDate!);
    if (!target) return;

    const frame = window.requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [expandedDate]);

  // ---- sports that appear in runs ----
  const activeSports = useMemo(() => {
    const set = new Set<string>();
    sectionRuns.forEach((r) => r.sports.forEach((s) => set.add(s)));
    return ALL_SPORT_FILTERS.filter((s) => set.has(s));
  }, [sectionRuns]);

  async function sync() { await grade(); }

  const st = filteredStats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ScrollText className="h-6 w-6 text-[#ffb020]" />
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight title-stroke">
          Prediction Ledger
        </h2>
        <Chip tone="amber">{filtered.length} {section === "log" ? "logged" : "runs"}</Chip>
        <button
          onClick={sync}
          disabled={syncing}
          className="clip-tag ml-auto flex items-center gap-2 border border-[#37ff8b]/40 bg-[#37ff8b]/10 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#37ff8b] transition hover:brightness-125 disabled:opacity-40"
        >
          <RefreshCw className={cx("h-3.5 w-3.5", syncing && "animate-spin")} />
          {syncing ? "settling…" : "sync & grade"}
        </button>
      </div>

      {/* ============ Ledger / Log ============ */}
      <div className="flex flex-wrap items-center gap-2">
        {([
          ["ledger", "Ledger", ledgerRuns.length, "Runs that released a new pick"],
          ["log", "Log", logRuns.length, "Passes, re-runs that only repeated earlier picks, and failed runs"],
        ] as const).map(([id, label, n, hint]) => (
          <button
            key={id}
            title={hint}
            aria-pressed={section === id}
            onClick={() => { setSection(id); setExpandedDate(null); }}
            className={cx(
              "clip-tag border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-all",
              section === id
                ? "border-[#ffb020]/45 bg-[#ffb020]/14 text-[#ffb020]"
                : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25",
            )}
          >
            {label} · {n}
          </button>
        ))}
      </div>

      {/* ============ View Mode Toggle ============ */}
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "official", "community"] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => { setViewMode(mode); setExpandedDate(null); }}
            className={cx(
              "clip-tag border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-all",
              viewMode === mode
                ? mode === "official"
                  ? "border-[#ff3d81]/45 bg-[#ff3d81]/14 text-[#ff3d81]"
                  : mode === "community"
                    ? "border-[#5f7089]/45 bg-[#5f7089]/14 text-[#8fa3bd]"
                    : "border-[#37ff8b]/45 bg-[#37ff8b]/14 text-[#37ff8b]"
                : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25",
            )}
          >
            {mode === "all" ? "All Runs" : mode === "official" ? "Official Only" : "Community Only"}
          </button>
        ))}

        <span className="mx-1 text-[#3d4c63]">|</span>

        <Filter className="h-3.5 w-3.5 text-[#5f7089]" />
        <button
          onClick={() => { setSportFilter(null); setExpandedDate(null); }}
          className={cx(
            "clip-tag border px-2 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] transition-all",
            !sportFilter
              ? "border-[#39d5ff]/45 bg-[#39d5ff]/14 text-[#39d5ff]"
              : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25",
          )}
        >
          all sports
        </button>
        {activeSports.map((sp) => (
          <button
            key={sp}
            onClick={() => { setSportFilter(sportFilter === sp ? null : sp); setExpandedDate(null); }}
            className={cx(
              "clip-tag border px-2 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] transition-all",
              sportFilter === sp
                ? "border-[#39d5ff]/45 bg-[#39d5ff]/14 text-[#39d5ff]"
                : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25",
            )}
          >
            {sp}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#5f7089]">engine</span>
        {([
          ["all", "all results", "Every pick ever released"],
          ["v5", "new engine (v5)", "Market-anchored engine: win-probability + EV picks, MMA joint model, no forced card"],
          ["legacy", "legacy (v4)", "Results from before the rewrite"],
        ] as const).map(([id, label, hint]) => (
          <button
            key={id}
            title={hint}
            onClick={() => { setEngine(id); setExpandedDate(null); }}
            className={cx(
              "clip-tag border px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] transition-all",
              engine === id ? "border-[#37ff8b]/45 bg-[#37ff8b]/14 text-[#37ff8b]" : "border-white/10 bg-white/[0.03] text-[#5f7089] hover:border-white/25",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {section === "ledger" ? (
      <>
      {/* ============ Stats Strip ============ */}
      <div className="flex flex-wrap gap-2">
        <StatBlock
          label={sportFilter ? `${sportFilter.toUpperCase()} record` : viewMode === "official" ? "official record" : viewMode === "community" ? "community record" : "overall record"}
          value={`${st.wins}–${st.losses}`}
          tone="text-[#e8f1fb]"
        />
        <StatBlock
          label="win rate"
          value={st.strike != null ? `${st.strike.toFixed(1)}%` : "—"}
          tone={st.strike != null && st.strike >= 52.4 ? "text-[#37ff8b]" : "text-[#ffb020]"}
        />
        <StatBlock label="units p/l · every pick" value={`${st.pnl >= 0 ? "+" : ""}${st.pnl.toFixed(1)}u`} tone={st.pnl >= 0 ? "text-[#37ff8b]" : "text-[#ff4757]"} />
        {st.modelN > 0 && (
          <StatBlock label="of which model-priced" value={`${st.modelPnl >= 0 ? "+" : ""}${st.modelPnl.toFixed(1)}u`} tone="text-[#ffb020]" />
        )}
        {st.leanW + st.leanL > 0 && (
          <StatBlock label="leans (no stake)" value={`${st.leanW}–${st.leanL}`} tone="text-[#9d7bff]" />
        )}
        <StatBlock label="pending" value={String(st.pending)} tone="text-[#ffb020]" />

        {/* Dynamic breakdown blocks */}
        {viewMode === "all" && !sportFilter && officialStats.total > 0 && communityStats.total > 0 && (
          <>
            <StatBlock label="official WR" value={officialStats.strike != null ? `${officialStats.strike.toFixed(1)}%` : "—"} tone={officialStats.strike != null && officialStats.strike >= 52.4 ? "text-[#ff3d81]" : "text-[#ffb020]"} />
            <StatBlock label="community WR" value={communityStats.strike != null ? `${communityStats.strike.toFixed(1)}%` : "—"} tone="text-[#8fa3bd]" />
          </>
        )}

        {sportFilter && viewMode === "all" && (
           <div className="hidden min-w-[200px] flex-1 items-center gap-3 md:flex">
             <Panel className="flex w-full items-center gap-3 px-4 py-2 border-[#39d5ff]/30">
               <TrendingUp className="h-4 w-4 text-[#39d5ff]" />
               <p className="font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#8fa3bd]">
                 viewing <span className="text-[#39d5ff] font-bold">{sportFilter.toUpperCase()}</span> performance.
                 Official: {officialStats.wins}-{officialStats.losses} ({officialStats.strike?.toFixed(1)}%) |
                 Community: {communityStats.wins}-{communityStats.losses} ({communityStats.strike?.toFixed(1)}%)
               </p>
             </Panel>
           </div>
        )}
      </div>

      <p className="font-mono text-[10px] leading-relaxed tracking-[0.04em] text-[#5f7089]">
        Units P/L here assumes <b className="text-[#8fa3bd]">every</b> pick was bet at its suggested stake and price. Model-priced picks (most MMA
        markets) use our price floor, so that part is hypothetical — your book sets the real number. What <i>you</i> actually bet, at the price you
        actually got, lives in <b className="text-[#37ff8b]">My Bets</b>. (The record window is the latest 50 runs that released a pick;
        passes and repeat-only runs live in the <b className="text-[#8fa3bd]">Log</b>.) Carried repeat references are hidden from this Ledger view because
        each slate date is already combined; use the Log when you need to inspect those repeat-run references.
      </p>
      <LedgerExport engine={engine} />
      </>
      ) : (
        <p className="font-mono text-[10px] leading-relaxed tracking-[0.04em] text-[#5f7089]">
          The Log contains separate runs that <b className="text-[#8fa3bd]">released nothing new</b>: passes, repeat-only runs and failures.
          A repeat-only run can show earlier Ledger picks as <b className="text-[#8fa3bd]">carried references</b> so you can see what still stands.
          Those are not new picks and are never counted twice. Each date groups all of its sport runs together.
        </p>
      )}

      {filtered.length === 0 && (
        <Panel className="p-10 text-center font-mono text-[12px] uppercase tracking-[0.2em] text-[#5f7089]">
          {section === "log"
            ? "nothing logged — every run so far released something"
            : viewMode === "official"
              ? "no official runs found"
              : viewMode === "community"
                ? "no community runs found"
                : logRuns.length > 0 && ledgerRuns.length === 0
                  ? "nothing released yet — the Log shows what the cluster passed on"
                  : "no runs yet — hit run the cluster in the war room"}
        </Panel>
      )}

      {/* ============ Runs grouped by slate date ============ */}
      <div className="space-y-3">
        {dateGroups.map((group) => {
          const groupOpen = expandedDate === group.date;
          const sportSet = new Set(group.runs.flatMap((run) => run.sports));
          const groupSports = [...sportSet].sort();
          const datePredictions = group.runs.flatMap((run) => run.predictions).filter((pick) =>
            matchesEngine(pick) && (!sportFilter || pick.sport.toLowerCase() === sportFilter),
          );
          const newPickKeys = new Set(
            datePredictions
              .filter((pick) => !pick.carried)
              .map((pick) => pick.dedupeKey || String(pick.id)),
          );
          const dailyStats = summarizeDailyLedger(datePredictions);
          const carriedKeys = new Set(
            group.runs.flatMap((run) => run.predictions)
              .filter((pick) => pick.carried)
              .map((pick) => pick.dedupeKey || String(pick.id)),
          );
          return (
            <Panel key={group.date} className="overflow-hidden p-0">
              <button
                ref={(node) => {
                  if (node) dateHeaderRefs.current.set(group.date, node);
                  else dateHeaderRefs.current.delete(group.date);
                }}
                data-slate-date-header={group.date}
                onClick={() => setExpandedDate((current) => toggleExpandedDate(current, group.date))}
                aria-expanded={groupOpen}
                className="scroll-mt-24 flex w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 text-left transition hover:bg-white/[0.025]"
              >
                <span className="font-display text-[16px] font-bold text-[#e8f1fb]">
                  {(() => {
                    const [year, month, day] = group.date.split("-").map(Number);
                    const localDate = new Date(year, month - 1, day);
                    return Number.isNaN(localDate.getTime()) ? group.date : localDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
                  })()}
                </span>
                <Chip tone="amber">{group.runs.length} run{group.runs.length === 1 ? "" : "s"}</Chip>
                <span className="flex flex-wrap gap-1">
                  {groupSports.map((sport) => (
                    <span key={sport} className="clip-tag border border-[#39d5ff]/25 bg-[#39d5ff]/8 px-1.5 py-px font-mono text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#39d5ff]">{sport}</span>
                  ))}
                </span>
                {section === "ledger" ? (
                  <>
                    <Chip tone="green">{newPickKeys.size} new pick{newPickKeys.size === 1 ? "" : "s"}</Chip>
                    {dailyStats.picks > 0 && (
                      <Chip tone={dailyStats.unitPnl >= 0 ? "green" : "red"} className="!tracking-[0.08em]">
                        W–L {dailyStats.wins}–{dailyStats.losses} · NET {dailyStats.unitPnl > 0 ? "+" : ""}{dailyStats.unitPnl.toFixed(1)}u
                      </Chip>
                    )}
                    {dailyStats.pending > 0 && <Chip tone="amber">{dailyStats.pending} pending</Chip>}
                    {dailyStats.pushes > 0 && <Chip tone="slate">{dailyStats.pushes} push{dailyStats.pushes === 1 ? "" : "es"}</Chip>}
                    {dailyStats.voids > 0 && <Chip tone="slate">{dailyStats.voids} void{dailyStats.voids === 1 ? "" : "s"}</Chip>}
                  </>
                ) : carriedKeys.size > 0 ? (
                  <Chip tone="cyan">{carriedKeys.size} carried reference{carriedKeys.size === 1 ? "" : "s"}</Chip>
                ) : null}
                <ChevronDown className={cx("ml-auto h-4 w-4 shrink-0 text-[#5f7089] transition-transform", groupOpen && "rotate-180")} />
              </button>

              {groupOpen && (
                <div className="space-y-3 border-t border-white/6 p-3 sm:p-4">
                  {group.runs.map((r) => {
                    const isAdmin = !!r.isViewerRun;
                    const rp = r.predictions;
                    // Ledger shows only newly released picks; Log may retain carried references for context.
                    const visibleRp = predictionsForSection(rp, section);
                    // For per-run display, only count picks whose dedupeKey first appeared in THIS run
                    const seenInRun = new Set<string>();
                    const uniqueRp = visibleRp.filter((pick) => {
                      const key = pick.dedupeKey || String(pick.id);
                      if (pick.carried) return true; // carried = shown but not re-counted
                      if (seenInRun.has(key)) return false;
                      seenInRun.add(key);
                      return true;
                    });
                    const playRp = visibleRp.filter((pick) => pick.units > 0);
                    const leanCount = visibleRp.length - playRp.length;
                    const kind = runKind(r);
                    const standing = section === "log" ? rp.filter((pick) => pick.carried).length : 0;
                    const freshPlays = playRp.filter((pick) => !pick.carried);
                    const rg = uniqueRp.filter((pick) => pick.units > 0 && pick.outcome !== "pending" && !pick.carried);
                    const rw = rg.filter((pick) => pick.outcome === "win").length;
                    const rl = rg.filter((pick) => pick.outcome === "loss").length;
                    const rpnl = uniqueRp.filter((pick) => pick.units > 0 && !pick.carried).reduce((sum, pick) => sum + profit(pick), 0);
                    const runTime = r.createdAt && !Number.isNaN(new Date(r.createdAt).getTime())
                      ? new Date(r.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
                      : null;
                    return (
                      <section
                        key={r.id}
                        className={cx("overflow-hidden rounded-md border border-white/8", !isAdmin && "border-l-2 border-l-[#3d4c63]/50")}
                      >
                        <div className={cx(
                          "flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3",
                          isAdmin ? "bg-white/[0.025]" : "bg-white/[0.015] opacity-90",
                        )}>
                          <span className="font-mono text-[11px] font-bold text-[#3d4c63]">RUN #{r.id}</span>
                          {isAdmin ? <Chip tone="magenta">Official</Chip> : <Chip tone="slate">Community</Chip>}
                          <span className="flex gap-1">
                            {r.sports.map((sport) => (
                              <span key={sport} className={cx("clip-tag border px-1.5 py-px font-mono text-[8.5px] font-bold uppercase tracking-[0.12em]", isAdmin ? "border-[#39d5ff]/25 bg-[#39d5ff]/8 text-[#39d5ff]" : "border-white/10 bg-white/[0.04] text-[#5f7089]")}>{sport}</span>
                            ))}
                          </span>
                          {runTime && <span className="font-mono text-[9px] text-[#5f7089]">{runTime}</span>}
                          {kind === "failed" && <Chip tone="red">FAILED</Chip>}
                          {kind === "nothing-new" && <Chip tone="cyan">NOTHING NEW · {standing} standing</Chip>}
                          {kind !== "nothing-new" && playRp.length === 0 && r.status === "completed" && <Chip tone="amber">PASS · no play</Chip>}
                          {kind === "released" && standing > 0 && <Chip tone="cyan">+{standing} standing</Chip>}
                          {leanCount > 0 && <Chip tone="violet">{leanCount} lean{leanCount === 1 ? "" : "s"}</Chip>}
                          {freshPlays.length > 0 && (
                            <span className="font-mono text-[11px] font-bold">
                              <span className="text-[#37ff8b]">{rw}W</span>
                              <span className="text-[#3d4c63]"> – </span>
                              <span className="text-[#ff4757]">{rl}L</span>
                              {rg.length > 0 && (
                                <span className={cx("ml-2", rpnl >= 0 ? "text-[#37ff8b]" : "text-[#ff4757]")}>
                                  {rpnl >= 0 ? "+" : ""}{rpnl.toFixed(1)}u
                                </span>
                              )}
                            </span>
                          )}
                        </div>

                        <div className={cx("border-t border-white/6 px-4 py-4", !isAdmin && "bg-white/[0.01]")}>
                          {section === "log" && standing > 0 && (
                            <div className="mb-4 rounded border border-[#39d5ff]/20 bg-[#39d5ff]/[0.045] px-3 py-2">
                              <div className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#39d5ff]">
                                Earlier Ledger picks · reference only
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#8fa3bd]">
                                These picks were first released by an earlier Ledger run and are shown because this run selected them again. They are not new picks and are not counted again in the record or units P/L.
                              </p>
                            </div>
                          )}
                          {section === "ledger" && r.council && (
                            <LedgerCommissionerDisclosure council={r.council} predictions={visibleRp} isAdmin={isAdmin} />
                          )}
                          {section === "log" && r.council?.headline && (
                            <div className="mb-4 flex items-start gap-3 border-l-2 border-[#ff3d81]/50 pl-3">
                              <Target className="mt-0.5 h-4 w-4 shrink-0 text-[#ff3d81]" />
                              <div>
                                <div className={cx("font-display text-[14px] font-bold", isAdmin ? "text-[#e8f1fb]" : "text-[#8fa3bd]")}>{r.council.headline}</div>
                                <div className="text-[12px] leading-relaxed text-[#8fa3bd]">{r.council.memo}</div>
                                {r.council.avoided?.length ? (
                                  <ul className="mt-2 space-y-0.5">
                                    {r.council.avoided.slice(0, 6).map((a) => (
                                      <li key={a} className="font-mono text-[10px] leading-snug text-[#5f7089]">· {a}</li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            </div>
                          )}

                          {visibleRp.length > 0 ? (
                            <div className="overflow-x-auto">
                              <table className="w-full min-w-[720px] border-collapse font-mono text-[11px]">
                                <thead>
                                  <tr className="text-left text-[9px] uppercase tracking-[0.2em] text-[#3d4c63]">
                                    <th className="pb-2 pr-3">#</th>
                                    <th className="pb-2 pr-3">market</th>
                                    <th className="pb-2 pr-3">pick</th>
                                    <th className="pb-2 pr-3">matchup</th>
                                    <th className="pb-2 pr-3 text-right">odds</th>
                                    <th className="pb-2 pr-3 text-right">win%</th>
                                    <th className="pb-2 pr-3 text-right">stake</th>
                                    <th className="pb-2 pr-3 text-right">result</th>
                                    <th className="pb-2 pr-3 text-right">final</th>
                                    <th className="pb-2 text-right">my bet</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleRp.map((pick) => {
                                    const firstStakeRun = pick.dedupeKey ? firstStakes.get(pick.dedupeKey) : null;
                                    const isDuplicate = firstStakeRun && firstStakeRun.id !== r.id;
                                    const firstWasAdmin = firstStakeRun?.isViewerRun;
                                    const mine = betsByPred.get(pick.id);
                                    return (
                                      <Fragment key={pick.id}>
                                        <tr className={cx(
                                          "border-t border-white/5",
                                          isDuplicate ? "text-[#5f7089] opacity-50" :
                                          !isAdmin ? "text-[#8fa3bd]" : "text-[#b8c6da]",
                                        )}>
                                          <td className="py-2 pr-3 text-[#3d4c63]">
                                            {isDuplicate ? (
                                              <span title={`already staked on run #${firstStakeRun?.id}`}>
                                                <Star className={cx("inline h-3 w-3", firstWasAdmin ? "text-[#ff3d81]" : "text-[#39d5ff]")} />
                                              </span>
                                            ) : pick.sortOrder + 1}
                                          </td>
                                          <td className="py-2 pr-3"><CategoryChip category={pick.category} /></td>
                                          <td className="max-w-[260px] py-2 pr-3">
                                            <span className={cx("font-sans text-[12px] font-semibold", isDuplicate ? "text-[#5f7089] line-through" : !isAdmin ? "text-[#8fa3bd]" : "text-[#e8f1fb]")}>
                                              {pick.pick}
                                            </span>
                                            {pick.carried && <span className="ml-2 font-mono text-[8px] uppercase tracking-wider text-[#39d5ff]">carried reference</span>}
                                            {isDuplicate && (
                                              <span className="ml-2 font-mono text-[8px] uppercase tracking-wider text-[#8fa3bd]">
                                                staked on #{firstStakeRun?.id} {firstWasAdmin ? "(Official)" : "(Community)"}
                                              </span>
                                            )}
                                          </td>
                                          <td className={cx("py-2 pr-3", !isAdmin ? "text-[#5f7089]" : "text-[#8fa3bd]")}>{pick.matchup}</td>
                                          <td className="py-2 pr-3 text-right text-[#ffb020]" title={isModelPriced(pick) ? "model price floor — your book sets the real number" : "sportsbook price"}>
                                            {fmtOdds(pick.odds)}
                                            {isModelPriced(pick) && <sup className="ml-0.5 text-[7px] font-bold uppercase text-[#ffb020]/70">model</sup>}
                                          </td>
                                          <td className="py-2 pr-3 text-right text-[#39d5ff]" title={pick.modelProb != null ? "estimated win probability" : "legacy confidence score (not a probability)"}>
                                            {pick.modelProb != null ? `${(pick.modelProb * 100).toFixed(0)}%` : <span className="text-[#5f7089]">{pick.confidence.toFixed(0)}*</span>}
                                          </td>
                                          <td className="py-2 pr-3 text-right">
                                            {pick.units === 0 ? <Chip tone="violet" className="!tracking-[0.1em]">LEAN</Chip> : `${pick.units.toFixed(2).replace(/\.?0+$/, "")}u`}
                                          </td>
                                          <td className="py-2 pr-3 text-right"><OutcomeChip outcome={pick.outcome} /></td>
                                          <td className="py-2 pr-3 text-right text-[#5f7089]">{pick.finalScore ?? "—"}</td>
                                          <td className="py-2 text-right">
                                            <button
                                              onClick={() => setEditingId(editingId === pick.id ? null : pick.id)}
                                              className={cx("whitespace-nowrap rounded border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em]", mine ? "border-[#37ff8b]/40 bg-[#37ff8b]/10 text-[#37ff8b]" : "border-white/15 text-[#8fa3bd] hover:border-[#37ff8b]/40 hover:text-[#37ff8b]")}
                                              title={mine ? "edit your tracked bet" : "log that you bet this"}
                                            >
                                              {mine ? `✓ ${mine.stake}u` : "+ bet"}
                                            </button>
                                          </td>
                                        </tr>
                                        {editingId === pick.id && (
                                          <tr className="border-t border-white/5">
                                            <td colSpan={10} className="pb-3 pt-1">
                                              <div className="max-w-xl">
                                                <BetControl
                                                  compact
                                                  defaultOpen
                                                  pick={{ id: pick.id, odds: pick.odds, units: pick.units, outcome: pick.outcome, modelProb: pick.modelProb, priceSource: pick.priceSource, minPrice: pick.minPrice }}
                                                  bet={mine}
                                                  onSave={onSaveBet}
                                                  onRemove={onRemoveBet}
                                                  onDone={() => setEditingId(null)}
                                                />
                                              </div>
                                            </td>
                                          </tr>
                                        )}
                                      </Fragment>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#5f7089]">
                              {r.status === "running"
                                ? "cluster still thinking"
                                : r.status === "failed"
                                  ? "this run failed before it released anything — the agent transcript below may say why"
                                  : r.council?.noPlay
                                    ? "the council passed — nothing cleared the bar. See the near-misses above."
                                    : "no bets released"}
                            </div>
                          )}

                          {r.trace.length > 0 && (
                            <details className="mt-4">
                              <summary className="cursor-pointer font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#5f7089] hover:text-[#d7e3f0]">
                                agent transcript ({r.trace.length} entries)
                              </summary>
                              <div className="mt-2 max-h-64 space-y-1 overflow-y-auto border border-white/8 bg-[#05080f] p-3 font-mono text-[10.5px] leading-relaxed text-[#8fa3bd]">
                                {r.trace.map((trace, i) => (
                                  <div key={i}>
                                    <span className="font-bold text-[#39d5ff]">[{trace.agent}]</span> {trace.message}
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </Panel>
          );
        })}
      </div>

      <Panel className="flex items-center gap-3 p-4">
        <TrendingUp className="h-4 w-4 shrink-0 text-[#37ff8b]" />
        <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-[#5f7089]">
          global prediction ledger · official runs (admin) appear on top in full color · community runs appear below in
          gray · ★ magenta star = community pick matches an official pick · ★ amber star = duplicate pick graded elsewhere
        </p>
        <CircleCheck className="ml-auto h-4 w-4 shrink-0 text-[#3d4c63]" />
      </Panel>
    </div>
  );
}
