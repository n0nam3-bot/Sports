/**
 * Playbooks — versioned, measured agent configurations (v5.5.0).
 *
 * A PLAYBOOK is what an agent is running right now: its text and its settings. Every time either
 * changes (a built-in upgrade, the owner hand-tuning a reviewer, a reset, a restore, or an
 * automatic step up the ladder) a NEW playbook starts with a clean record — wins, losses, pushes,
 * voids and win % all back to zero — and the old one is archived with the record it earned. So the
 * numbers on an agent's card always belong to the text and settings you can read on the same card.
 *
 * Why this is not the old "self-improvement" (see HANDOFF §20): nothing here lets a model rewrite
 * a prompt. An agent that is clearly slacking steps to the next rung of a LADDER that was written
 * and reviewed by a person, and every rung is STRICTER than the one before. Nothing in this file can
 * LOWER a bar, and `cleanParams` clamps whatever is stored in the database back to "no looser than
 * built-in", so even a corrupted row cannot. (Picks compete for slots — two per game, a daily cap,
 * no contradictory fight picks — so when a stricter rung removes one, a candidate that was crowded
 * out before can take the slot it frees. Every pick released still clears every bar; what is guaranteed is
 * that no bar is lower, not that the new card is a subset of the old one.)
 *
 * Pure logic only (no I/O): it is unit-tested without a database.
 */

import type { Candidate } from "./candidate";
import { clamp, impliedProb } from "./edge";

/** deterministic = plain code, no model ever reads its text; reviewer = its text is sent to an LLM. */
export type AgentKind = "deterministic" | "reviewer";

export type PlaybookSource = "builtin" | "handtune" | "reset" | "restore" | "auto" | "archived";

/**
 * The settings a playbook can change. Every one is "stricter when it moves away from the built-in":
 *  tilt        QUANT / MEDIC / CHRONO — the smallest nudge (as a fraction of σ) that counts as backing a pick   ↑
 *  maxVig      SHARP — the most vig the book may charge on a side it backs                                     ↓
 *  capScale    RISK — multiplies the per-bet stake ceilings (2u posted-line, 1u model-priced)                   ↓
 *  coldZ       HISTORIAN — how cold a market bucket must be (z) before stakes are halved                        ↑ toward 0
 *  frozenZ     HISTORIAN — how cold before a bucket is paused                                                   ↑ toward 0
 *  probLift    MMA_EXPERT — added to every MMA probability floor                                                ↑
 *  evSurcharge everyone else — extra expected value demanded of any pick this agent backs                       ↑
 */
export interface PlaybookParams {
  tilt?: number;
  maxVig?: number;
  capScale?: number;
  coldZ?: number;
  frozenZ?: number;
  probLift?: number;
  evSurcharge?: number;
}

export interface LadderStep {
  label: string;
  /** one plain sentence for the owner: what changes and why it is the right lever for this agent */
  why: string;
  /** the full settings in force at this step (anything not listed stays at the built-in) */
  params: PlaybookParams;
  /** reviewers only: the stance paragraph added to the prompt at this step */
  stance?: string;
}

// ---------------------------------------------------------------------------
// the rules for judging an agent
// ---------------------------------------------------------------------------

/** below this many graded wins+losses on the current playbook, nobody is judged */
export const MIN_GRADED_TO_JUDGE = 20;
/** an agent's playbook may only be changed automatically on at least this much evidence */
export const MIN_GRADED_TO_UPGRADE = 40;
/** z at or below this is a warning ("slipping") */
export const SLIPPING_Z = -1.0;
/** z at or below this, with enough bets, is "slacking" — about a 5 % one-sided chance of plain bad luck */
export const SLACKING_Z = -1.645;
/** a playbook is never replaced automatically before it has had this long */
export const MIN_DAYS_ON_PLAYBOOK = 7;

export interface PlaybookRecord {
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  /** sum of the break-even probabilities of the prices taken, over graded wins + losses */
  expWins: number;
  /** sum of p·(1−p) over the same bets */
  expVar: number;
}

export type Standing = "new" | "on_track" | "slipping" | "slacking";

export interface StandingInfo {
  status: Standing;
  /** graded wins + losses on this playbook */
  graded: number;
  wins: number;
  /** wins expected if the picks merely broke even at the prices taken */
  expectedWins: number;
  z: number | null;
  /** wins ÷ (wins + losses), 0–100 */
  winPct: number | null;
  /** the break-even win rate of the prices taken, 0–100 */
  breakEvenPct: number | null;
  note: string;
}

const r1 = (x: number): number => Math.round(x * 10) / 10;
const r2 = (x: number): number => Math.round(x * 100) / 100;
/** For percentages: enough decimals to hide float noise (55.00000000000001) without rounding twice on the way to the screen. */
const r4 = (x: number): number => Math.round(x * 1e4) / 1e4;

/** The break-even probability one graded pick contributes (same benchmark as the bucket gate in health.ts). */
export function breakEven(odds: number): number {
  if (typeof odds !== "number" || !Number.isFinite(odds) || Math.abs(odds) < 100) return 0.5;
  return clamp(impliedProb(odds), 0.02, 0.98);
}

export function winPctOf(r: Pick<PlaybookRecord, "wins" | "losses">): number | null {
  const n = r.wins + r.losses;
  return n > 0 ? r4((r.wins / n) * 100) : null;
}

export function standingOf(r: PlaybookRecord): StandingInfo {
  const graded = r.wins + r.losses;
  const z = r.expVar > 0 ? (r.wins - r.expWins) / Math.sqrt(r.expVar) : null;
  const base = {
    graded,
    wins: r.wins,
    expectedWins: r1(r.expWins),
    z: z == null ? null : r2(z),
    winPct: winPctOf(r),
    breakEvenPct: graded > 0 ? r4((r.expWins / graded) * 100) : null,
  };
  const line = `${r.wins}-${r.losses} vs ${r1(r.expWins)} expected`;
  if (graded < MIN_GRADED_TO_JUDGE || z == null) {
    return { ...base, status: "new", note: `${graded} graded — ${MIN_GRADED_TO_JUDGE} needed before this playbook is judged` };
  }
  if (z <= SLACKING_Z && graded >= MIN_GRADED_TO_UPGRADE) {
    return { ...base, status: "slacking", note: `${line} (z ${r2(z)}) — clearly below what its prices needed` };
  }
  if (z <= SLIPPING_Z) {
    const more = graded < MIN_GRADED_TO_UPGRADE ? ` — ${MIN_GRADED_TO_UPGRADE} graded are needed before its playbook may change` : "";
    return { ...base, status: "slipping", note: `${line} (z ${r2(z)})${more}` };
  }
  return { ...base, status: "on_track", note: `${line} (z ${r2(z)})` };
}

export interface UpgradeInput {
  record: PlaybookRecord;
  startedAt: Date;
  now: Date;
  /** the rung the agent is on now (0 = built-in) */
  step: number;
  /** how many rungs its ladder has */
  steps: number;
  enabled: boolean;
}

export interface UpgradeDecision {
  action: "upgrade" | "hold";
  standing: StandingInfo;
  reason: string;
}

/** Should this agent move up one rung? Pure: the caller supplies the record, the clock and the switch. */
export function decideUpgrade(i: UpgradeInput): UpgradeDecision {
  const standing = standingOf(i.record);
  const hold = (reason: string): UpgradeDecision => ({ action: "hold", standing, reason });
  if (!i.enabled) return hold("automatic upgrades are switched off (PLAYBOOK_AUTO=off)");
  if (i.steps <= 0) return hold("this agent has no ladder");
  if (standing.status !== "slacking") return hold(standing.note);
  const days = (i.now.getTime() - i.startedAt.getTime()) / 86_400_000;
  if (days < MIN_DAYS_ON_PLAYBOOK) return hold(`slacking, but this playbook is only ${r1(days)} days old (${MIN_DAYS_ON_PLAYBOOK} needed)`);
  if (i.step >= i.steps) return hold("slacking at the top of its ladder — only the owner can change it now");
  return {
    action: "upgrade",
    standing,
    reason: `${standing.note}; ${standing.graded} graded over ${r1(days)} days`,
  };
}

// ---------------------------------------------------------------------------
// settings → what the engine actually uses
// ---------------------------------------------------------------------------

/** The built-in settings. Everything the engine did before 5.5.0 is exactly this. */
export const BUILT_IN = {
  tilt: 0.03,
  maxVig: 0.02,
  capScale: 1,
  coldZ: -1.3,
  frozenZ: -2.0,
  probLift: 0,
  evSurcharge: 0,
} as const;

/** The only range each setting may take. Anything stored outside it is pulled back in, so the built-in is the loosest possible. */
const BOUNDS: Record<keyof PlaybookParams, [number, number]> = {
  tilt: [BUILT_IN.tilt, 0.2],
  maxVig: [0.002, BUILT_IN.maxVig],
  capScale: [0.25, BUILT_IN.capScale],
  coldZ: [BUILT_IN.coldZ, -0.3],
  frozenZ: [BUILT_IN.frozenZ, -0.8],
  probLift: [BUILT_IN.probLift, 0.1],
  evSurcharge: [BUILT_IN.evSurcharge, 0.03],
};

/** Keep only the settings we know, as finite numbers, clamped to "no looser than built-in". */
export function cleanParams(raw: unknown): PlaybookParams {
  const out: PlaybookParams = {};
  if (!raw || typeof raw !== "object") return out;
  const src = raw as Record<string, unknown>;
  for (const key of Object.keys(BOUNDS) as (keyof PlaybookParams)[]) {
    const v = src[key];
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const [lo, hi] = BOUNDS[key];
    out[key] = clamp(v, lo, hi);
  }
  return out;
}

/** Is `a` at least as strict as `b` on every setting? (A setting a playbook doesn't mention is the built-in.) */
export function isStricterOrEqual(a: PlaybookParams, b: PlaybookParams): boolean {
  const g = (p: PlaybookParams, k: keyof PlaybookParams): number => p[k] ?? BUILT_IN[k];
  const eps = 1e-12;
  return (
    g(a, "tilt") >= g(b, "tilt") - eps &&
    g(a, "maxVig") <= g(b, "maxVig") + eps &&
    g(a, "capScale") <= g(b, "capScale") + eps &&
    g(a, "coldZ") >= g(b, "coldZ") - eps &&
    g(a, "frozenZ") >= g(b, "frozenZ") - eps &&
    g(a, "probLift") >= g(b, "probLift") - eps &&
    g(a, "evSurcharge") >= g(b, "evSurcharge") - eps
  );
}

/** What the pipeline reads once per run, built from the roster's current playbooks. */
export interface Knobs {
  tilt: { QUANT: number; MEDIC: number; CHRONO: number };
  maxVig: number;
  capScale: number;
  coldZ: number;
  frozenZ: number;
  probLift: number;
  /** extra EV demanded of a pick, by the codename of an agent that backs it (the largest one applies) */
  surcharge: Record<string, number>;
}

export const DEFAULT_KNOBS: Knobs = {
  tilt: { QUANT: BUILT_IN.tilt, MEDIC: BUILT_IN.tilt, CHRONO: BUILT_IN.tilt },
  maxVig: BUILT_IN.maxVig,
  capScale: BUILT_IN.capScale,
  coldZ: BUILT_IN.coldZ,
  frozenZ: BUILT_IN.frozenZ,
  probLift: BUILT_IN.probLift,
  surcharge: {},
};

export function knobsFrom(rows: { codename: string; params?: unknown }[]): Knobs {
  const k: Knobs = {
    tilt: { ...DEFAULT_KNOBS.tilt },
    maxVig: DEFAULT_KNOBS.maxVig,
    capScale: DEFAULT_KNOBS.capScale,
    coldZ: DEFAULT_KNOBS.coldZ,
    frozenZ: DEFAULT_KNOBS.frozenZ,
    probLift: DEFAULT_KNOBS.probLift,
    surcharge: {},
  };
  for (const row of rows) {
    const p = cleanParams(row.params);
    switch (row.codename) {
      case "QUANT":
      case "MEDIC":
      case "CHRONO":
        if (p.tilt != null) k.tilt[row.codename] = p.tilt;
        break;
      case "SHARP":
        if (p.maxVig != null) k.maxVig = p.maxVig;
        break;
      case "RISK":
        if (p.capScale != null) k.capScale = p.capScale;
        break;
      case "HISTORIAN":
        if (p.coldZ != null) k.coldZ = p.coldZ;
        if (p.frozenZ != null) k.frozenZ = p.frozenZ;
        break;
      case "MMA_EXPERT":
        if (p.probLift != null) k.probLift = p.probLift;
        break;
      default:
        break;
    }
    if (p.evSurcharge != null && p.evSurcharge > 0 && !["QUANT", "MEDIC", "CHRONO", "SHARP", "RISK", "HISTORIAN", "MMA_EXPERT"].includes(row.codename)) {
      k.surcharge[row.codename] = p.evSurcharge;
    }
  }
  return k;
}

/** The step the stake ceilings move on (a quarter unit). */
export const STAKE_STEP = 0.25;

/** A per-bet ceiling scaled by RISK's setting and kept on the quarter-unit grid (never rounded up). */
export function capFor(base: number, capScale: number): number {
  const scaled = base * clamp(capScale, 0.25, 1);
  return Math.max(STAKE_STEP, Math.floor(scaled / STAKE_STEP + 1e-9) * STAKE_STEP);
}

/**
 * Who stands behind a candidate before the card is chosen — the agents whose rules it satisfies.
 * (RISK is added later, once the stake is known: see `stampAgents`.) One definition, used both to apply
 * a slacking agent's surcharge and to credit the agents afterwards, so the two can never disagree.
 */
export function backersOf(c: Pick<Candidate, "signals" | "reviewBackers" | "agree" | "odds" | "modelProb">, health: { n: number }): Set<string> {
  const out = new Set<string>([...c.signals, ...(c.reviewBackers ?? [])]);
  out.add("COMMISSIONER"); // the card's record is the commissioner's record
  if (c.agree >= 2) out.add("STRATEGA"); // convergence of independent signals
  if (c.odds > 0 || c.modelProb < 0.5) out.add("CONTRARIAN"); // plus-money / underdog angles
  if (health.n >= 20) out.add("HISTORIAN"); // a measured track record informed the decision
  return out;
}

/** The extra EV a pick must clear because of the agents that back it (the largest surcharge, not the sum). */
export function surchargeFor(
  c: Pick<Candidate, "signals" | "reviewBackers" | "agree" | "odds" | "modelProb">,
  health: { n: number },
  knobs: Knobs,
): number {
  let max = 0;
  for (const who of backersOf(c, health)) max = Math.max(max, knobs.surcharge[who] ?? 0);
  return max;
}
