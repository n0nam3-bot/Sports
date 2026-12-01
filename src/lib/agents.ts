import { db } from "@/db";
import {
  agentPlaybooks,
  agents,
  type AgentPlaybookRow,
  type AgentRow,
  type ImprovementEntry,
} from "@/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";
import { ensureSchema } from "./schema";
import { HOUSE } from "./owner";
import { clamp } from "./edge";
import { AGENT_DEFS, DEF_BY_ID, PROMPT_VERSION, type AgentDef } from "./roster";
import {
  breakEven,
  cleanParams,
  decideUpgrade,
  standingOf,
  winPctOf,
  type AgentKind,
  type PlaybookParams,
  type PlaybookSource,
  type StandingInfo,
} from "./playbook";

/**
 * The roster itself (what each agent is for, its prompt or spec, its ladder) lives in roster.ts as pure data.
 * This file is the database side: seeding, versioned playbooks, grading-time credit, automatic upgrades.
 */
export { AGENT_DEFS, PROMPT_VERSION };
export type { AgentDef };

export const DEFAULT_AGENT_ORDER = AGENT_DEFS.map((d) => d.id);

const oneLine = (s: string, n = 400): string => s.replace(/\s+/g, " ").slice(0, n);

/** The kill switch for automatic ladder steps. Everything else (history, resets, restores) keeps working. */
export function autoUpgradesEnabled(): boolean {
  return (process.env.PLAYBOOK_AUTO ?? "on").trim().toLowerCase() !== "off";
}

// ---------------------------------------------------------------------------
// playbooks: one row of history per version, a clean record for each
// ---------------------------------------------------------------------------

export interface NextPlaybook {
  prompt: string;
  params: PlaybookParams;
  ladderStep: number;
  source: PlaybookSource;
  /** short: shown on the card and in the history */
  reason: string;
  /** longer: the log entry */
  detail: string;
}

/**
 * End the agent's current playbook and begin the next one with every counter at zero.
 *
 * The playbook that ends is archived first, with the record it earned (a late result still lands on it:
 * a pick is credited to the playbook it was released under). The switch itself is conditional on the
 * playbook number, so two concurrent requests can't both advance an agent. Returns false if someone else already did.
 */
export async function startPlaybook(row: AgentRow, next: NextPlaybook, now: Date = new Date()): Promise<boolean> {
  const def = DEF_BY_ID.get(row.agentKey);
  await db
    .insert(agentPlaybooks)
    .values({
      ownerId: row.ownerId,
      agentKey: row.agentKey,
      no: row.playbookNo,
      source: row.playbookSource,
      note: row.playbookNote,
      prompt: row.prompt,
      params: cleanParams(row.params),
      ladderStep: row.ladderStep,
      startedAt: row.playbookStartedAt,
      endedAt: now,
      wins: row.wins,
      losses: row.losses,
      pushes: row.pushes,
      voids: row.voids,
      expWins: row.expWins,
      expVar: row.expVar,
      ratingEnd: row.rating,
    })
    .onConflictDoNothing();

  const entry: ImprovementEntry = {
    at: now.toISOString(),
    reason: next.reason,
    detail: next.detail,
    ratingBefore: row.rating,
    ratingAfter: 1500,
  };
  const res = await db
    .update(agents)
    .set({
      prompt: next.prompt,
      params: cleanParams(next.params),
      ladderStep: next.ladderStep,
      playbookNo: row.playbookNo + 1,
      playbookStartedAt: now,
      playbookSource: next.source,
      playbookNote: next.reason,
      rating: 1500,
      wins: 0,
      losses: 0,
      pushes: 0,
      voids: 0,
      expWins: 0,
      expVar: 0,
      improvements: [...(row.improvements ?? []), entry].slice(-12),
      promptVersion: PROMPT_VERSION,
      ...(def ? { job: def.job, title: def.title, codename: def.codename, layer: def.layer, sortOrder: def.sortOrder } : {}),
      updatedAt: now,
    })
    // conditional, so two concurrent requests can't both archive the same playbook
    .where(and(eq(agents.id, row.id), eq(agents.playbookNo, row.playbookNo)))
    .returning({ id: agents.id });
  return res.length > 0;
}

/** Every workspace gets its own private copy of the roster. */
export async function ensureAgentsSeeded(ownerId: string = HOUSE): Promise<void> {
  await ensureSchema();
  const rows = await db.select().from(agents).where(eq(agents.ownerId, ownerId));
  const have = new Set(rows.map((r) => r.agentKey));
  const stale = rows.filter((r) => !DEF_BY_ID.has(r.agentKey));
  const outdated = rows.filter((r) => DEF_BY_ID.has(r.agentKey) && r.promptVersion < PROMPT_VERSION);
  if (have.size >= AGENT_DEFS.length && !stale.length && !outdated.length) return;

  for (const def of AGENT_DEFS) {
    if (have.has(def.id)) continue;
    await db
      .insert(agents)
      .values({
        id: ownerId === HOUSE ? def.id : `${ownerId}:${def.id}`,
        ownerId,
        agentKey: def.id,
        codename: def.codename,
        layer: def.layer,
        sortOrder: def.sortOrder,
        title: def.title,
        job: def.job,
        prompt: def.prompt,
        model: "heuristic-core",
        rating: 1500,
        promptVersion: PROMPT_VERSION,
        playbookNote: `Built-in playbook v${PROMPT_VERSION}`,
      })
      .onConflictDoNothing();
  }

  // Upgrade playbooks from an older version. The previous playbook is ARCHIVED with the record it earned
  // (and quoted in the agent's log), and a new one starts at 0-0 — the engine changed, so the old record
  // measured something else. Nothing is lost.
  for (const row of outdated) {
    const def = DEF_BY_ID.get(row.agentKey)!;
    const total = row.wins + row.losses;
    await startPlaybook(row, {
      prompt: def.prompt,
      params: {},
      ladderStep: 0,
      source: "builtin",
      reason: `Playbook upgraded to v${PROMPT_VERSION}`,
      detail: `Archived v${row.promptVersion} record ${row.wins}W–${row.losses}L${row.pushes ? `–${row.pushes}P` : ""} (${total} graded, rating ${row.rating.toFixed(0)}). Previous prompt: ${oneLine(row.prompt)}`,
    });
  }

  // Remove agents that no longer exist (e.g. the retired MATCHUP scout).
  if (stale.length) {
    await db.delete(agents).where(
      and(
        eq(agents.ownerId, ownerId),
        inArray(
          agents.id,
          stale.map((r) => r.id),
        ),
      ),
    );
  }
}

export async function listAgents(ownerId: string = HOUSE): Promise<AgentRow[]> {
  await ensureAgentsSeeded(ownerId);
  return db
    .select()
    .from(agents)
    .where(eq(agents.ownerId, ownerId))
    .orderBy(agents.sortOrder);
}

export function tierOf(rating: number): { name: string; tone: string } {
  if (rating >= 1650) return { name: "GRANDMASTER", tone: "magenta" };
  if (rating >= 1580) return { name: "ELITE SHARP", tone: "cyan" };
  if (rating >= 1540) return { name: "PRO", tone: "green" };
  if (rating >= 1490) return { name: "JOURNEYMAN", tone: "slate" };
  if (rating >= 1440) return { name: "ROOKIE", tone: "amber" };
  return { name: "ON TRIAL", tone: "red" };
}

// ---------------------------------------------------------------------------
// operator actions (every one starts a NEW playbook with a clean record)
// ---------------------------------------------------------------------------

/**
 * The owner rewrites a REVIEWER's prompt. Only reviewers: a deterministic agent's text is documentation that no
 * model reads, so editing it would change nothing but the words — its behaviour is its settings.
 * The agent's settings and ladder rung are kept: hand-tuning words never silently loosens the engine.
 */
export async function handTuneAgent(row: AgentRow, prompt: string): Promise<"ok" | "unknown" | "deterministic" | "conflict"> {
  const def = DEF_BY_ID.get(row.agentKey);
  if (!def) return "unknown";
  if (def.kind !== "reviewer") return "deterministic";
  const ok = await startPlaybook(row, {
    prompt: prompt.trim().slice(0, 6000),
    params: cleanParams(row.params),
    ladderStep: row.ladderStep,
    source: "handtune",
    reason: "Owner hand-tuned the prompt",
    detail: `Operator edit; the record restarts at 0-0. Replaced: ${oneLine(row.prompt)}`,
  });
  return ok ? "ok" : "conflict";
}

/**
 * Operator action: back to the built-in playbook (rung 0). The playbook being replaced is archived with its
 * record and quoted in the agent's log, so the action is reversible.
 */
export async function resetAgentPlaybook(row: AgentRow, reason = "Operator reset to built-in playbook"): Promise<boolean> {
  const def = DEF_BY_ID.get(row.agentKey);
  if (!def) return false;
  return startPlaybook(row, {
    prompt: def.prompt,
    params: {},
    ladderStep: 0,
    source: "reset",
    reason,
    detail: `Restored the v${PROMPT_VERSION} built-in playbook. Replaced: ${oneLine(row.prompt)}`,
  });
}

/** Operator action: run an archived playbook again (its text and settings), as a new playbook with a clean record. */
export async function restorePlaybook(row: AgentRow, no: number): Promise<"ok" | "missing" | "conflict"> {
  const [old] = await db
    .select()
    .from(agentPlaybooks)
    .where(and(eq(agentPlaybooks.ownerId, row.ownerId), eq(agentPlaybooks.agentKey, row.agentKey), eq(agentPlaybooks.no, no)));
  if (!old || no >= row.playbookNo) return "missing";
  const ok = await startPlaybook(row, {
    prompt: old.prompt,
    params: cleanParams(old.params),
    ladderStep: old.ladderStep,
    source: "restore",
    reason: `Restored playbook #${no}`,
    detail: `Restored playbook #${no} (${old.source}; it finished ${old.wins}W–${old.losses}L${old.pushes ? `–${old.pushes}P` : ""}). Replaced: ${oneLine(row.prompt)}`,
  });
  return ok ? "ok" : "conflict";
}

// ---------------------------------------------------------------------------
// automatic upgrades: slacking agents step up their ladder
// ---------------------------------------------------------------------------

export interface PlaybookChange {
  agent: string;
  codename: string;
  /** playbook numbers */
  from: number;
  to: number;
  step: number;
  steps: number;
  label: string;
  reason: string;
}

const dropStance = (prompt: string): string =>
  prompt.split("\n").filter((l) => !l.startsWith("STANCE — ")).join("\n").trimEnd();

/**
 * Look at every house agent's CURRENT playbook; any that is clearly slacking (enough graded bets, well below
 * what its prices needed, and old enough) steps to the next rung of its ladder. Strictly one rung at a time,
 * strictly stricter, never looser than built-in, and a new playbook means a new record — so the next
 * rung is judged on its own evidence, not the last one's. Called after grading, best-effort.
 */
export async function reviewPlaybooks(now: Date = new Date()): Promise<PlaybookChange[]> {
  await ensureSchema();
  const enabled = autoUpgradesEnabled();
  const rows = await db.select().from(agents).where(eq(agents.ownerId, HOUSE)).orderBy(asc(agents.sortOrder));
  const out: PlaybookChange[] = [];
  for (const row of rows) {
    const def = DEF_BY_ID.get(row.agentKey);
    if (!def) continue;
    const d = decideUpgrade({
      record: row,
      startedAt: row.playbookStartedAt,
      now,
      step: row.ladderStep,
      steps: def.ladder.length,
      enabled,
    });
    if (d.action !== "upgrade") continue;
    const step = row.ladderStep + 1;
    const rung = def.ladder[step - 1];
    const params = cleanParams(rung.params);
    // The built-in text for that rung — unless the owner hand-tuned this reviewer, whose words we keep
    // (only the stance line is swapped).
    const untouched = row.prompt === def.render(row.ladderStep, cleanParams(row.params));
    const prompt = def.kind === "reviewer" && !untouched
      ? [dropStance(row.prompt), rung.stance].filter(Boolean).join("\n")
      : def.render(step, params);
    const ok = await startPlaybook(
      row,
      {
        prompt,
        params,
        ladderStep: step,
        source: "auto",
        reason: `Automatic upgrade — step ${step} of ${def.ladder.length}: ${rung.label}`,
        detail: `${d.reason}. ${rung.why} Record restarts at 0-0. Replaced: ${oneLine(row.prompt)}`,
      },
      now,
    );
    if (ok) {
      out.push({
        agent: row.agentKey,
        codename: row.codename,
        from: row.playbookNo,
        to: row.playbookNo + 1,
        step,
        steps: def.ladder.length,
        label: rung.label,
        reason: d.reason,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// what the Roster screen shows
// ---------------------------------------------------------------------------

export interface PlaybookRecordView {
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  /** wins ÷ (wins + losses), 0–100 */
  winPct: number | null;
}

export interface PlaybookHistoryItem extends PlaybookRecordView {
  no: number;
  source: string;
  note: string;
  step: number;
  startedAt: string;
  endedAt: string | null;
  params: PlaybookParams;
  prompt: string;
  /** how that playbook was judged when it ended */
  standing: StandingInfo;
}

export interface PlaybookView {
  no: number;
  kind: AgentKind;
  source: string;
  note: string;
  startedAt: string;
  step: number;
  steps: number;
  /** the rung's name, or "Built-in settings" */
  rungLabel: string;
  params: PlaybookParams;
  record: PlaybookRecordView;
  standing: StandingInfo;
  /** what the next automatic step would be, if there is one */
  next: { label: string; why: string } | null;
  autoUpgrades: boolean;
  /** finished playbooks, newest first */
  history: PlaybookHistoryItem[];
}

const recordView = (r: { wins: number; losses: number; pushes: number; voids: number }): PlaybookRecordView => ({
  wins: r.wins,
  losses: r.losses,
  pushes: r.pushes,
  voids: r.voids,
  winPct: winPctOf(r),
});

/** The playbook panel for each agent, keyed by the agent row's id. */
export async function playbookReport(rows: AgentRow[]): Promise<Record<string, PlaybookView>> {
  const owners = [...new Set(rows.map((r) => r.ownerId))];
  const hist: AgentPlaybookRow[] = owners.length
    ? await db.select().from(agentPlaybooks).where(inArray(agentPlaybooks.ownerId, owners)).orderBy(asc(agentPlaybooks.no))
    : [];
  const auto = autoUpgradesEnabled();
  const out: Record<string, PlaybookView> = {};
  for (const row of rows) {
    const def = DEF_BY_ID.get(row.agentKey);
    const steps = def?.ladder.length ?? 0;
    const mine = hist
      .filter((h) => h.ownerId === row.ownerId && h.agentKey === row.agentKey && h.no < row.playbookNo)
      .sort((a, b) => b.no - a.no);
    out[row.id] = {
      no: row.playbookNo,
      kind: def?.kind ?? "deterministic",
      source: row.playbookSource,
      note: row.playbookNote,
      startedAt: row.playbookStartedAt.toISOString(),
      step: row.ladderStep,
      steps,
      rungLabel: row.ladderStep > 0 && def ? def.ladder[row.ladderStep - 1]?.label ?? "Custom" : "Built-in settings",
      params: cleanParams(row.params),
      record: recordView(row),
      standing: standingOf(row),
      next: def && row.ladderStep < steps ? { label: def.ladder[row.ladderStep].label, why: def.ladder[row.ladderStep].why } : null,
      autoUpgrades: auto,
      history: mine.map((h) => ({
        ...recordView(h),
        no: h.no,
        source: h.source,
        note: h.note,
        step: h.ladderStep,
        startedAt: h.startedAt.toISOString(),
        endedAt: h.endedAt ? h.endedAt.toISOString() : null,
        params: cleanParams(h.params),
        prompt: h.prompt,
        standing: standingOf(h),
      })),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// rating + record settlement
// ---------------------------------------------------------------------------

const K = 28;

export interface GradedForRating {
  agents: string[];
  /** win | loss | push | void (anything else is ignored) */
  outcome: string;
  /** estimated win probability 0..1 when known (v5+) */
  modelProb: number | null;
  /** legacy score, used only when modelProb is missing */
  confidence: number;
  /** the price taken — the break-even benchmark of the record (falls back to the pick's own probability) */
  odds?: number | null;
  /**
   * The playbook number each backing agent was running when the pick was released. A pick from before 5.5.0
   * has none, and every agent was on its first playbook then, so a missing entry means playbook 1.
   */
  playbooks?: Record<string, number> | null;
}

type Counters = { wins: number; losses: number; pushes: number; voids: number; expWins: number; expVar: number };

function credit(c: Counters, outcome: string, p: number): void {
  if (outcome === "void") {
    c.voids += 1;
    return;
  }
  if (outcome === "win") c.wins += 1;
  else if (outcome === "push") c.pushes += 1;
  else c.losses += 1;
  if (outcome === "win" || outcome === "loss") {
    c.expWins += p;
    c.expVar += p * (1 - p);
  }
}

/**
 * Credit graded picks to the agents that backed them, on the playbook each was running when the pick was
 * released: the live record and Elo-style rating if that playbook is still current, the archive if a newer one
 * has begun since. The rating's expectation is the pick's own estimated win probability, so an agent that wins
 * exactly as often as it claims stays flat. The record's benchmark is the break-even probability of the price
 * taken (the same test the bucket gate uses). Voids are counted on the record, never in the rating.
 * (The old "self-improvement" rewrite is gone — see health.ts and playbook.ts.)
 */
export async function settleAgentRatings(graded: GradedForRating[]): Promise<void> {
  const usable = graded.filter((g) => ["win", "loss", "push", "void"].includes(g.outcome));
  if (!usable.length) return;

  // Always settle against the HOUSE roster for global reputation
  const rows = await db.select().from(agents).where(eq(agents.ownerId, HOUSE));
  const hist = await db.select().from(agentPlaybooks).where(eq(agentPlaybooks.ownerId, HOUSE));
  const histByKey = new Map(hist.map((h) => [`${h.agentKey}#${h.no}`, h]));
  const byCode = new Map(rows.map((r) => [r.codename, r]));
  for (const r of rows) {
    if (r.codename.endsWith("_EXPERT")) {
      const sport = r.codename.replace("_EXPERT", "");
      byCode.set(`EXPERT_${sport}`, r); // old signal format
    }
  }
  const byId = new Map(rows.map((r) => [r.agentKey || r.id, r]));
  const touched = new Map<string, (typeof rows)[number]>();
  const touchedHist = new Map<string, AgentPlaybookRow>();

  for (const g of usable) {
    const result = g.outcome === "win" ? 1 : g.outcome === "push" ? 0.5 : 0;
    const claimed = g.modelProb ?? g.confidence / 100;
    const expected = clamp(claimed, 0.3, 0.85);
    const p = g.odds != null ? breakEven(g.odds) : clamp(claimed, 0.02, 0.98);
    for (const who of new Set(g.agents)) {
      const row = byCode.get(who) ?? byId.get(who);
      if (!row) continue;
      const pn = g.playbooks?.[who] ?? 1;
      if (pn >= row.playbookNo) {
        const cur = touched.get(row.id) ?? { ...row };
        if (g.outcome !== "void") cur.rating = cur.rating + K * (result - expected) * 0.28;
        credit(cur, g.outcome, p);
        touched.set(row.id, cur);
      } else {
        const key = `${row.agentKey}#${pn}`;
        const base = touchedHist.get(key) ?? histByKey.get(key);
        if (!base) continue; // that playbook's archive is gone: there is nothing to credit
        const h = touchedHist.get(key) ?? { ...base };
        credit(h, g.outcome, p);
        touchedHist.set(key, h);
      }
    }
  }

  for (const row of touched.values()) {
    row.rating = Math.round(Math.min(1780, Math.max(1290, row.rating)) * 10) / 10;
    await db
      .update(agents)
      .set({
        rating: row.rating,
        wins: row.wins,
        losses: row.losses,
        pushes: row.pushes,
        voids: row.voids,
        expWins: row.expWins,
        expVar: row.expVar,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, row.id));
  }
  for (const h of touchedHist.values()) {
    await db
      .update(agentPlaybooks)
      .set({ wins: h.wins, losses: h.losses, pushes: h.pushes, voids: h.voids, expWins: h.expWins, expVar: h.expVar })
      .where(eq(agentPlaybooks.id, h.id));
  }
}
