import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateAgentActivity, safeReviewerActivityNote, type AgentRunActivity } from "../src/lib/agent-activity";

const row = (status: AgentRunActivity["status"], over: Partial<AgentRunActivity> = {}): AgentRunActivity => ({
  codename: "NBA_EXPERT", role: "reviewer", status, gamesReviewed: 2, candidatesReviewed: 5,
  candidatesBacked: 1, reviewKeeps: 1, reviewTrims: 0, reviewVetoes: 0, releasedPicks: 1, note: "reviewed candidates", ...over,
});

test("agent activity aggregates run participation separately from released-pick credit", () => {
  const summary = aggregateAgentActivity([
    { createdAt: "2026-12-09T22:00:00.000Z", activities: [row("active")] },
    { createdAt: "2026-12-09T21:00:00.000Z", activities: [row("not_called", { gamesReviewed: 0, candidatesReviewed: 0, candidatesBacked: 0, reviewKeeps: 0, releasedPicks: 0, note: "LLM review off" })] },
  ], "NBA_EXPERT", 50);
  assert.equal(summary.reportedRuns, 2);
  assert.equal(summary.activeRuns, 1);
  assert.equal(summary.reviewCalls, 1);
  assert.equal(summary.candidatesReviewed, 5);
  assert.equal(summary.reviewKeeps, 1);
  assert.equal(summary.releasedPicks, 1);
  assert.equal(summary.statusCounts.not_called, 1);
  assert.equal(summary.lastStatus, "active");
});

test("no historical telemetry is reported as not seen, not as an inactive agent", () => {
  const summary = aggregateAgentActivity([{ createdAt: "2026-12-09T22:00:00.000Z", activities: [] }], "NBA_EXPERT");
  assert.equal(summary.reportedRuns, 0);
  assert.equal(summary.lastStatus, "not_seen");
  assert.match(summary.lastNote, /No activity telemetry/);
});


test("failed reviewer calls count as attempts but not successful active runs", () => {
  const summary = aggregateAgentActivity([
    { createdAt: "2026-12-09T22:00:00.000Z", activities: [row("failed", { reviewKeeps: 0, reviewTrims: 0, reviewVetoes: 0, candidatesBacked: 0, releasedPicks: 0, note: "provider timeout" })] },
  ], "NBA_EXPERT", 50);
  assert.equal(summary.reviewCalls, 1, "the request was attempted even though it failed");
  assert.equal(summary.activeRuns, 0, "a failed call is not a successful active run");
  assert.equal(summary.statusCounts.failed, 1);
});


test("public reviewer activity notes use fixed text and aggregate counts, never raw provider content", () => {
  const unsafe = { status: "failed" as const, candidatesReviewed: 4, note: "token=secret matchup=Boston pick=Over 221.5" };
  const note = safeReviewerActivityNote(unsafe);
  assert.equal(note, "Reviewer call failed; no reviewer backing was attributed.");
  assert.doesNotMatch(note, /secret|Boston|Over 221/);
  assert.equal(safeReviewerActivityNote({ status: "active", candidatesReviewed: 7, keeps: 3, trims: 2, vetoes: 1 }), "Reviewed 7 candidates; 3 KEEP, 2 TRIM, 1 VETO.");
});
