/**
 * Activity telemetry for the shared agent roster. Run entries contain aggregate
 * counts only: no owner ids, matchup names, picks, odds, prompts, or credentials.
 */
export type AgentActivityStatus =
  | "active"
  | "model_only"
  | "no_candidates"
  | "not_called"
  | "not_configured"
  | "budget_skipped"
  | "failed"
  | "data_unavailable"
  | "not_requested"
  | "not_applicable";

export type AgentActivityRole = "deterministic" | "reviewer" | "hybrid";


/** Build public Roster copy from fixed labels and aggregate counts only.
 * Never persist free-form LLM notes or provider exception text in the public
 * activity field, even though those strings may still appear in private run traces.
 */
export function safeReviewerActivityNote(input: {
  status: AgentActivityStatus;
  candidatesReviewed?: number;
  keeps?: number;
  trims?: number;
  vetoes?: number;
}): string {
  const count = (value: number | undefined): number => Math.max(0, Math.floor(Number(value) || 0));
  switch (input.status) {
    case "active":
      return `Reviewed ${count(input.candidatesReviewed)} candidates; ${count(input.keeps)} KEEP, ${count(input.trims)} TRIM, ${count(input.vetoes)} VETO.`;
    case "failed":
      return "Reviewer call failed; no reviewer backing was attributed.";
    case "not_configured":
      return "No reviewer model was configured for this run.";
    case "budget_skipped":
      return "Reviewer was skipped to preserve the execution time budget.";
    case "no_candidates":
      return "No eligible candidate reached this reviewer.";
    case "not_called":
      return "LLM reviewer was not called; the deterministic engine remained in control.";
    case "data_unavailable":
      return "Required upstream data was unavailable for this role.";
    case "not_requested":
      return "This market family was not requested in this run.";
    case "not_applicable":
      return "This role was not applicable to this run.";
    case "model_only":
      return "The deterministic model ran without an LLM review.";
  }
}

export interface AgentRunActivity {
  codename: string;
  role: AgentActivityRole;
  status: AgentActivityStatus;
  gamesReviewed: number;
  candidatesReviewed: number;
  candidatesBacked: number;
  reviewKeeps: number;
  reviewTrims: number;
  reviewVetoes: number;
  releasedPicks: number;
  note: string;
}

export interface AgentActivitySummary {
  windowRuns: number;
  reportedRuns: number;
  activeRuns: number;
  reviewCalls: number;
  gamesReviewed: number;
  candidatesReviewed: number;
  candidatesBacked: number;
  reviewKeeps: number;
  reviewTrims: number;
  reviewVetoes: number;
  releasedPicks: number;
  statusCounts: Partial<Record<AgentActivityStatus, number>>;
  lastStatus: AgentActivityStatus | "not_seen";
  lastNote: string;
  lastAt: string | null;
}

export interface AgentActivityRun {
  createdAt: Date | string;
  activities?: AgentRunActivity[] | null;
}

export function aggregateAgentActivity(
  runs: AgentActivityRun[],
  codename: string,
  windowRuns = 50,
): AgentActivitySummary {
  const entries = runs.slice(0, windowRuns).flatMap((run) => {
    const activity = run.activities?.find((item) => item.codename === codename);
    return activity ? [{ activity, createdAt: run.createdAt }] : [];
  });
  const statusCounts: Partial<Record<AgentActivityStatus, number>> = {};
  for (const { activity } of entries) {
    statusCounts[activity.status] = (statusCounts[activity.status] ?? 0) + 1;
  }
  const sum = (key: keyof Pick<AgentRunActivity,
    "gamesReviewed" | "candidatesReviewed" | "candidatesBacked" |
    "reviewKeeps" | "reviewTrims" | "reviewVetoes" | "releasedPicks">) =>
    entries.reduce((total, entry) => total + Math.max(0, Number(entry.activity[key]) || 0), 0);
  const active = entries.filter(({ activity }) => activity.status === "active" || activity.status === "model_only");
  const reviewCalls = entries.filter(({ activity }) =>
    (activity.role === "reviewer" || activity.role === "hybrid") &&
    (activity.status === "active" || activity.status === "failed"),
  ).length;
  const last = entries[0];
  const asIso = (value: Date | string): string =>
    value instanceof Date ? value.toISOString() : new Date(value).toISOString();
  return {
    windowRuns,
    reportedRuns: entries.length,
    activeRuns: active.length,
    reviewCalls,
    gamesReviewed: sum("gamesReviewed"),
    candidatesReviewed: sum("candidatesReviewed"),
    candidatesBacked: sum("candidatesBacked"),
    reviewKeeps: sum("reviewKeeps"),
    reviewTrims: sum("reviewTrims"),
    reviewVetoes: sum("reviewVetoes"),
    releasedPicks: sum("releasedPicks"),
    statusCounts,
    lastStatus: last?.activity.status ?? "not_seen",
    lastNote: last?.activity.note ?? "No activity telemetry has been recorded yet.",
    lastAt: last ? asIso(last.createdAt) : null,
  };
}
