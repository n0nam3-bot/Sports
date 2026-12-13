"use client";

import { useState } from "react";
import {
  Activity, ArrowUpRight, BookOpen, Brain, Cpu, Crosshair, Gavel, History, Hourglass, LineChart,
  RotateCcw, Scale, Save, ShieldCheck, Stethoscope, Swords, Wrench, GitCommitVertical,
  Sigma, Eye,
} from "lucide-react";
import type { AgentC, PlaybookC, PlaybookHistoryC, PlaybookRecordC, StandingC } from "./types";
import type { ShadowBucketSummary, ShadowAuditSummary } from "@/lib/shadow-evaluation";
import { Chip, LadderBar, Panel, cx } from "./ui";
import { vaultFetch } from "./keys";

const ICONS: Record<string, typeof Brain> = {
  "expert-nfl": Swords,
  "expert-nba": Swords,
  "expert-mlb": Swords,
  "expert-nhl": Swords,
  "expert-mma": Swords,
  "expert-ncaaf": Swords,
  "expert-ncaab": Swords,
  "scout-quant": Sigma,
  "scout-medic": Stethoscope,
  "scout-chrono": Hourglass,
  "scout-sharp": LineChart,
  "scout-props": Crosshair,
  "analyst-stratega": Brain,
  "analyst-contrarian": Scale,
  "council-historian": BookOpen,
  "council-commissioner": Gavel,
  "council-risk": ShieldCheck,
};

function tierOf(rating: number): { name: string; tone: string } {
  if (rating >= 1650) return { name: "GRANDMASTER", tone: "magenta" };
  if (rating >= 1580) return { name: "ELITE SHARP", tone: "cyan" };
  if (rating >= 1540) return { name: "PRO", tone: "green" };
  if (rating >= 1490) return { name: "JOURNEYMAN", tone: "slate" };
  if (rating >= 1440) return { name: "ROOKIE", tone: "amber" };
  return { name: "ON TRIAL", tone: "red" };
}

const LAYER_META: Record<string, { title: string; tone: string; blurb: string }> = {
  scout: {
    title: "Layer 01 — Scout Division",
    tone: "cyan",
    blurb: "Signal producers and sport specialists. An agent is credited only on picks its own signal backed, so each builds its own record.",
  },
  analyst: {
    title: "Layer 02 — Analyst Desk",
    tone: "violet",
    blurb: "Challengers. Credited on converged and contrarian picks; with LLM keys on they can trim or veto a candidate — with a concrete reason, within hard limits.",
  },
  council: {
    title: "Layer 03 — War Council",
    tone: "magenta",
    blurb: "Gates and unit management: track-record gating, card assembly, fractional-Kelly sizing. Passing is a valid decision.",
  },
};

const STANDING: Record<StandingC["status"], { label: string; tone: string }> = {
  new: { label: "new · not judged yet", tone: "slate" },
  on_track: { label: "on track", tone: "green" },
  slipping: { label: "slipping", tone: "amber" },
  slacking: { label: "slacking", tone: "red" },
};

const SOURCE: Record<string, string> = {
  builtin: "built-in",
  handtune: "hand-tuned by the owner",
  reset: "reset to built-in",
  restore: "restored",
  auto: "automatic upgrade",
  archived: "archived",
};

const pctText = (x: number | null): string => (x == null ? "—" : `${x.toFixed(0)}%`);
const dayOf = (iso: string): string => iso.slice(0, 10);

/** W – L – P · V voids · win %, the same everywhere a playbook's record is shown. */
function RecordLine({ r, className }: { r: PlaybookRecordC; className?: string }) {
  return (
    <span className={className}>
      <span className="font-bold text-[#37ff8b]">{r.wins}W</span>
      {" – "}
      <span className="font-bold text-[#ff4757]">{r.losses}L</span>
      {" – "}
      <span className="text-[#8fa3bd]">{r.pushes}P</span>
      {" · "}
      <span className="text-[#8fa3bd]">{r.voids}V</span>
      <span className="ml-2 text-[#39d5ff]">{pctText(r.winPct)}</span>
    </span>
  );
}

function ShadowMetric({ label, value, tone = "text-[#e8f1fb]" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="border border-white/8 bg-white/[0.025] p-2.5">
      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#5f7089]">{label}</div>
      <div className={cx("mt-1 font-display text-[18px] font-bold", tone)}>{value}</div>
    </div>
  );
}

function ShadowDisciplineCard({ label, data }: { label: string; data: ShadowBucketSummary }) {
  const decided = data.wins + data.losses;
  const winRate = decided ? `${(data.wins / decided * 100).toFixed(1)}%` : "—";
  const brier = (v: number | null) => v == null ? "—" : v.toFixed(3);
  return (
    <div className="border border-white/10 bg-[#08111e]/80 p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-display text-[15px] font-bold uppercase tracking-[0.16em] text-[#e8f1fb]">{label}</div>
        <Chip tone="violet">NO STAKES PLACED</Chip>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <ShadowMetric label="W – L" value={`${data.wins} – ${data.losses}`} tone="text-[#39d5ff]" />
        <ShadowMetric label="Hit rate" value={winRate} tone="text-[#37ff8b]" />
        <ShadowMetric label="Graded / pending" value={`${data.graded} / ${data.pending}`} />
        <ShadowMetric label="Additional vs live" value={String(data.additional)} tone="text-[#ffb020]" />
        <ShadowMetric label="Overlaps live card" value={String(data.actualOverlap)} />
        <ShadowMetric label="Model / book price" value={`${data.modelPriced} / ${data.bookPriced}`} />
      </div>
      <div className="mt-3 grid gap-2 border-t border-white/8 pt-3 sm:grid-cols-2">
        <div>
          <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7089]">Book-priced only · hypothetical return</div>
          <div className="mt-1 font-mono text-[12px] font-bold text-[#e8f1fb]">
            {data.bookNetUnits >= 0 ? "+" : ""}{data.bookNetUnits.toFixed(2)}u
            <span className="ml-2 text-[#8fa3bd]">{data.bookYieldPct == null ? "yield —" : `${data.bookYieldPct.toFixed(1)}% yield`}</span>
          </div>
          <div className="mt-0.5 text-[9px] text-[#5f7089]">{data.bookDecided} decided book-priced observations · model prices excluded</div>
        </div>
        <div>
          <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#5f7089]">Brier score · lower is better</div>
          <div className="mt-1 font-mono text-[12px] font-bold text-[#e8f1fb]">
            Model {brier(data.modelBrier)} <span className="mx-1 text-[#5f7089]">/</span> Market {brier(data.marketBrier)}
          </div>
          <div className="mt-0.5 text-[9px] text-[#5f7089]">{data.brierN} decisive outcomes used for model score</div>
        </div>
      </div>
      <div className="mt-2 text-[10px] leading-relaxed text-[#8fa3bd]">
        {data.bookDecided < 20
          ? `Provisional: ${data.bookDecided}/20 decided book-priced observations. Do not infer a reliable edge yet.`
          : "Descriptive shadow sample only; compare over time and do not treat it as proof of profitability."}
      </div>
    </div>
  );
}

function ShadowLab({ audit }: { audit: ShadowAuditSummary }) {
  return (
    <Panel className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <LineChart className="h-5 w-5 text-[#9d7bff]" />
        <h3 className="font-display text-[16px] font-bold uppercase tracking-[0.18em] text-[#e8f1fb]">Strategy Shadow Lab</h3>
        <Chip tone="violet">counterfactual · no actual wagers</Chip>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.12em] text-[#5f7089]">
          {audit.generatedAt ? `latest ${dayOf(audit.generatedAt)}` : "awaiting first shadow run"}
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-[#8fa3bd]">
        Strict, Standard and Loose are replayed against the same pre-review slate and existing Ledger limits. Shadow rows never enter actual picks, stakes, P/L, agent ratings or playbook upgrades.
      </p>
      <div className="grid gap-3 xl:grid-cols-3">
        <ShadowDisciplineCard label="Strict" data={audit.strict} />
        <ShadowDisciplineCard label="Standard" data={audit.standard} />
        <ShadowDisciplineCard label="Loose" data={audit.loose} />
      </div>
      <div className="border-t border-white/8 pt-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#9d7bff]">Reviewer counterfactuals</div>
          <span className="text-[9px] text-[#5f7089]">TRIM = isolated probability adjustment · VETO = candidate result if it had not been released</span>
        </div>
        {audit.reviewers.length ? (
          <div className="space-y-2">
            {audit.reviewers.slice(0, 8).map((r) => (
              <div key={r.agent} className="grid gap-2 border border-white/8 bg-white/[0.02] p-2.5 sm:grid-cols-[1.1fr_1fr_1.2fr] sm:items-center">
                <div className="font-mono text-[11px] font-bold text-[#e8f1fb]">{r.agent}</div>
                <div className="text-[10px] text-[#8fa3bd]">
                  TRIM {r.appliedTrims}/{r.trims} applied · {r.trimGraded} graded
                  {r.trimBrierBefore != null && r.trimBrierAfter != null ? ` · Brier ${r.trimBrierBefore.toFixed(3)} → ${r.trimBrierAfter.toFixed(3)}` : ""}
                </div>
                <div className="text-[10px] text-[#8fa3bd]">
                  VETO {r.appliedVetoes}/{r.vetoes} applied · {r.vetoInitiallySelected} were initial-card candidates · those would win {r.vetoWouldWin}, lose {r.vetoWouldLose}, pending {r.vetoPending}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="border border-dashed border-white/10 p-3 text-[10px] text-[#5f7089]">No reviewer TRIM / VETO observations recorded yet. KEEP decisions remain in the separate agent activity history.</div>
        )}
      </div>
      <div className="border-t border-white/8 pt-2 text-[9px] leading-relaxed text-[#5f7089]">{audit.note} Outcomes are provisional until games settle; repeated slate candidates are counted once using the newest run. Reviewer trim Brier is a one-review-at-a-time simulation, not causal proof.</div>
    </Panel>
  );
}

export default function AgentsView({ agents, reload, isAdmin }: { agents: AgentC[]; reload: () => void; isAdmin?: boolean }) {
  const layers = ["scout", "analyst", "council"] as const;
  // The COMMISSIONER is credited on every released pick, so its record IS the card's record.
  // (Summing every agent would count one pick once per agent that backed it.)
  const card = agents.find((a) => a.codename === "COMMISSIONER");
  const totalW = card?.wins ?? 0;
  const totalL = card?.losses ?? 0;
  const totalP = card?.pushes ?? 0;
  const totalDecisive = totalW + totalL;
  const globalWinrate = totalDecisive > 0 ? (totalW / totalDecisive) * 100 : 0;
  const totalPredictions = totalW + totalL + totalP;
  const avgRating = agents.length ? agents.reduce((s, a) => s + a.rating, 0) / agents.length : 1500;
  const slacking = agents.filter((a) => a.playbook?.standing.status === "slacking").length;
  const slipping = agents.filter((a) => a.playbook?.standing.status === "slipping").length;
  const auto = agents.find((a) => a.playbook)?.playbook?.autoUpgrades ?? true;

  return (
    <div className="space-y-8">
      {/* header vitals */}
      <div className="flex flex-wrap items-center gap-3">
        <Activity className="h-6 w-6 text-[#9d7bff]" />
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight title-stroke">The Roster</h2>
        <Chip tone="violet">{agents.length} agents</Chip>
        <Chip tone={avgRating >= 1500 ? "green" : "amber"}>fleet rating {avgRating.toFixed(0)}</Chip>
        <Chip tone="slate">card record {totalW}W – {totalL}L</Chip>
        <Chip tone="cyan">{globalWinrate.toFixed(1)}% WR ({totalPredictions} picks, market-anchored model)</Chip>
        {slacking > 0 && <Chip tone="red">{slacking} slacking</Chip>}
        {slipping > 0 && <Chip tone="amber">{slipping} slipping</Chip>}
        <Chip tone={auto ? "green" : "slate"}>auto-upgrades {auto ? "on" : "off"}</Chip>
        <span className="ml-auto hidden max-w-md text-right font-mono text-[10px] uppercase tracking-[0.14em] text-[#3d4c63] md:block">
          every playbook change restarts the record · a slacking agent steps up a human-written ladder, one stricter rung at a time
        </span>
      </div>

      {agents.find((a) => a.strategyAudit)?.strategyAudit && (
        <ShadowLab audit={agents.find((a) => a.strategyAudit)!.strategyAudit!} />
      )}

      {layers.map((layer) => {
        const meta = LAYER_META[layer];
        const list = agents.filter((a) => a.layer === layer);
        if (!list.length) return null;
        return (
          <section key={layer} className="space-y-3">
            <div className="flex flex-wrap items-baseline gap-3 border-b border-white/8 pb-2">
              <h3 className={cx("font-mono text-[12px] font-bold uppercase tracking-[0.3em]",
                layer === "scout" ? "text-[#39d5ff]" : layer === "analyst" ? "text-[#9d7bff]" : "text-[#ff3d81]")}>
                {meta.title}
              </h3>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5f7089]">{meta.blurb}</span>
            </div>
            <div className={cx("grid gap-4",
              layer === "scout" ? "md:grid-cols-2 xl:grid-cols-3" : layer === "analyst" ? "md:grid-cols-2" : "md:grid-cols-3")}>
              {list.map((a) => (
                <AgentCard key={a.id} agent={a} reload={reload} isAdmin={isAdmin} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function AgentCard({ agent, reload, isAdmin }: { agent: AgentC; reload: () => void; isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(agent.prompt);
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tier = tierOf(agent.rating);
  const Icon = ICONS[agent.id] ?? Brain;
  const layerColor = agent.layer === "scout" ? "#39d5ff" : agent.layer === "analyst" ? "#9d7bff" : "#ff3d81";
  const graded = agent.wins + agent.losses;
  const strike = graded > 0 ? (agent.wins / graded) * 100 : null;
  const pb: PlaybookC | undefined = agent.playbook;
  const record: PlaybookRecordC = pb?.record ?? { wins: agent.wins, losses: agent.losses, pushes: agent.pushes, voids: agent.voids ?? 0, winPct: strike };
  const isReviewer = pb ? pb.kind === "reviewer" : true;
  const standing = pb ? STANDING[pb.standing.status] : null;
  const activity = agent.activity;
  const activityTone = activity?.lastStatus === "active" || activity?.lastStatus === "model_only" ? "text-[#37ff8b]"
    : activity?.lastStatus === "failed" ? "text-[#ff6575]"
      : activity?.lastStatus === "not_seen" ? "text-[#5f7089]" : "text-[#ffb020]";

  /** One admin call; shows the server's reason if it refuses. */
  async function call(method: "PATCH" | "POST", body: Record<string, unknown>): Promise<boolean> {
    setError(null);
    const res = await vaultFetch("/api/agents", { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ id: agent.agentKey || agent.id, ...body }) });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "that did not work");
      return false;
    }
    reload();
    return true;
  }

  async function save() {
    setSaving(true);
    const ok = await call("PATCH", { prompt: draft });
    setSaving(false);
    if (ok) setEditing(false);
  }

  return (
    <Panel className="rise relative overflow-hidden p-4">
      <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${layerColor}55, transparent)` }} />

      {/* identity */}
      <div className="flex items-start gap-3">
        <div className="clip-tag flex h-11 w-11 shrink-0 items-center justify-center border" style={{ borderColor: `${layerColor}44`, background: `${layerColor}11` }}>
          <Icon className="h-5 w-5" style={{ color: layerColor }} strokeWidth={1.6} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-display text-[16px] font-bold tracking-wide text-[#e8f1fb]">{agent.codename}</span>
            <Chip tone={tier.tone}>{tier.name}</Chip>
          </div>
          <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#5f7089]">{agent.title}</div>
        </div>
        <div className="text-right">
          <div className="font-mono text-[22px] font-bold leading-none" style={{ color: layerColor }}>
            {agent.rating.toFixed(0)}
          </div>
          <div className="font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#3d4c63]">rating</div>
        </div>
      </div>

      {/* model + record */}
      <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em]">
        <span className="clip-tag flex items-center gap-1 border border-white/10 bg-white/[0.04] px-2 py-1 text-[#8fa3bd]">
          <Sigma className="h-3 w-3" /> {agent.model}
        </span>
        <RecordLine r={record} className="text-[#5f7089]" />
      </div>
      <div className="mt-1.5"><LadderBar wins={record.wins} losses={record.losses} pushes={record.pushes} /></div>

      {/* the playbook this record belongs to */}
      {pb && (
        <div className="mt-2.5 space-y-1.5 border border-white/8 bg-white/[0.02] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tone="violet">playbook #{pb.no}</Chip>
            <Chip tone={isReviewer ? "cyan" : "slate"}>
              {isReviewer ? <Brain className="h-3 w-3" /> : <Cpu className="h-3 w-3" />}
              {isReviewer ? "LLM reviewer" : "deterministic"}
            </Chip>
            {standing && <Chip tone={standing.tone}>{standing.label}</Chip>}
          </div>
          <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#5f7089]">
            {pb.step > 0 ? `step ${pb.step} of ${pb.steps} — ${pb.rungLabel}` : "built-in settings"} · {SOURCE[pb.source] ?? pb.source} · since {dayOf(pb.startedAt)}
          </div>
          <div className="text-[10.5px] leading-snug text-[#8fa3bd]">
            {pb.standing.graded > 0 && pb.standing.breakEvenPct != null
              ? `${pctText(pb.standing.winPct)} won vs ${pctText(pb.standing.breakEvenPct)} its prices needed. `
              : ""}
            {pb.standing.note}
          </div>
          {pb.next && (
            <div className="flex items-start gap-1.5 text-[10px] leading-snug text-[#ffb020]/80">
              <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0" />
              <span>
                {pb.autoUpgrades ? "If it slacks:" : "Next rung (auto-upgrades are off):"} <span className="text-[#ffb020]">{pb.next.label}</span> — {pb.next.why}
              </span>
            </div>
          )}
          {!pb.next && pb.steps > 0 && <div className="text-[10px] text-[#5f7089]">top of its ladder — only the owner can change it further</div>}
        </div>
      )}

      {/* job */}
      <p className="mt-3 border-l-2 pl-3 text-[12px] leading-relaxed text-[#8fa3bd]" style={{ borderColor: `${layerColor}55` }}>
        {agent.job}
      </p>

      {/* participation history is separate from the W-L record: an agent can review or reject candidates without backing a released bet. */}
      {activity && (
        <div className="mt-3 space-y-1.5 border border-white/8 bg-white/[0.02] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-[#5f7089]">Activity · last {activity.windowRuns} War Room runs</span>
            <span className={`font-mono text-[9px] font-bold uppercase tracking-[0.12em] ${activityTone}`}>
              {activity.lastStatus.replace(/_/g, " ")}
            </span>
          </div>
          {activity.reportedRuns === 0 ? (
            <p className="text-[10.5px] leading-snug text-[#71839b]">No run telemetry recorded yet. Older runs predate this activity history; this is not evidence the agent was inactive.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-[#9eb0c6]">
                <span>{activity.activeRuns}/{activity.reportedRuns} active runs</span>
                {activity.reviewCalls > 0 && <span>{activity.reviewCalls} reviewer calls</span>}
                <span>{activity.gamesReviewed} games</span>
                <span>{activity.candidatesReviewed} candidates reviewed</span>
                <span>{activity.candidatesBacked} backed</span>
                <span>{activity.releasedPicks} released</span>
              </div>
              {(activity.reviewKeeps + activity.reviewTrims + activity.reviewVetoes) > 0 && (
                <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#71839b]">
                  Reviewer decisions: <span className="text-[#37ff8b]">{activity.reviewKeeps} keep</span> · <span className="text-[#ffb020]">{activity.reviewTrims} trim</span> · <span className="text-[#ff6575]">{activity.reviewVetoes} veto</span>
                </div>
              )}
              <p className="text-[10px] leading-snug text-[#71839b]">Latest: {activity.lastNote}</p>
            </>
          )}
          <p className="text-[9px] leading-snug text-[#53657c]">Activity is not pick credit. The W–L record still counts only wagers this agent backed that were released and graded.</p>
        </div>
      )}

      {/* prompt */}
      <div className="mt-3">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#5f7089] transition hover:text-[#d7e3f0]"
        >
          <Eye className="h-3.5 w-3.5" /> {open ? "hide" : "inspect"} {isReviewer ? "playbook prompt" : "specification"}
        </button>
        {open && (
          <div className="mt-2 space-y-2">
            {editing ? (
              <>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={10}
                  className="w-full resize-y border border-[#39d5ff]/25 bg-[#05080f] p-3 font-mono text-[11px] leading-relaxed text-[#b8c6da] outline-none focus:border-[#39d5ff]/60"
                />
                <div className="flex gap-2">
                  <button onClick={save} disabled={saving} className="clip-tag flex items-center gap-1.5 border border-[#37ff8b]/40 bg-[#37ff8b]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#37ff8b] hover:brightness-125">
                    <Save className="h-3 w-3" /> {saving ? "saving…" : "deploy prompt"}
                  </button>
                  <button onClick={() => { setEditing(false); setDraft(agent.prompt); }} className="clip-tag border border-white/15 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8fa3bd]">
                    abort
                  </button>
                </div>
              </>
            ) : (
              <>
                <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap border border-white/8 bg-[#05080f] p-3 font-mono text-[10.5px] leading-relaxed text-[#8fa3bd]">
                  {agent.prompt}
                </pre>
                {isAdmin && isReviewer && <button onClick={() => { setDraft(agent.prompt); setEditing(true); }} className="clip-tag flex items-center gap-1.5 border border-[#9d7bff]/35 bg-[#9d7bff]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#9d7bff] hover:brightness-125">
                  <Wrench className="h-3 w-3" /> hand-tune prompt
                </button>}
                {isAdmin && <button onClick={() => { void call("POST", {}); }} className="clip-tag flex items-center gap-1.5 border border-[#ff3d81]/35 bg-[#ff3d81]/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#ff3d81] hover:brightness-125 ml-2">
                  <Wrench className="h-3 w-3" /> reset to built-in playbook
                </button>}
                {!isReviewer && <p className="text-[10px] leading-snug text-[#5f7089]">No model reads this text. The agent&apos;s behaviour is its settings, set by its playbook ladder.</p>}
                {isAdmin && <p className="text-[10px] leading-snug text-[#5f7089]">Any change here starts a new playbook with a clean record; the current one is archived.</p>}
              </>
            )}
          </div>
        )}
        {error && <div className="mt-2 border border-[#ff4757]/30 bg-[#ff4757]/10 p-2 text-[10.5px] leading-snug text-[#ff8a95]">{error}</div>}
      </div>

      {/* every playbook it has run, with the record it earned */}
      {pb && pb.history.length > 0 && (
        <div className="mt-3 border-t border-white/6 pt-2.5">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#5f7089] transition hover:text-[#d7e3f0]"
          >
            <History className="h-3.5 w-3.5" /> {showHistory ? "hide" : "show"} previous playbooks ({pb.history.length})
          </button>
          {showHistory && (
            <div className="mt-2 space-y-2">
              {pb.history.map((h) => (
                <HistoryRow key={h.no} h={h} isAdmin={isAdmin} onRestore={() => { void call("POST", { restore: h.no }); }} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* self improvement log */}
      {agent.improvements.length > 0 && (
        <div className="mt-3 border-t border-white/6 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#ffb020]">
            <GitCommitVertical className="h-3.5 w-3.5" /> playbook log
          </div>
          <div className="space-y-1.5">
            {agent.improvements.slice(-1).map((imp, i) => (
              <div key={i} className="border-l border-[#ffb020]/30 pl-2.5">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#ffb020]">
                  {imp.at.slice(0, 10)} · {imp.reason}
                </div>
                <div className="text-[10.5px] leading-snug text-[#8fa3bd]">{imp.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

function HistoryRow({ h, isAdmin, onRestore }: { h: PlaybookHistoryC; isAdmin?: boolean; onRestore: () => void }) {
  const st = STANDING[h.standing.status];
  return (
    <div className="border-l border-white/15 pl-2.5">
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8fa3bd]">
        <span className="font-bold text-[#d7e3f0]">#{h.no}</span>
        <span>{SOURCE[h.source] ?? h.source}</span>
        <span className="text-[#5f7089]">{dayOf(h.startedAt)} → {h.endedAt ? dayOf(h.endedAt) : "…"}</span>
        <Chip tone={st.tone}>{st.label}</Chip>
      </div>
      <RecordLine r={h} className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#5f7089]" />
      {h.note && <div className="text-[10.5px] leading-snug text-[#8fa3bd]">{h.note}</div>}
      {isAdmin && (
        <button
          onClick={onRestore}
          className="clip-tag mt-1 flex items-center gap-1.5 border border-[#9d7bff]/35 bg-[#9d7bff]/10 px-2 py-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#9d7bff] transition hover:bg-[#9d7bff]/20"
        >
          <RotateCcw className="h-3 w-3" /> run this playbook again
        </button>
      )}
    </div>
  );
}
