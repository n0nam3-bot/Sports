/**
 * Prospective, no-stake counterfactual evaluation. These rows are deliberately
 * separate from predictions: they never affect the public Ledger, agent Elo,
 * P/L, or automatic playbook decisions.
 */
export type ShadowExperiment = "discipline" | "reviewer";
export type ShadowVariant = "strict" | "standard" | "loose" | "trim" | "veto";
export type ShadowOutcome = "pending" | "win" | "loss" | "push" | "void";
export type ShadowPriceSource = "book" | "model";

export interface ShadowEvaluationRecord {
  id?: number;
  runId: number;
  slateDate: string;
  sport: string;
  eventId: string;
  matchup: string;
  startTime: Date | string;
  experiment: ShadowExperiment;
  variant: ShadowVariant;
  agent: string;
  candidateKey: string;
  category: string;
  pick: string;
  lineLabel: string;
  odds: number;
  priceSource: ShadowPriceSource;
  modelProb: number;
  modelProbBefore: number | null;
  modelProbAfter: number | null;
  marketProb: number | null;
  pPush: number;
  shadowUnits: number;
  grade: import("../db/schema").GradeSpec;
  applied: number;
  actualReleased: number;
  /** Whether this candidate was in the first card before reviewer trims / vetoes. */
  preReviewSelected: number;
  outcome: ShadowOutcome;
  finalScore?: string | null;
  gradedAt?: Date | string | null;
  createdAt: Date | string;
}

/**
 * Drizzle timestamp columns accept Date values on insert. Keep the persisted /
 * serialized record flexible (Date | string), but never pass that wider shape
 * directly to `insert(shadowEvaluations).values(...)`.
 */
export type NewShadowEvaluation = Omit<ShadowEvaluationRecord,
  "id" | "outcome" | "finalScore" | "gradedAt" | "createdAt" | "startTime"
> & { startTime: Date; createdAt?: Date };

/** The aggregate needs no matchup, pick, line, start-time or grading-payload fields. */
export type ShadowAuditRecord = Pick<ShadowEvaluationRecord,
  "id" | "runId" | "slateDate" | "sport" | "eventId" | "experiment" | "variant" |
  "agent" | "candidateKey" | "odds" | "priceSource" | "modelProb" |
  "modelProbBefore" | "modelProbAfter" | "marketProb" | "shadowUnits" |
  "applied" | "actualReleased" | "preReviewSelected" | "outcome" | "createdAt"
>;

export interface ShadowBucketSummary {
  candidates: number;
  graded: number;
  wins: number;
  losses: number;
  pushes: number;
  voids: number;
  pending: number;
  actualOverlap: number;
  additional: number;
  bookPriced: number;
  modelPriced: number;
  bookDecided: number;
  bookNetUnits: number;
  bookRiskUnits: number;
  bookYieldPct: number | null;
  modelBrier: number | null;
  marketBrier: number | null;
  brierN: number;
}

export interface ShadowReviewerSummary {
  agent: string;
  trims: number;
  vetoes: number;
  appliedTrims: number;
  appliedVetoes: number;
  vetoInitiallySelected: number;
  trimPending: number;
  trimGraded: number;
  trimBrierBefore: number | null;
  trimBrierAfter: number | null;
  trimBrierN: number;
  vetoPending: number;
  vetoWouldWin: number;
  vetoWouldLose: number;
  vetoPushes: number;
  vetoVoids: number;
}

export interface ShadowAuditSummary {
  generatedAt: string | null;
  strict: ShadowBucketSummary;
  standard: ShadowBucketSummary;
  loose: ShadowBucketSummary;
  reviewers: ShadowReviewerSummary[];
  note: string;
}

const emptyBucket = (): ShadowBucketSummary => ({
  candidates: 0, graded: 0, wins: 0, losses: 0, pushes: 0, voids: 0, pending: 0,
  actualOverlap: 0, additional: 0, bookPriced: 0, modelPriced: 0, bookDecided: 0,
  bookNetUnits: 0, bookRiskUnits: 0, bookYieldPct: null,
  modelBrier: null, marketBrier: null, brierN: 0,
});

const americanWinProfit = (odds: number, units: number): number =>
  odds > 0 ? units * odds / 100 : units * 100 / Math.abs(odds);

const decisive = (outcome: ShadowOutcome): boolean => outcome === "win" || outcome === "loss";
const validProb = (p: number | null): p is number => p != null && Number.isFinite(p) && p >= 0 && p <= 1;
const iso = (v: Date | string): string => v instanceof Date ? v.toISOString() : new Date(v).toISOString();

function latestUnique(rows: ShadowAuditRecord[]): ShadowAuditRecord[] {
  const newest = new Map<string, ShadowAuditRecord>();
  for (const row of [...rows].sort((a, b) =>
    iso(a.createdAt).localeCompare(iso(b.createdAt)) || a.runId - b.runId || (a.id ?? 0) - (b.id ?? 0),
  )) {
    const key = [row.slateDate, row.sport, row.eventId, row.experiment, row.variant, row.agent, row.candidateKey].join("|");
    newest.set(key, row);
  }
  return [...newest.values()];
}

function summarizeDiscipline(rows: ShadowAuditRecord[]): ShadowBucketSummary {
  const out = emptyBucket();
  out.candidates = rows.length;
  let modelSquared = 0;
  let modelN = 0;
  let marketSquared = 0;
  let marketN = 0;
  for (const row of rows) {
    if (row.actualReleased) out.actualOverlap++;
    else out.additional++;
    if (row.priceSource === "book") out.bookPriced++;
    else out.modelPriced++;
    if (row.outcome === "pending") { out.pending++; continue; }
    if (row.outcome === "void") { out.voids++; continue; }
    if (row.outcome === "push") { out.pushes++; continue; }
    out.graded++;
    if (row.outcome === "win") out.wins++;
    else out.losses++;
    const y = row.outcome === "win" ? 1 : 0;
    if (validProb(row.modelProb)) { modelSquared += (row.modelProb - y) ** 2; modelN++; }
    if (validProb(row.marketProb)) { marketSquared += (row.marketProb - y) ** 2; marketN++; }
    if (row.priceSource === "book" && row.shadowUnits > 0) {
      out.bookDecided++;
      out.bookRiskUnits += row.shadowUnits;
      out.bookNetUnits += row.outcome === "win" ? americanWinProfit(row.odds, row.shadowUnits) : -row.shadowUnits;
    }
  }
  if (modelN) out.modelBrier = modelSquared / modelN;
  if (marketN) out.marketBrier = marketSquared / marketN;
  out.brierN = modelN;
  out.bookYieldPct = out.bookRiskUnits > 0 ? (out.bookNetUnits / out.bookRiskUnits) * 100 : null;
  return out;
}

function summarizeReviewers(rows: ShadowAuditRecord[]): ShadowReviewerSummary[] {
  const byAgent = new Map<string, ShadowAuditRecord[]>();
  for (const row of rows) byAgent.set(row.agent, [...(byAgent.get(row.agent) ?? []), row]);
  return [...byAgent.entries()].map(([agent, records]) => {
    const trims = records.filter((r) => r.variant === "trim");
    const vetoes = records.filter((r) => r.variant === "veto");
    let before = 0;
    let after = 0;
    let brierN = 0;
    let trimPending = 0;
    let trimGraded = 0;
    for (const row of trims) {
      // An attempted trim that was not applied is activity only. Do not let its
      // hypothetical delta enter the applied-trim calibration comparison.
      if (row.applied !== 1) continue;
      if (row.outcome === "pending") { trimPending++; continue; }
      if (!decisive(row.outcome)) continue;
      trimGraded++;
      if (validProb(row.modelProbBefore) && validProb(row.modelProbAfter)) {
        const y = row.outcome === "win" ? 1 : 0;
        before += (row.modelProbBefore - y) ** 2;
        after += (row.modelProbAfter - y) ** 2;
        brierN++;
      }
    }
    const appliedVetoes = vetoes.filter((r) => r.applied === 1);
    const initiallySelectedVetoes = appliedVetoes.filter((r) => r.preReviewSelected === 1);
    return {
      agent,
      trims: trims.length,
      vetoes: vetoes.length,
      appliedTrims: trims.filter((r) => r.applied === 1).length,
      appliedVetoes: appliedVetoes.length,
      vetoInitiallySelected: initiallySelectedVetoes.length,
      trimPending,
      trimGraded,
      trimBrierBefore: brierN ? before / brierN : null,
      trimBrierAfter: brierN ? after / brierN : null,
      trimBrierN: brierN,
      vetoPending: initiallySelectedVetoes.filter((r) => r.outcome === "pending").length,
      vetoWouldWin: initiallySelectedVetoes.filter((r) => r.outcome === "win").length,
      vetoWouldLose: initiallySelectedVetoes.filter((r) => r.outcome === "loss").length,
      vetoPushes: initiallySelectedVetoes.filter((r) => r.outcome === "push").length,
      vetoVoids: initiallySelectedVetoes.filter((r) => r.outcome === "void").length,
    };
  }).sort((a, b) => (b.appliedVetoes + b.appliedTrims) - (a.appliedVetoes + a.appliedTrims) || a.agent.localeCompare(b.agent));
}

/** Aggregates only; candidate-level rows must never be sent to the public roster API. */
export function aggregateShadowAudit(rows: ShadowAuditRecord[]): ShadowAuditSummary {
  const unique = latestUnique(rows);
  const disciplineRows = unique.filter((r) => r.experiment === "discipline");
  const reviewerRows = unique.filter((r) => r.experiment === "reviewer");
  const latest = unique.reduce<string | null>((value, row) => {
    const at = iso(row.createdAt);
    return value == null || at > value ? at : value;
  }, null);
  return {
    generatedAt: latest,
    strict: summarizeDiscipline(disciplineRows.filter((r) => r.variant === "strict")),
    standard: summarizeDiscipline(disciplineRows.filter((r) => r.variant === "standard")),
    loose: summarizeDiscipline(disciplineRows.filter((r) => r.variant === "loose")),
    reviewers: summarizeReviewers(reviewerRows),
    note: "Counterfactual only — no stake was placed. Strict, Standard and Loose use the same pre-review slate. Book-priced rows alone contribute to yield; model-priced rows are excluded from return metrics. Repeated slate candidates are counted once using the newest run. Veto outcomes count only candidates selected before reviewer action.",
  };
}

/** Converts a settled win/loss at American odds to profit per unit risked. */
export function shadowProfitPerUnit(odds: number): number {
  return americanWinProfit(odds, 1);
}
