import { NextRequest } from "next/server";
import { db } from "@/db";
import { agents, runs, shadowEvaluations } from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  autoUpgradesEnabled,
  handTuneAgent,
  listAgents,
  playbookReport,
  resetAgentPlaybook,
  restorePlaybook,
} from "@/lib/agents";
import { keysFromRequest, llmEnabledFromRequest, targetFor } from "@/lib/llm";
import { HOUSE, isAdminRequest } from "@/lib/owner";
import { aggregateAgentActivity, type AgentActivityRun } from "@/lib/agent-activity";
import { DEF_BY_ID } from "@/lib/roster";
import { cleanParams } from "@/lib/playbook";
import { aggregateShadowAudit, type ShadowAuditRecord } from "@/lib/shadow-evaluation";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function GET(req: NextRequest) {
  const keys = keysFromRequest(req);
  const llmEnabled = llmEnabledFromRequest(req);
  const list = await listAgents();
  const playbooks = await playbookReport(list);
  // Only agent-level aggregate counts leave the server. No run ids, owners,
  // games, picks, prices, reviewer prompts, or visitor credentials are exposed.
  const activityRows = await db
    .select({ id: runs.id, createdAt: runs.createdAt, council: runs.council })
    .from(runs)
    .orderBy(desc(runs.id))
    .limit(50);
  const activityRuns: AgentActivityRun[] = activityRows.map((row) => ({
    createdAt: row.createdAt,
    activities: row.council?.agentActivity ?? [],
  }));
  const recentRunIds = activityRows.map((row) => row.id);
  const shadowRows = recentRunIds.length
    ? await db.select({
        id: shadowEvaluations.id,
        runId: shadowEvaluations.runId,
        slateDate: shadowEvaluations.slateDate,
        sport: shadowEvaluations.sport,
        eventId: shadowEvaluations.eventId,
        experiment: shadowEvaluations.experiment,
        variant: shadowEvaluations.variant,
        agent: shadowEvaluations.agent,
        candidateKey: shadowEvaluations.candidateKey,
        odds: shadowEvaluations.odds,
        priceSource: shadowEvaluations.priceSource,
        modelProb: shadowEvaluations.modelProb,
        modelProbBefore: shadowEvaluations.modelProbBefore,
        modelProbAfter: shadowEvaluations.modelProbAfter,
        marketProb: shadowEvaluations.marketProb,
        shadowUnits: shadowEvaluations.shadowUnits,
        applied: shadowEvaluations.applied,
        actualReleased: shadowEvaluations.actualReleased,
        preReviewSelected: shadowEvaluations.preReviewSelected,
        outcome: shadowEvaluations.outcome,
        createdAt: shadowEvaluations.createdAt,
      })
      .from(shadowEvaluations)
      .where(inArray(shadowEvaluations.runId, recentRunIds))
      .orderBy(desc(shadowEvaluations.createdAt))
      .limit(10000)
    : [];
  // The public route never loads or serializes matchups, picks, lines, grades,
  // run ids, owner ids, prompts, reviewer text or visitor credentials.
  const strategyAudit = aggregateShadowAudit(shadowRows as ShadowAuditRecord[]);
  // Model assignment is computed live so visitor-supplied keys are reflected
  // immediately, without persisting anyone's credentials.
  const withLive = list.map((a) => {
    const definition = DEF_BY_ID.get(a.agentKey);
    return {
      ...a,
      // Deterministic job/spec text is code-owned. Serve the current definition immediately,
      // without resetting playbook W-L history or requiring a PROMPT_VERSION migration.
      ...(definition ? {
        job: definition.job,
        ...(definition.kind === "deterministic"
          ? { prompt: definition.render(a.ladderStep, cleanParams(a.params)) }
          : {}),
      } : {}),
      model: targetFor(a.agentKey, keys, llmEnabled)?.label ?? "heuristic-core",
      // The playbook the agent is running now: its record (W-L-P, voids, win %), how it is judged,
      // its place on the ladder, and every playbook it ran before.
      playbook: playbooks[a.id],
      activity: aggregateAgentActivity(activityRuns, a.codename, 50),
      strategyAudit,
    };
  });
  return Response.json({ agents: withLive, isAdmin: isAdminRequest(req), autoUpgrades: autoUpgradesEnabled() });
}

const houseRow = async (key: string) => {
  const [row] = await db
    .select()
    .from(agents)
    .where(and(eq(agents.ownerId, HOUSE), eq(agents.agentKey, key)));
  return row;
};

// Operator override: hand-tune a REVIEWER's prompt. This starts a new playbook with a clean record.
export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    id?: string;
    prompt?: string;
  } | null;
  if (!body?.id || typeof body.prompt !== "string" || body.prompt.trim().length < 20) {
    return Response.json({ error: "id + prompt (min 20 chars) required" }, { status: 400 });
  }
  // Only the site owner (ADMIN_OWNER_ID in env) may edit agent prompts.
  // This prevents visitors from tampering with the shared agent roster.
  if (!isAdminRequest(req)) {
    return Response.json(
      { error: "prompt editing is restricted to the site owner. set ADMIN_OWNER_ID in your Vercel environment variables to your workspace id to unlock this." },
      { status: 403 },
    );
  }
  await listAgents();
  // The pipeline only ever reads the HOUSE roster, so that is the only copy to
  // edit. (This used to match on agentKey alone and rewrote every workspace's copy.)
  const row = await houseRow(body.id);
  if (!row) return Response.json({ error: "agent not found in the house roster" }, { status: 404 });
  const res = await handTuneAgent(row, body.prompt);
  if (res === "deterministic") {
    return Response.json(
      {
        error: `${row.codename} is a deterministic agent: no model ever reads its text, so editing it would change nothing but the words. Its behaviour is its settings — see its ladder on the card. Only the reviewers (sport experts, STRATEGA, CONTRARIAN) take a prompt.`,
      },
      { status: 400 },
    );
  }
  if (res === "unknown") return Response.json({ error: "agent not found in the built-in roster" }, { status: 404 });
  if (res === "conflict") return Response.json({ error: "the agent changed while you were editing — reload and try again" }, { status: 409 });
  return Response.json({ ok: true });
}

// Operator actions (each starts a NEW playbook with a clean record; the one it replaces is archived):
//   { id }               → restore the agent's built-in playbook
//   { id, restore: n }   → run archived playbook #n again
export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return Response.json({ error: "Unauthorized" }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body?.id) return Response.json({ error: "id required" }, { status: 400 });

  const row = await houseRow(body.id);
  if (!row) return Response.json({ error: "not found" }, { status: 404 });

  if (body.restore !== undefined) {
    const no = Number(body.restore);
    if (!Number.isInteger(no) || no < 1) return Response.json({ error: "restore must be a playbook number" }, { status: 400 });
    const res = await restorePlaybook(row, no);
    if (res === "missing") return Response.json({ error: `no archived playbook #${no} for this agent` }, { status: 404 });
    if (res === "conflict") return Response.json({ error: "the agent changed while you were editing — reload and try again" }, { status: 409 });
    return Response.json({ ok: true });
  }

  const ok = await resetAgentPlaybook(row);
  if (!ok) return Response.json({ error: "no built-in playbook for this agent" }, { status: 404 });
  return Response.json({ ok: true });
}
