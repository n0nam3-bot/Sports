import { db } from "@/db";
import {
  agents,
  forecasts,
  predictions,
  runs,
  shadowEvaluations,
  type CouncilDecision,
  type GradeSpec,
  type MmaGrade,
  type TraceEntry,
} from "@/db/schema";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { ensureAgentsSeeded, reviewPlaybooks, settleAgentRatings, type GradedForRating, type PlaybookChange } from "./agents";
import { clusterFor, fmtOdds, pct, type Candidate } from "./candidate";
import { safeReviewerActivityNote, type AgentActivityRole, type AgentRunActivity, type AgentActivityStatus } from "./agent-activity";
import { DEF_BY_ID } from "./roster";
import { DISCIPLINES, disciplineOf, type Discipline } from "./discipline";
import {
  getFinals,
  getSlateDetailed,
  lookupPlayerStat,
  mapLimit,
  type FinalScore,
  type GameInfo,
} from "./espn";
import {
  buildEnhancedCombatModel,
  fetchBoutMoneylines,
  fetchBoutProfiles,
  fetchFightStatLine,
} from "./fighter-stats";
import { describeFight, settleMma, settleTeam, type FightStatsLike, type Outcome } from "./grading";
import { loadHealth, NEUTRAL, type BucketHealth, type HealthReport } from "./health";
import { targetFor, type KeyBag } from "./llm";
import { buildFilter, COMBAT_CATEGORIES, type MarketFilter } from "./markets";
import type { GameForecast } from "./forecast";
import { evaluateBout, forecastBout } from "./mma-picks";
import { HOUSE } from "./owner";
import { applyReviews, collectReviews, type ReviewJob, type ReviewLog, type SourcedReview } from "./review";
import { ensureSchema } from "./schema";
import { MAX_UNITS_BOOK, MAX_UNITS_MODEL, nearMisses, selectCard, sizeOf } from "./selection";
import { evaluateTeamGame, forecastTeam, type GameIntel } from "./team-model";
import { backersOf, capFor, DEFAULT_KNOBS, knobsFrom, type Knobs } from "./playbook";
import type { NewShadowEvaluation } from "./shadow-evaluation";

export const revalidate = 0;

/** Marks the market-anchored strategy pipeline revision. Pre-remediation market-anchored rows carry 5; legacy rows carry 4. */
export const ENGINE_VERSION = 6;

// ---------------------------------------------------------------------------
// slate cache (hot path shared by UI + pipeline)
// ---------------------------------------------------------------------------

const slateCache = new Map<string, { at: number; games: GameInfo[]; degraded: string[] }>();
const SLATE_TTL = 75_000;

/** Drop cached slates (tests, and anything that needs a guaranteed-fresh read). */
export function clearSlateCache(): void {
  slateCache.clear();
}

export async function cachedSlate(
  date: string,
  sports: string[],
  opts: { budgetMs?: number; maxInjuryLookups?: number } = {},
): Promise<{ games: GameInfo[]; degraded: string[] }> {
  const key = `${date}|${[...sports].sort().join(",")}`;
  const hit = slateCache.get(key);
  if (hit && Date.now() - hit.at < SLATE_TTL) {
    return { games: hit.games, degraded: hit.degraded };
  }
  const { games, degraded } = await getSlateDetailed(date, sports, {
    budgetMs: opts.budgetMs ?? 12_000,
    maxInjuryLookups: opts.maxInjuryLookups ?? 30,
  });
  const note = await enrichCombat(games);
  if (note) degraded.push(note);
  slateCache.set(key, { at: Date.now(), games, degraded });
  return { games, degraded };
}

/**
 * Upcoming bouts get real ESPN fighter statistics (parallel, budget-capped),
 * rebuild their joint model from them, and — when ESPN happens to publish a
 * moneyline — a real price. Returns a short note when stats were unavailable.
 */
export async function enrichCombat(games: GameInfo[], budgetMs = 8_000): Promise<string | null> {
  const pre = games.filter((g) => g.status === "pre" && g.combat?.eventId && g.combat.competitionId);
  if (!pre.length) return null;
  const deadline = Date.now() + budgetMs;
  let withStats = 0;
  let attempted = 0;
  await mapLimit(pre.slice(0, 16), 6, async (g) => {
    const c = g.combat;
    if (!c || Date.now() > deadline) return;
    attempted++;
    try {
      const league = c.league as "ufc" | "pfl";
      const { away: ap, home: hp, ids } = await fetchBoutProfiles(c.eventId, c.competitionId, league);
      const enhanced = buildEnhancedCombatModel(
        g.away.record,
        g.home.record,
        c.weightClass,
        c.scheduledRounds,
        ap,
        hp,
        c.promotion,
      );
      c.model = { ...enhanced };
      c.dist = enhanced.dist;
      if (ids.away && ids.home) c.fighterIds = { away: ids.away, home: ids.home };
      if (enhanced.summary) g.context.notes = [enhanced.summary];
      if (enhanced.statsUsed) withStats++;
      if (Date.now() < deadline && !g.odds) {
        const ml = await fetchBoutMoneylines(league, c.eventId, c.competitionId, c.fighterIds.away, c.fighterIds.home);
        if (ml) {
          g.odds = {
            provider: "ESPN",
            details: `ML ${g.away.abbr} ${fmtOdds(ml.away)} / ${g.home.abbr} ${fmtOdds(ml.home)}`,
            homeSpread: null,
            homeSpreadOdds: null,
            awaySpreadOdds: null,
            homeML: ml.home,
            awayML: ml.away,
            overUnder: null,
            overOdds: null,
            underOdds: null,
            homeTeamTotal: null,
            awayTeamTotal: null,
            teamTotalsDerived: false,
          };
          c.priceSource = "espn";
        }
      }
    } catch {
      /* the record-based model from the scoreboard stays in place */
    }
  });
  if (attempted && withStats === 0) {
    return `ESPN fighter stats were unavailable for all ${attempted} bouts — MMA picks fall back to records only (stricter bar, no strikes/takedown/method props)`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// bookkeeping
// ---------------------------------------------------------------------------

async function trace(runId: number, entry: Omit<TraceEntry, "at">): Promise<void> {
  const [row] = await db.select({ trace: runs.trace }).from(runs).where(eq(runs.id, runId));
  const next = [...(row?.trace ?? []), { ...entry, at: new Date().toISOString() }];
  await db.update(runs).set({ trace: next }).where(eq(runs.id, runId));
}

/** A pick already on the shared ledger for the slate being analysed. */
interface LedgerPick {
  id: number;
  runId: number;
  dedupeKey: string;
  pick: string;
  matchup: string;
  outcome: string;
  sport: string;
  eventId: string;
  category: string;
  grade: GradeSpec;
  units: number;
}

/** One bettable "angle" on one game: spread and moneyline on a side share a slot. */
const slotKeyOf = (c: Candidate): string => `${c.game.sport}:${c.game.eventId}:${c.cluster}`;

const COMBAT_SPORTS = new Set(["ufc", "dwcs", "pfl"]);
const expertKey = (sport: string): string => (COMBAT_SPORTS.has(sport) ? "expert-mma" : `expert-${sport}`);
const maxUnitsFor = (c: Candidate, knobs: Knobs = DEFAULT_KNOBS): number =>
  capFor(c.priceSource === "model" ? MAX_UNITS_MODEL : MAX_UNITS_BOOK, knobs.capScale);

/**
 * Credit only the agents that actually backed a pick, so each builds its own
 * record. (The old code stamped five council agents on every pick, which made
 * their ratings move in lockstep and say nothing.)
 */
export function stampAgents(c: Candidate, health: BucketHealth, knobs: Knobs = DEFAULT_KNOBS): string[] {
  // Who backs a pick is defined once (playbook.ts) and also decides whose surcharge applies at the gate.
  const backers = backersOf(c, health);
  const informed = backers.delete("HISTORIAN"); // kept last, as it always has been
  const out = new Set<string>(backers);
  const capped = (c.finalUnits ?? 0) >= maxUnitsFor(c, knobs) - 1e-9;
  if (capped || health.stakeMult < 1) out.add("RISK"); // RISK actively limited this stake
  if (informed) out.add("HISTORIAN"); // a measured track record informed the decision
  return [...out];
}

/** The playbook each backing agent is running right now, recorded on the pick so its result is credited to that playbook. */
export function stampPlaybooks(signals: string[], nos: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of signals) if (nos[s] != null) out[s] = nos[s];
  return out;
}

// ---------------------------------------------------------------------------
// the pipeline
// ---------------------------------------------------------------------------

function summariseIntel(intels: { g: GameInfo; intel: GameIntel }[]): {
  usable: number;
  withProjection: number;
  restSpots: number;
  injurySpots: number;
  unchecked: number;
  rejected: Map<string, number>;
} {
  const rejected = new Map<string, number>();
  let usable = 0;
  let withProjection = 0;
  let restSpots = 0;
  let injurySpots = 0;
  let unchecked = 0;
  for (const { g, intel } of intels) {
    if (intel.usable) {
      usable++;
      if (g.context.predictor) withProjection++;
      if (Math.abs(intel.restAdj) > 0) restSpots++;
      if (Math.abs(intel.injAdj) > 0) injurySpots++;
      if (intel.injuryDataMissing) unchecked++;
    } else if (intel.reason) {
      const k = intel.reason.replace(/\s*\(.*\)$/, "");
      rejected.set(k, (rejected.get(k) ?? 0) + 1);
    }
  }
  return { usable, withProjection, restSpots, injurySpots, unchecked, rejected };
}

export async function runPipeline(
  runId: number,
  keys: KeyBag = {},
  ownerId: string = HOUSE,
  llmEnabled = true,
): Promise<void> {
  const t0 = Date.now();
  const [run] = await db.select().from(runs).where(eq(runs.id, runId));
  if (!run) return;
  const discipline: Discipline = disciplineOf(run.discipline);
  const cfg = DISCIPLINES[discipline];

  // Always use the HOUSE roster for the shared record and global playbooks.
  await ensureAgentsSeeded(HOUSE);
  const roster = await db.select().from(agents).where(eq(agents.ownerId, HOUSE));
  const agentRow = (key: string) => roster.find((a) => a.codename === key || a.agentKey === key);
  // The settings each agent's CURRENT playbook puts in force (built-in unless a slacking agent was stepped up).
  const knobs = knobsFrom(roster);
  const playbookNos = Object.fromEntries(roster.map((a) => [a.codename, a.playbookNo]));
  const llmReady = !!targetFor("scout-quant", keys, llmEnabled);
  const mode = llmReady ? "llm" : "heuristic";

  try {
    await trace(runId, {
      layer: "system",
      agent: "KERNEL",
      message: `Cluster booting — ${mode === "llm" ? "LLM reviewers online on top of the quantitative core" : "self-hosted quantitative core (no API keys detected)"}. Discipline: ${cfg.label} (${cfg.hint}). Pulling slate for ${run.slateDate}…`,
      mood: "info",
    });

    // Injury lookups are sampled across the full slate instead of favoring earliest start times.
    // Games outside the bounded sample remain analyzable but carry explicit missing-injury safeguards.
    const { games, degraded } = await cachedSlate(run.slateDate, run.sports, {
      budgetMs: 16_000,
      maxInjuryLookups: 60,
    });
    if (degraded.length) {
      await trace(runId, {
        layer: "system",
        agent: "KERNEL",
        message: `intel note — ${degraded.join("; ")}. Agents proceed on available data.`,
        mood: "warn",
      });
    }
    let pre = games.filter((g) => g.status === "pre");
    if ((run.includeEvents ?? []).length > 0) {
      const keep = new Set(run.includeEvents);
      const before = pre.length;
      pre = pre.filter((g) => keep.has(g.eventId));
      await trace(runId, {
        layer: "system",
        agent: "KERNEL",
        message: `operator filter engaged — ${pre.length}/${before} queued games explicitly selected for analysis.`,
        mood: "info",
      });
    }
    const skipped = games.length - pre.length;
    await trace(runId, {
      layer: "system",
      agent: "KERNEL",
      message: `Slate locked: ${games.length} games found — ${pre.length} queued for analysis${skipped > 0 ? `, ${skipped} skipped (already live or final)` : ""}.`,
      mood: "success",
    });
    await db
      .update(runs)
      .set({ gamesFound: games.length, gamesAnalyzed: pre.length, gamesSkipped: skipped, mode })
      .where(eq(runs.id, runId));

    if (!pre.length) {
      await trace(runId, { layer: "system", agent: "KERNEL", message: "No upcoming games on this slate. Standing down.", mood: "warn" });
      await finishRun(
        runId, ownerId, run.slateDate,
        {
          headline: "No active slate", memo: "Every game on the board was already live or final. Pick another date.", avoided: [],
          discipline, noPlay: true, exposure: 0, considered: 0, passed: 0,
          agentActivity: roster.map((a) => ({
            codename: a.codename,
            role: (a.codename === "MMA_EXPERT" ? "hybrid" : (DEF_BY_ID.get(a.agentKey)?.kind ?? "deterministic")) as AgentActivityRole,
            status: "no_candidates" as AgentActivityStatus,
            gamesReviewed: 0, candidatesReviewed: 0, candidatesBacked: 0,
            reviewKeeps: 0, reviewTrims: 0, reviewVetoes: 0, releasedPicks: 0,
            note: "No upcoming games were available in this run.",
          })),
        },
        [], new Map(),
      );
      return;
    }

    // ---------------- Layer 1: scouts ----------------
    const filter: MarketFilter = buildFilter(run.markets);
    let candId = 1;
    const nextId = () => candId++;
    const all: Candidate[] = [];
    const teamCandidates: Candidate[] = [];
    const skippedNotes: string[] = [];
    const intels: { g: GameInfo; intel: GameIntel }[] = [];
    const bouts = pre.filter((g) => g.combat);
    for (const g of pre) {
      if (g.combat) {
        const r = evaluateBout(g, filter, nextId, discipline, knobs);
        all.push(...r.cands);
        skippedNotes.push(...r.skipped);
      } else {
        const r = evaluateTeamGame(g, filter, nextId, knobs);
        all.push(...r.cands);
        teamCandidates.push(...r.cands);
        skippedNotes.push(...r.skipped);
        intels.push({ g, intel: r.intel });
      }
    }

    const cloneCandidate = (c: Candidate): Candidate => ({
      ...c,
      signals: [...c.signals],
      reviewBackers: c.reviewBackers ? [...c.reviewBackers] : undefined,
      grade: { ...c.grade },
    });
    // Reviewer calls mutate candidate probabilities / veto flags. Keep an isolated
    // deterministic baseline for prospective Standard / Loose comparison.
    const preReviewTeamCandidates = teamCandidates.map(cloneCandidate);
    const preReviewById = new Map(all.map((c) => [c.id, cloneCandidate(c)]));

    if (intels.length) {
      const s = summariseIntel(intels);
      const why = [...s.rejected].map(([k, n]) => `${n}× ${k}`).join("; ");
      await trace(runId, { layer: "scout", agent: "QUANT", message: `Market-anchored baseline on ${s.usable}/${intels.length} team games — ${s.withProjection} carry ESPN's independent win projection. Edges are measured against the vig-free price, never against win-loss records.`, mood: "info" });
      await trace(runId, { layer: "scout", agent: "MEDIC", message: `${intels.length - s.unchecked} injury reports fetched; ${s.unchecked} games remain injury-unknown and stay eligible without a MEDIC adjustment. Unknown reports carry a +1.5pt EV hurdle and 25% stake-trust haircut. Confirmed injury effects moved ${s.injurySpots} games.`, mood: s.unchecked ? "warn" : "info" });
      await trace(runId, { layer: "scout", agent: "CHRONO", message: `${s.restSpots} games with a rest/schedule edge, shrunk to the unpriced remainder.`, mood: "info" });
      await trace(runId, { layer: "scout", agent: "SHARP", message: `${s.usable} team boards passed core validation. SHARP checks price quality only (not directional total confirmation)${why ? `; game-level data gaps: ${why}` : ""}. Missing either side's posted spread/total price skips only that market.`, mood: why ? "warn" : "success" });
    }
    if (bouts.length) {
      const withStats = bouts.filter((g) => g.combat?.dist.statsUsed).length;
      const withBook = bouts.filter((g) => g.combat?.priceSource === "espn").length;
      await trace(runId, {
        layer: "scout", agent: "MMA_EXPERT",
        message: `${bouts.length} bouts priced from one joint model (winner × method × round); fighter stats loaded for ${withStats}/${bouts.length}${withBook ? `; ESPN posted a real moneyline on ${withBook}` : "; no sportsbook price available, so every pick states its fair price and the price floor"}.`,
        mood: withStats === 0 ? "warn" : "info",
      });
    }
    if (!filter.mixed && [...filter.categories].some((c) => !COMBAT_CATEGORIES.has(c) && !["spread", "moneyline", "total"].includes(c))) {
      await trace(runId, { layer: "scout", agent: "PROPS", message: "Derived markets requested. ESPN's free feed has no posted line for these, so every one is a MODEL LINE with a line/price you must beat, held to a higher bar and staked smaller.", mood: "warn" });
    }

    // ---------------- Forecasts: a prediction for every game, bet or no bet ----------------
    await recordForecasts(runId, run.slateDate, pre, intels);

    // ---------------- Layer 3a: track-record gate ----------------
    let health: HealthReport;
    try {
      health = await loadHealth(28, knobs);
    } catch {
      health = { buckets: new Map(), globalBump: 0, overall: { ...NEUTRAL } };
    }
    const throttled = [...health.buckets].filter(([, h]) => h.status === "cold" || h.status === "frozen");
    await trace(runId, {
      layer: "council", agent: "HISTORIAN",
      message: health.overall.n === 0
        ? "No graded picks from the market-anchored engine yet — it earns its own track record; older results are not used to judge it."
        : `market-anchored track record (28d): ${health.overall.note}.${throttled.length ? ` Throttled: ${throttled.map(([k, h]) => `${k} (${h.status})`).join(", ")}.` : " No bucket is cold."}${health.globalBump ? " Whole engine running cold — raising every bar by 1 point." : ""}`,
      mood: throttled.length || health.globalBump ? "warn" : "info",
    });

    // ---------------- Layer 2: bounded LLM review (optional) ----------------
    const perGameMax = filter.mixed ? 2 : 3;
    const common = { discipline, health: health.buckets, globalBump: health.globalBump, perGameMax, knobs };

    // ---- What is already on the ledger for this slate? ----
    // Picks released by an earlier run (anyone's: the ledger is shared) must not compete for this
    // run's slots. If they did, a re-run's pick limit and risk cap would fill up with bets that
    // already exist — and are then thrown away as duplicates — while a genuinely NEW candidate was
    // rejected as "card is full". So duplicates, and any other bet on an angle that is already
    // taken, are kept out of the pool; the ones the council still endorses are reported as
    // "standing" for context.
    const onLedger = (await db
      .select({
        id: predictions.id, runId: predictions.runId, dedupeKey: predictions.dedupeKey,
        pick: predictions.pick, matchup: predictions.matchup, outcome: predictions.outcome,
        sport: predictions.sport, eventId: predictions.eventId, category: predictions.category,
        grade: predictions.grade, units: predictions.units,
      })
      .from(predictions)
      .where(and(eq(predictions.slateDate, run.slateDate), inArray(predictions.sport, run.sports)))) as LedgerPick[];
    const ledgerByKey = new Map(onLedger.map((r) => [r.dedupeKey, r]));
    const takenAngles = new Set(onLedger.map((r) => `${r.sport}:${r.eventId}:${clusterFor(r.category, r.grade)}`));
    const ledgerKey = (c: Candidate) => dedupeKeyFor(run.slateDate, c);
    const isDuplicate = (c: Candidate) => ledgerByKey.has(ledgerKey(c));
    const pool = all.filter((c) => !isDuplicate(c) && !takenAngles.has(slotKeyOf(c)));
    // What the new picks must respect: the per-game pick and risk limits, counting everything
    // already on the ledger for each game.
    const ledgerSeed = onLedger.map((r) => ({
      sport: r.sport, eventId: r.eventId, cluster: clusterFor(r.category, r.grade), units: r.units, grade: r.grade,
    }));

    let reviewLogs: ReviewLog[] = [];
    let reviewDecisions: SourcedReview[] = [];
    let preReviewSelectedKeys = new Set<string>();
    const reviewJobCandidates = new Map<string, Candidate[]>();
    let reviewStageStatus: AgentActivityStatus = mode !== "llm" ? "not_called" : pool.length ? "not_called" : "no_candidates";
    if (mode === "llm" && pool.length) {
      const elapsed = Date.now() - t0;
      if (elapsed > 32_000) {
        reviewStageStatus = "budget_skipped";
        await trace(runId, { layer: "analyst", agent: "STRATEGA", message: "Skipping LLM review — the slate took too long to load to stay inside the host's time limit. The deterministic card stands.", mood: "warn" });
      } else {
        const first = selectCard({ cands: pool, ...common, ledger: ledgerSeed });
        preReviewSelectedKeys = new Set(first.card.map(ledgerKey));
        const seen = new Set<number>();
        const shortlist: Candidate[] = [];
        const add = (c: Candidate) => {
          if (!seen.has(c.id) && shortlist.length < 18) {
            seen.add(c.id);
            shortlist.push(c);
          }
        };
        first.card.forEach(add);
        // A reviewer who trims a released pick can hand its slot to a substitute on the
        // same angle (e.g. the moneyline for a spread). Every plausible substitute must be
        // reviewed too, or an unreviewed number would take the slot at full probability.
        const held = new Set(first.card.map(slotKeyOf));
        pool.filter((c) => held.has(slotKeyOf(c)) && c.ev > -0.03).forEach(add);
        nearMisses(first.rejected, 8).forEach((r) => add(r.c));
        const byExpert = new Map<string, Candidate[]>();
        for (const c of shortlist) {
          const k = expertKey(c.game.sport);
          byExpert.set(k, [...(byExpert.get(k) ?? []), c]);
        }
        const jobs: ReviewJob[] = [
          ...[...byExpert].map(([agentId, cands]) => ({ agentId, prompt: agentRow(agentId)?.prompt ?? "", cands })),
          { agentId: "analyst-stratega", prompt: agentRow("analyst-stratega")?.prompt ?? "", cands: shortlist },
          { agentId: "analyst-contrarian", prompt: agentRow("analyst-contrarian")?.prompt ?? "", cands: shortlist },
        ];
        for (const job of jobs) reviewJobCandidates.set(job.agentId, job.cands);
        const { reviews, log } = await collectReviews({ jobs, keys, enabled: llmEnabled, budgetMs: 20_000 });
        reviewLogs = log;
        const named: SourcedReview[] = reviews.map((r) => ({ ...r, source: agentRow(r.source)?.codename ?? r.source }));
        reviewDecisions = named;
        const res = applyReviews(shortlist, named);
        for (const l of log) {
          await trace(runId, {
            layer: l.agentId.startsWith("analyst") ? "analyst" : "scout",
            agent: agentRow(l.agentId)?.codename ?? l.agentId,
            message: l.ok ? `Reviewed ${shortlist.length ? "the shortlist" : "nothing"} — ${l.note}${l.ms ? ` (${(l.ms / 1000).toFixed(1)}s)` : ""}.` : `No review this run — ${l.note}.`,
            mood: l.ok ? "info" : "warn",
          });
        }
        await trace(runId, {
          layer: "analyst", agent: "STRATEGA",
          message: `Review applied within hard bounds: ${res.vetoes} veto(es), ${res.trims} probability trim(s), ${res.boosts} small boost(s). Reviewers can't add picks or lines, and can't move a probability more than 5 points down or 2 up.`,
          mood: res.vetoes ? "warn" : "info",
        });
      }
    }

    // ---------------- Layer 3b: the council decides ----------------
    // Which already-released picks does the council still endorse? (the full pool, as before)
    const overall = selectCard({ cands: all, ...common });
    const standing: LedgerPick[] = [...overall.card, ...overall.leans]
      .filter(isDuplicate)
      .map((c) => ledgerByKey.get(ledgerKey(c))!);
    // The NEW picks: chosen from what the ledger doesn't already hold, so duplicates never use a slot.
    const { card, rejected, exposure, leans } = selectCard({ cands: pool, ...common, ledger: ledgerSeed });
    card.sort((a, b) => b.rank - a.rank);
    // A lean is shown in its own section, so neither it nor a weaker alternative on the same
    // angle is repeated as a "near miss".
    const leanSlots = new Set(leans.map(slotKeyOf));
    const near = nearMisses(rejected.filter((r) => !leanSlots.has(slotKeyOf(r.c))), 6);
    // Data gaps first: "we skipped this game because intel was missing" is the
    // most useful thing to tell a person, and must not be crowded out.
    const avoided = [
      ...skippedNotes.slice(0, 4),
      ...near.map((r) => `${r.c.game.matchup}: ${r.c.pick} — ${r.reason}`),
    ];

    for (const c of card) {
      const h = health.buckets.get(c.bucket) ?? NEUTRAL;
      c.signals = stampAgents(c, h, knobs);
    }

    // ---------------- Prospective shadow evaluation (no stake / no Ledger effect) ----------------
    // Compare Strict, Standard and Loose on the same pre-review slate and ledger snapshot.
    // Team candidates are discipline-invariant; MMA candidates are regenerated because
    // the combat model's floors / deviations are discipline-specific.
    const actuallyReleased = new Set(card.map(ledgerKey));
    const shadowRows: NewShadowEvaluation[] = [];
    const shadowCandidateRow = (
      c: Candidate,
      experiment: "discipline" | "reviewer",
      variant: "strict" | "standard" | "loose" | "trim" | "veto",
      agent = "",
      extra: { modelProbBefore?: number | null; modelProbAfter?: number | null; applied?: number } = {},
    ): NewShadowEvaluation => ({
      runId,
      slateDate: run.slateDate,
      sport: c.game.sport,
      eventId: c.game.eventId,
      matchup: c.game.matchup,
      startTime: new Date(c.game.startTime),
      experiment,
      variant,
      agent,
      candidateKey: ledgerKey(c),
      category: c.category,
      pick: c.pick,
      lineLabel: c.lineLabel,
      odds: c.odds,
      priceSource: c.priceSource,
      modelProb: c.modelProb,
      modelProbBefore: extra.modelProbBefore ?? null,
      modelProbAfter: extra.modelProbAfter ?? null,
      marketProb: c.marketProb,
      pPush: c.pPush,
      shadowUnits: experiment === "discipline" ? (c.finalUnits ?? 0) : 0,
      grade: c.grade,
      applied: extra.applied ?? 1,
      actualReleased: actuallyReleased.has(ledgerKey(c)) ? 1 : 0,
      preReviewSelected: preReviewSelectedKeys.has(ledgerKey(c)) ? 1 : 0,
    });

    for (const target of ["strict", "standard", "loose"] as const) {
      const combatCandidates = pre.filter((g) => g.combat).flatMap((g) =>
        evaluateBout(g, filter, nextId, target, knobs).cands,
      );
      const candidates = [
        ...preReviewTeamCandidates.map(cloneCandidate),
        ...combatCandidates.map(cloneCandidate),
      ].filter((c) => !isDuplicate(c) && !takenAngles.has(slotKeyOf(c)));
      const shadowCard = selectCard({
        cands: candidates,
        ...common,
        discipline: target,
        ledger: ledgerSeed,
      });
      for (const candidate of shadowCard.card) {
        shadowRows.push(shadowCandidateRow(candidate, "discipline", target));
      }
    }

    // Reviewer trim/veto rows are one-candidate, one-agent counterfactuals.
    // Reasons / free-form LLM text are intentionally not persisted.
    const reviewedById = new Map(all.map((c) => [c.id, c]));
    for (const decision of reviewDecisions) {
      const { review, source } = decision;
      if (review.verdict !== "trim" && review.verdict !== "veto") continue;
      const before = preReviewById.get(review.id);
      const after = reviewedById.get(review.id);
      if (!before || !after) continue;
      const applied = review.verdict === "veto"
        ? (after.vetoed?.startsWith(`${source}:`) ? 1 : 0)
        : (Math.abs(review.deltaProb) > 1e-9 && Boolean(after.discount?.includes(`${source} `)) ? 1 : 0);
      const isolatedAfter = review.verdict === "trim"
        ? Math.max(0.03, Math.min(0.97, before.modelProb + review.deltaProb))
        : null;
      shadowRows.push(shadowCandidateRow(before, "reviewer", review.verdict, source, {
        modelProbBefore: before.modelProb,
        modelProbAfter: isolatedAfter,
        applied,
      }));
    }

    if (shadowRows.length) {
      try {
        await db.insert(shadowEvaluations).values(shadowRows).onConflictDoNothing();
        await trace(runId, {
          layer: "system", agent: "KERNEL",
          message: `Shadow Lab captured ${shadowRows.filter((r) => r.experiment === "discipline").length} counterfactual Strict / Standard / Loose selections and ${shadowRows.filter((r) => r.experiment === "reviewer").length} reviewer trim / veto observations. No shadow row is an actual wager or affects the Ledger, P/L, ratings or playbooks.`,
          mood: "info",
        });
      } catch {
        // Counterfactual telemetry is best-effort and must never block the real card.
        try {
          await trace(runId, { layer: "system", agent: "KERNEL", message: "Shadow Lab capture was unavailable for this run; actual selection and release were unaffected.", mood: "warn" });
        } catch { /* keep real card flow independent of telemetry */ }
      }
    }

    const reviewLogByAgent = new Map(reviewLogs.map((entry) => [entry.agentId, entry]));
    const reviewStatusFor = (agentKey: string): AgentActivityStatus => {
      const log = reviewLogByAgent.get(agentKey);
      if (log) return log.status;
      if (mode !== "llm") return "not_called";
      if (!pool.length) return "no_candidates";
      if (reviewStageStatus === "budget_skipped") return "budget_skipped";
      return "no_candidates"; // this sport was not represented in the bounded 18-candidate shortlist
    };
    const agentActivity: AgentRunActivity[] = roster.map((agent) => {
      const code = agent.codename;
      const definition = DEF_BY_ID.get(agent.agentKey);
      const role: AgentActivityRole = code === "MMA_EXPERT" ? "hybrid" : (definition?.kind ?? "deterministic");
      const releasedPicks = card.filter((c) => c.signals.includes(code)).length;
      const supported = all.filter((c) => {
        const h = health.buckets.get(c.bucket) ?? NEUTRAL;
        return backersOf(c, h).has(code);
      });
      if (role === "reviewer") {
        const log = reviewLogByAgent.get(agent.agentKey);
        const reviewed = reviewJobCandidates.get(agent.agentKey) ?? [];
        const status = reviewStatusFor(agent.agentKey);
        const deterministicBacked = (code === "STRATEGA" || code === "CONTRARIAN")
          ? supported.length
          : 0;
        const note = log
          ? safeReviewerActivityNote(log)
          : status === "not_called"
            ? deterministicBacked
              ? `LLM reviewer was not called; its deterministic ${code === "STRATEGA" ? "convergence" : "underdog"} rule independently backed ${deterministicBacked} candidates.`
              : safeReviewerActivityNote({ status })
            : safeReviewerActivityNote({ status });
        return {
          codename: code, role, status,
          gamesReviewed: new Set(reviewed.map((c) => `${c.game.sport}:${c.game.eventId}`)).size,
          candidatesReviewed: log?.candidatesReviewed ?? 0,
          candidatesBacked: all.filter((c) => c.reviewBackers?.includes(code) || ((code === "STRATEGA" || code === "CONTRARIAN") && supported.includes(c))).length,
          reviewKeeps: log?.keeps ?? 0, reviewTrims: log?.trims ?? 0, reviewVetoes: log?.vetoes ?? 0,
          releasedPicks, note: note.slice(0, 220),
        };
      }
      if (role === "hybrid") {
        const fightCands = all.filter((c) => !!c.game.combat);
        const log = reviewLogByAgent.get(agent.agentKey);
        const status: AgentActivityStatus = bouts.length ? (log?.status === "active" ? "active" : "model_only") : "no_candidates";
        return {
          codename: code, role, status, gamesReviewed: bouts.length,
          candidatesReviewed: fightCands.length + (log?.candidatesReviewed ?? 0),
          candidatesBacked: fightCands.filter((c) => c.signals.includes(code) || c.reviewBackers?.includes(code)).length,
          reviewKeeps: log?.keeps ?? 0, reviewTrims: log?.trims ?? 0, reviewVetoes: log?.vetoes ?? 0,
          releasedPicks, note: bouts.length ? `${bouts.length} bouts evaluated by the deterministic joint model${log ? `; LLM review ${log.status}` : "; no fight-specific LLM review recorded"}.` : "No combat bouts on this slate.",
        };
      }

      let gamesReviewed = intels.length;
      let candidatesReviewed = all.length;
      let candidatesBacked = all.filter((c) => c.signals.includes(code)).length;
      let status: AgentActivityStatus = all.length ? "active" : "no_candidates";
      let note = "Deterministic signal evaluated against the available slate.";
      if (code === "MEDIC") {
        const fetched = intels.filter(({ g }) => g.context.injuriesChecked === true).length;
        const unknown = intels.length - fetched;
        gamesReviewed = fetched;
        candidatesReviewed = all.filter((c) => !c.game.combat && c.game.context.injuriesChecked === true).length;
        status = fetched ? "active" : intels.length ? "data_unavailable" : "no_candidates";
        note = `${fetched} injury reports fetched; ${unknown} remain unknown. Unknown reports generate no MEDIC signal.`;
      } else if (code === "CHRONO") {
        const withRest = intels.filter(({ g }) => !!g.rest).length;
        gamesReviewed = withRest;
        candidatesReviewed = all.filter((c) => !!c.game.rest).length;
        status = withRest ? "active" : intels.length ? "data_unavailable" : "no_candidates";
        note = withRest ? `${withRest} games had usable rest/schedule data.` : "No rest/schedule data was available for this slate.";
      } else if (code === "SHARP") {
        candidatesReviewed = all.filter((c) => c.priceSource === "book").length;
        status = candidatesReviewed ? "active" : intels.length ? "data_unavailable" : "no_candidates";
        note = candidatesReviewed
          ? `Validated posted-price quality for ${candidatesReviewed} sportsbook-priced candidates. SHARP is a price-quality check, not an independent directional total signal.`
          : "No complete sportsbook-priced candidates were available for SHARP to validate.";
      } else if (code === "PROPS") {
        candidatesReviewed = all.filter((c) => c.priceSource === "model" && !c.game.combat).length;
        status = candidatesReviewed ? "active" : "not_requested";
        note = candidatesReviewed ? `${candidatesReviewed} explicitly requested model-priced derivative candidates evaluated.` : "No derived player or segment markets were requested or generated.";
      } else if (code === "HISTORIAN") {
        const measured = [...health.buckets.values()].filter((h) => h.n >= 20).length;
        status = "active";
        candidatesReviewed = all.length;
        candidatesBacked = supported.length;
        note = measured ? `${measured} market buckets met the 20-graded-pick evidence threshold.` : "Track-record gating ran, but no bucket yet has 20 graded picks.";
      } else if (code === "COMMISSIONER") {
        status = "active";
        candidatesReviewed = all.length;
        candidatesBacked = card.length;
        note = `${all.length} candidates considered; ${card.length} wagers released. Passing is a valid decision.`;
      } else if (code === "RISK") {
        gamesReviewed = card.length;
        candidatesReviewed = card.length;
        candidatesBacked = card.length;
        status = card.length ? "active" : "not_applicable";
        note = card.length ? `Sized and risk-capped ${card.length} released wagers.` : "No released wager required stake sizing.";
      } else if (code === "QUANT") {
        const teamCandidates = all.filter((c) => !c.game.combat);
        gamesReviewed = intels.length;
        candidatesReviewed = teamCandidates.length;
        status = intels.length ? "active" : "no_candidates";
        note = intels.length
          ? `${intels.length} team games and ${teamCandidates.length} team-market candidates evaluated from de-vigged sportsbook prices.`
          : "No team-sport games were present; MMA bouts are evaluated by the separate joint combat model.";
      }
      return {
        codename: code, role, status, gamesReviewed, candidatesReviewed, candidatesBacked,
        reviewKeeps: 0, reviewTrims: 0, reviewVetoes: 0, releasedPicks, note: note.slice(0, 220),
      };
    });

    const priced = intels.filter((x) => x.intel.usable).length + bouts.length;
    const intelSummary = intels.length ? summariseIntel(intels) : null;
    const bookEvs = all.filter((c) => c.priceSource === "book").map((c) => c.ev);
    const funnel: NonNullable<CouncilDecision["funnel"]> = {
      games: games.length,
      analyzed: pre.length,
      priced,
      gaps: intelSummary ? [...intelSummary.rejected].map(([reason, n]) => ({ reason, n })) : [],
      candidates: all.length,
      plays: card.length,
      leans: leans.length,
      repeats: standing.length,
      bestEv: bookEvs.length ? Math.max(...bookEvs) : null,
      bar: cfg.minEv,
    };

    let headline: string;
    let memo: string;
    if (card.length) {
      headline = `${card.length} PLAY${card.length === 1 ? "" : "S"} · ${exposure}u RISKED`;
      const priced = card.filter((c) => c.priceSource === "model").length;
      memo = `${card.length} play${card.length === 1 ? "" : "s"} cleared the bar from ${all.length} candidates across ${pre.length} games, risking ${exposure}u of the ${cfg.dailyCap}u ${cfg.label.toLowerCase()} cap. Stakes are quarter-Kelly on the estimated win probability at the real price, rounded down, with 1u = 1% of a 100u bankroll.${priced ? ` ${priced} ${priced === 1 ? "is" : "are"} model-priced: ESPN has no sportsbook number for ${priced === 1 ? "it" : "them"}, so check your book against the stated price floor before betting and log what you actually got in My Bets.` : ""}`;
    } else if (standing.length) {
      headline = `NOTHING NEW — ${standing.length} EARLIER PICK${standing.length === 1 ? "" : "S"} STAND`;
      memo = `No new play cleared the bar. The ${standing.length} pick${standing.length === 1 ? "" : "s"} below ${standing.length === 1 ? "was" : "were"} already released on this slate and still stand — they're shown for context, are not counted again, and don't use up this run's pick or risk limits.`;
    } else {
      headline = leans.length ? `PASS — NO PLAY · ${leans.length} LEAN${leans.length === 1 ? "" : "S"}` : "PASS — NO PLAY CLEARS THE BAR";
      memo = `${all.length} candidate${all.length === 1 ? "" : "s"} across ${pre.length} games were priced and none cleared the ${cfg.label.toLowerCase()} bar (${(cfg.minEv * 100).toFixed(1)}% expected value after the vig, with independent confirmation). When the number on the screen is fair, the profitable decision is to pass. The closest calls are listed below; Loose discipline lowers the bar if you want more action.`;
    }
    if (card.length && standing.length) {
      memo += ` ${standing.length} earlier pick${standing.length === 1 ? "" : "s"} from this slate still stand — shown for context, not counted again.`;
    }
    if (leans.length) {
      memo += ` ${leans.length} lean${leans.length === 1 ? " is" : "s are"} below the bar — a small positive edge that isn't strong or confirmed enough to recommend. No stake is suggested; they're graded separately so you can see whether the bar is set right.`;
    }
    await trace(runId, {
      layer: "council", agent: "RISK",
      message: card.length
        ? `Sized ${card.length} bets: ${card.map((c) => `${c.finalUnits}u`).join(" + ")} = ${exposure}u (daily cap ${cfg.dailyCap}u, per-game cap 2u, per-bet cap 2u / 1u model-priced).`
        : "Nothing to size — no candidate earned a stake.",
      mood: "info",
    });
    await trace(runId, {
      layer: "council", agent: "COMMISSIONER",
      message: card.length
        ? `Card released: ${card.map((c) => `${c.pick} (${pct(c.modelProb, 0)} · ${c.priceSource === "model" ? "model price" : `EV ${(c.ev * 100).toFixed(1)}%`})`).join(" | ")}${leans.length ? ` — plus ${leans.length} lean${leans.length === 1 ? "" : "s"}, no stake` : ""}`
        : `No play cleared the bar. ${leans.length ? `${leans.length} lean${leans.length === 1 ? "" : "s"} published with no stake. ` : ""}This is a decision, not a failure.`,
      mood: card.length ? "success" : "warn",
    });

    const decision: CouncilDecision = {
      headline, memo, avoided,
      discipline, exposure, considered: all.length, passed: all.length - card.length,
      noPlay: card.length === 0 && standing.length === 0,
      leans: leans.length, funnel, agentActivity,
    };
    await finishRun(runId, ownerId, run.slateDate, decision, card, health.buckets, leans, standing, knobs, playbookNos);
  } catch (err) {
    await trace(runId, {
      layer: "system",
      agent: "KERNEL",
      message: `fault: ${err instanceof Error ? err.message : "unknown"}. Emergency shutdown.`,
      mood: "error",
    });
    await db.update(runs).set({ status: "failed", completedAt: new Date() }).where(eq(runs.id, runId));
  }
}

// ---------------------------------------------------------------------------
// persistence
// ---------------------------------------------------------------------------

/** Stable identity of a wager: same bet on the same game = same key. */
export function dedupeKeyFor(
  slateDate: string,
  c: { game: { sport: string; eventId: string }; category: string; grade: GradeSpec },
): string {
  const g = c.grade;
  // Fight picks used to carry no segment; normalising keeps a v5 pick on the same
  // wager from being counted twice against one already on the ledger.
  const seg = g.segment === "FIGHT" ? "FULL" : (g.segment ?? "FULL");
  const parts = [
    slateDate,
    c.game.sport,
    c.game.eventId,
    c.category,
    g.side ?? "",
    g.line ?? "",
    g.teamAbbr ?? "",
    g.player ?? "",
    g.stat ?? "",
    seg,
  ];
  // Only where side + line don't already identify the wager.
  const m = g.mma;
  if (m?.kind === "method") parts.push(`${m.fighter}:${m.method}`);
  else if (m?.kind === "sigstr" || m?.kind === "td") parts.push(m.fighter);
  return parts.join("|");
}

async function finishRun(
  runId: number,
  ownerId: string,
  slateDate: string,
  decision: CouncilDecision,
  card: Candidate[],
  health: Map<string, BucketHealth>,
  leans: Candidate[] = [],
  standing: LedgerPick[] = [],
  knobs: Knobs = DEFAULT_KNOBS,
  playbookNos: Record<string, number> = {},
): Promise<void> {
  // Picks from earlier runs that the council still endorses: acknowledged, never re-inserted.
  const repeats: NonNullable<CouncilDecision["repeats"]> = standing.map((r) => ({
    pick: r.pick, matchup: r.matchup, firstRunId: r.runId, outcome: r.outcome,
  }));
  const carried: number[] = standing.map((r) => r.id);
  let released = 0;
  const leanSet = new Set(leans.map((c) => c.id));

  for (const c of [...card, ...leans]) {
    const isLean = leanSet.has(c.id);
    const key = dedupeKeyFor(slateDate, c);
    // Same wager identity already on the ledger? Acknowledge it instead of
    // inserting a clone — a duplicate row would settle a second time and
    // silently double-count the win or loss.
    const [existing] = await db
      .select({ id: predictions.id, runId: predictions.runId, outcome: predictions.outcome })
      .from(predictions)
      .where(eq(predictions.dedupeKey, key))
      .limit(1);

    if (existing) {
      carried.push(existing.id);
      repeats.push({ pick: c.pick, matchup: c.game.matchup, firstRunId: existing.runId, outcome: existing.outcome });
      continue;
    }

    const inserted = await db
      .insert(predictions)
      .values({
        ownerId,
        dedupeKey: key,
        runId,
        sortOrder: released,
        slateDate,
        sport: c.game.sport,
        eventId: c.game.eventId,
        matchup: c.game.matchup,
        startTime: c.game.startTime ? new Date(c.game.startTime) : null,
        category: c.category,
        pick: c.pick,
        lineLabel: c.lineLabel,
        odds: c.odds,
        // a lean carries NO suggested stake; that zero is also how every screen recognises one
        units: isLean ? 0 : (c.finalUnits ?? sizeOf(c, health.get(c.bucket) ?? NEUTRAL, knobs)),
        // v5: confidence is the estimated WIN PROBABILITY (%), edge is EV per unit (%)
        confidence: Math.round(c.modelProb * 1000) / 10,
        edge: Math.round(c.ev * 1000) / 10,
        modelProb: c.modelProb,
        marketProb: c.marketProb,
        priceSource: c.priceSource,
        minPrice: c.minOdds,
        engineVersion: ENGINE_VERSION,
        agents: c.signals,
        playbooks: stampPlaybooks(c.signals, playbookNos),
        reasoning: `${isLean ? "LEAN — below the bar, no stake suggested. " : ""}${c.discount ? `${c.thesis} Reviewers: ${c.discount}` : c.thesis}`,
        grade: c.grade,
        outcome: "pending",
      })
      // belt & braces: the unique index also blocks a race between two runs
      .onConflictDoNothing()
      .returning({ id: predictions.id });
    if (inserted.length) released++;
    else repeats.push({ pick: c.pick, matchup: c.game.matchup, firstRunId: runId, outcome: "pending" });
  }

  const finalDecision: CouncilDecision = { ...decision, repeats };

  // An empty run is KEPT. Under the old forced-ten-picks engine an empty run
  // meant "nothing happened" and was deleted — but now a pass is a deliberate,
  // informative result, and deleting it made the client's poll 404 and hang.
  await db
    .update(runs)
    .set({ status: "completed", council: finalDecision, carried, completedAt: new Date() })
    .where(eq(runs.id, runId));
}

// ---------------------------------------------------------------------------
// grading engine — settles pending bets against final scores, then pays the
// agents their rating adjustments
// ---------------------------------------------------------------------------

/** Legacy (v4) fight rows had no structured market; rebuild it from side/line. */
export function legacyMma(category: string, g: GradeSpec): MmaGrade | null {
  if (g.mma) return g.mma;
  if (category === "fight_ml" && (g.side === "home" || g.side === "away")) return { kind: "ml", fighter: g.side };
  // side "under" == wagered on a finish, "over" == wagered on a decision
  if (category === "fight_method") return { kind: "distance", yes: g.side === "over" };
  if (category === "fight_rounds" && g.line != null && (g.side === "over" || g.side === "under")) {
    return { kind: "rounds", dir: g.side, line: g.line };
  }
  return null;
}

const STALE_DAYS = 5;
const STATS_GRACE_DAYS = 3;

/**
 * Compute and store (upsert) a forecast for every game the scouts could read: our win probability for the
 * side we favour, next to the vig-free market's (see forecast.ts). It is a PREDICTION, not a bet — no stake,
 * no selection. The number comes straight from the deterministic scout, before any LLM review or card
 * selection, so it does not depend on discipline, keys or who ran the slate. The latest pre-game forecast
 * wins; a graded row is frozen. Shared by a run and by the daily job (runId null). Returns how many were
 * stored; throws on a database error and leaves the decision to the caller.
 */
export async function storeForecasts(
  runId: number | null,
  slateDate: string,
  pre: GameInfo[],
  intels: { g: GameInfo; intel: GameIntel }[],
): Promise<number> {
  const intelOf = new Map(intels.map((x) => [x.g.eventId, x.intel]));
  const byGame = new Map<string, GameForecast>();
  for (const g of pre) {
    const intel = intelOf.get(g.eventId);
    const f = g.combat ? forecastBout(g) : intel ? forecastTeam(g, intel) : null;
    if (f) byGame.set(`${f.sport}|${f.eventId}`, f); // one per game (a single INSERT can't touch a row twice)
  }
  const rows = [...byGame.values()];
  if (!rows.length) return 0;
  await db
    .insert(forecasts)
    .values(
      rows.map((f) => ({
        slateDate,
        sport: f.sport,
        eventId: f.eventId,
        matchup: f.matchup,
        startTime: new Date(f.startTime),
        pick: f.pick,
        side: f.side,
        pModel: f.pModel,
        pMarket: f.pMarket,
        note: f.note,
        runId,
        engineVersion: ENGINE_VERSION,
      })),
    )
    .onConflictDoUpdate({
      target: [forecasts.slateDate, forecasts.sport, forecasts.eventId],
      set: {
        matchup: sql`excluded.matchup`,
        startTime: sql`excluded.start_time`,
        pick: sql`excluded.pick`,
        side: sql`excluded.side`,
        pModel: sql`excluded.p_model`,
        pMarket: sql`excluded.p_market`,
        note: sql`excluded.note`,
        runId: sql`excluded.run_id`,
        engineVersion: sql`excluded.engine_version`,
        updatedAt: new Date(),
      },
      setWhere: eq(forecasts.outcome, "pending"), // a graded forecast is frozen
    });
  return rows.length;
}

/** A run's forecast step. Best-effort: the scoreboard must never be able to break a run. */
async function recordForecasts(
  runId: number,
  slateDate: string,
  pre: GameInfo[],
  intels: { g: GameInfo; intel: GameIntel }[],
): Promise<void> {
  try {
    const stored = await storeForecasts(runId, slateDate, pre, intels);
    await trace(runId, {
      layer: "system",
      agent: "KERNEL",
      message: `Forecast: a win probability for ${stored} of ${pre.length} upcoming games (ours next to the vig-free market's)${stored < pre.length ? ` — the rest have no posted moneyline or a readable board, so there is nothing to anchor to` : ""}. A forecast is a prediction, not a bet: stakes come only from the council's card.`,
      mood: "info",
    });
  } catch (e) {
    await trace(runId, {
      layer: "system",
      agent: "KERNEL",
      message: `Forecast storage skipped (${e instanceof Error ? e.message.slice(0, 120) : "unknown error"}) — the run carries on.`,
      mood: "warn",
    });
  }
}

export async function gradePending(): Promise<{
  graded: number;
  wins: number;
  losses: number;
  pushes: number;
  voided: number;
  /** present only when grading moved a slacking agent up its ladder */
  playbooks?: PlaybookChange[];
}> {
  await ensureSchema();
  const pending = await db
    .select()
    .from(predictions)
    .where(and(eq(predictions.outcome, "pending"), lt(predictions.startTime, new Date(Date.now() - 45 * 60_000))))
    .orderBy(asc(predictions.id))
    .limit(250);
  const result: Awaited<ReturnType<typeof gradePending>> = { graded: 0, wins: 0, losses: 0, pushes: 0, voided: 0 };
  if (!pending.length) {
    // Playbook eligibility is a scheduled evaluation, not a side effect of there
    // being something to grade today. A no-pending cycle must still reevaluate.
    try {
      const moved = await reviewPlaybooks();
      if (moved.length) result.playbooks = moved;
    } catch {
      // Best effort; a later grading cycle retries.
    }
    return result;
  }

  const finalsCache = new Map<string, FinalScore[]>();
  const creditList: GradedForRating[] = [];

  const record = async (
    p: (typeof pending)[number],
    outcome: Outcome,
    finalScore: string,
  ): Promise<void> => {
    await db
      .update(predictions)
      .set({ outcome, finalScore, gradedAt: new Date() })
      .where(eq(predictions.id, p.id));
    // Only the canonical row of a wager credits agents (duplicates are never inserted), and a
    // lean (no stake) is a shadow pick: it must not move anyone's rating or record. A void is counted
    // on the playbook's record (so the card shows it) but never in the rating.
    const credit = (): void => {
      if (p.units > 0) {
        creditList.push({ agents: p.agents, outcome, modelProb: p.modelProb, confidence: p.confidence, odds: p.odds, playbooks: p.playbooks });
      }
    };
    if (outcome === "void") {
      result.voided++;
      credit();
      return;
    }
    result.graded++;
    if (outcome === "win") result.wins++;
    else if (outcome === "loss") result.losses++;
    else result.pushes++;
    credit();
  };

  const ageDays = (p: (typeof pending)[number]): number =>
    p.startTime ? (Date.now() - p.startTime.getTime()) / 86_400_000 : 0;

  for (const p of pending) {
    try {
      const key = `${p.slateDate}|${p.sport}`;
      if (!finalsCache.has(key)) finalsCache.set(key, await getFinals(p.slateDate, p.sport));
      const f = finalsCache.get(key)!.find((x) => x.eventId === p.eventId);
      const g = p.grade as GradeSpec;

      if (!f || f.status !== "post") {
        // Postponed / cancelled / never reported: refund rather than hang forever.
        if (ageDays(p) > STALE_DAYS) await record(p, "void", `No result after ${STALE_DAYS} days — voided`);
        continue;
      }

      // ---------------- MMA ----------------
      if (p.category.startsWith("fight_")) {
        const mma = legacyMma(p.category, g);
        if (!mma) continue;
        let stats: FightStatsLike | null = null;
        if (mma.kind === "sigstr" || mma.kind === "td") {
          const ref = g.fightRef;
          const league = (ref?.league ?? f.league ?? "ufc") as "ufc" | "pfl";
          const cardId = ref?.cardId ?? f.cardId;
          const awayId = ref?.awayId ?? f.awayId ?? null;
          const homeId = ref?.homeId ?? f.homeId ?? null;
          if (cardId && awayId && homeId) {
            const [a, h] = await Promise.all([
              fetchFightStatLine(league, cardId, p.eventId, awayId),
              fetchFightStatLine(league, cardId, p.eventId, homeId),
            ]);
            stats = { away: a, home: h };
          }
        }
        const outcome = settleMma(mma, f, stats);
        if (outcome == null) {
          if (ageDays(p) > STATS_GRACE_DAYS) {
            await record(p, "void", "Fight stats were never published by the feed — voided (stake returned)");
          }
          continue;
        }
        await record(p, outcome, describeFight(f, stats));
        continue;
      }

      // ---------------- team sports ----------------
      let playerValue: number | null | undefined;
      if (p.category === "player_prop" && g.player && g.stat) {
        playerValue = await lookupPlayerStat(p.sport, p.eventId, g.player, g.stat);
      }
      const settled = settleTeam(p.category, g, f, playerValue);
      if (!settled) {
        if (ageDays(p) > STALE_DAYS) await record(p, "void", "Result data never became available — voided");
        continue;
      }
      await record(p, settled.outcome, settled.finalScore);
    } catch {
      /* leave it pending; the next sync retries */
    }
  }

  // settle agent ratings and playbook records afterwards
  await settleAgentRatings(creditList);
  // A slacking agent steps up its ladder — best-effort: grading must never fail because of it.
  try {
    const moved = await reviewPlaybooks();
    if (moved.length) result.playbooks = moved;
  } catch {
    /* the next grading pass looks again */
  }
  return result;
}

/**
 * Grade no-stake shadow observations using the same team / MMA settlement functions as real bets.
 * These writes are isolated to shadow_evaluations; they never update predictions, user_bets, agent ratings or playbooks.
 */
export async function gradeShadowEvaluations(): Promise<{ graded: number; wins: number; losses: number; pushes: number; voided: number }> {
  const result = { graded: 0, wins: 0, losses: 0, pushes: 0, voided: 0 };
  try {
    const pending = await db
      .select()
      .from(shadowEvaluations)
      .where(and(eq(shadowEvaluations.outcome, "pending"), lt(shadowEvaluations.startTime, new Date(Date.now() - 45 * 60_000))))
      .orderBy(asc(shadowEvaluations.id))
      .limit(500);
    if (!pending.length) return result;

    const finalsCache = new Map<string, FinalScore[]>();
    const record = async (id: number, outcome: Outcome, finalScore: string): Promise<void> => {
      await db.update(shadowEvaluations)
        .set({ outcome, finalScore, gradedAt: new Date() })
        .where(and(eq(shadowEvaluations.id, id), eq(shadowEvaluations.outcome, "pending")));
      if (outcome === "void") result.voided++;
      else if (outcome === "push") result.pushes++;
      else {
        result.graded++;
        if (outcome === "win") result.wins++;
        else result.losses++;
      }
    };
    const ageDays = (row: (typeof pending)[number]) => (Date.now() - row.startTime.getTime()) / 86_400_000;

    for (const row of pending) {
      try {
        const key = `${row.slateDate}|${row.sport}`;
        if (!finalsCache.has(key)) finalsCache.set(key, await getFinals(row.slateDate, row.sport));
        const final = finalsCache.get(key)!.find((item) => item.eventId === row.eventId);
        const grade = row.grade as GradeSpec;
        if (!final || final.status !== "post") {
          if (ageDays(row) > STALE_DAYS) await record(row.id, "void", `No result after ${STALE_DAYS} days — shadow void`);
          continue;
        }

        if (row.category.startsWith("fight_")) {
          const mma = legacyMma(row.category, grade);
          if (!mma) continue;
          let stats: FightStatsLike | null = null;
          if (mma.kind === "sigstr" || mma.kind === "td") {
            const ref = grade.fightRef;
            const league = (ref?.league ?? final.league ?? "ufc") as "ufc" | "pfl";
            const cardId = ref?.cardId ?? final.cardId;
            const awayId = ref?.awayId ?? final.awayId ?? null;
            const homeId = ref?.homeId ?? final.homeId ?? null;
            if (cardId && awayId && homeId) {
              const [away, home] = await Promise.all([
                fetchFightStatLine(league, cardId, row.eventId, awayId),
                fetchFightStatLine(league, cardId, row.eventId, homeId),
              ]);
              stats = { away, home };
            }
          }
          const outcome = settleMma(mma, final, stats);
          if (outcome == null) {
            if (ageDays(row) > STATS_GRACE_DAYS) await record(row.id, "void", "Fight stats were never published — shadow void");
            continue;
          }
          await record(row.id, outcome, describeFight(final, stats));
          continue;
        }

        let playerValue: number | null | undefined;
        if (row.category === "player_prop" && grade.player && grade.stat) {
          playerValue = await lookupPlayerStat(row.sport, row.eventId, grade.player, grade.stat);
        }
        const settled = settleTeam(row.category, grade, final, playerValue);
        if (!settled) {
          if (ageDays(row) > STALE_DAYS) await record(row.id, "void", "Result data never became available — shadow void");
          continue;
        }
        await record(row.id, settled.outcome, settled.finalScore);
      } catch {
        // Provider / feed gaps keep the row pending for the next grade cycle.
      }
    }
  } catch {
    // Shadow grading is best-effort; it must never block actual bets or forecasts.
  }
  return result;
}

export async function gradeForecasts(): Promise<{ graded: number; wins: number; losses: number; voided: number }> {
  await ensureSchema();
  // Grade counterfactuals even when there are no pending forecast rows.
  await gradeShadowEvaluations();
  const pending = await db
    .select()
    .from(forecasts)
    .where(and(eq(forecasts.outcome, "pending"), lt(forecasts.startTime, new Date(Date.now() - 45 * 60_000))))
    .orderBy(asc(forecasts.id))
    .limit(400);
  const result = { graded: 0, wins: 0, losses: 0, voided: 0 };
  if (!pending.length) return result;

  const finalsCache = new Map<string, FinalScore[]>();
  const record = async (id: number, outcome: "win" | "loss" | "void", finalScore: string): Promise<void> => {
    await db
      .update(forecasts)
      .set({ outcome, finalScore, gradedAt: new Date() })
      .where(and(eq(forecasts.id, id), eq(forecasts.outcome, "pending"))); // never regrade
    if (outcome === "void") result.voided++;
    else {
      result.graded++;
      if (outcome === "win") result.wins++;
      else result.losses++;
    }
  };

  for (const fc of pending) {
    try {
      const key = `${fc.slateDate}|${fc.sport}`;
      if (!finalsCache.has(key)) finalsCache.set(key, await getFinals(fc.slateDate, fc.sport));
      const fin = finalsCache.get(key)!.find((x) => x.eventId === fc.eventId);
      const ageDays = (Date.now() - fc.startTime.getTime()) / 86_400_000;
      if (!fin || fin.status !== "post") {
        if (ageDays > STALE_DAYS) await record(fc.id, "void", `No result after ${STALE_DAYS} days — voided`);
        continue;
      }
      const side = fc.side === "away" ? "away" : "home";
      if (COMBAT_SPORTS.has(fc.sport)) {
        const o = settleMma({ kind: "ml", fighter: side }, fin, null);
        if (o == null) continue; // winner not published yet — retry next sync
        await record(fc.id, o === "win" || o === "loss" ? o : "void", describeFight(fin, null));
        continue;
      }
      const settled = settleTeam("moneyline", { side, line: null }, fin);
      if (!settled) {
        if (ageDays > STALE_DAYS) await record(fc.id, "void", "Result data never became available — voided");
        continue;
      }
      await record(fc.id, settled.outcome === "win" || settled.outcome === "loss" ? settled.outcome : "void", settled.finalScore);
    } catch {
      /* leave it pending; the next sync retries */
    }
  }
  return result;
}
