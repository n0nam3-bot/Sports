import { db } from "@/db";
import { sql } from "drizzle-orm";

// Idempotent bootstrap so the app installs itself against ANY empty Postgres
// (Neon/Supabase/Render...) without `drizzle-kit push` or a laptop terminal.
// Each statement mirrors the drizzle schema exactly and is safe to re-run
// on every cold start.

let bootstrapped: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!bootstrapped) {
    bootstrapped = runBootstrap().catch((err) => {
      // A transient failure (e.g. Neon waking from scale-to-zero) must not be
      // cached: the next request should retry instead of failing until the
      // server instance is recycled.
      bootstrapped = null;
      throw err;
    });
  }
  return bootstrapped;
}

async function runBootstrap(): Promise<void> {
  {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "agents" (
        "id" text PRIMARY KEY NOT NULL,
        "codename" text NOT NULL,
        "layer" text NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "title" text NOT NULL,
        "job" text NOT NULL,
        "prompt" text NOT NULL,
        "model" text DEFAULT 'heuristic-core' NOT NULL,
        "rating" real DEFAULT 1500 NOT NULL,
        "wins" integer DEFAULT 0 NOT NULL,
        "losses" integer DEFAULT 0 NOT NULL,
        "pushes" integer DEFAULT 0 NOT NULL,
        "improvements" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "runs" (
        "id" serial PRIMARY KEY NOT NULL,
        "slate_date" text NOT NULL,
        "sports" jsonb NOT NULL,
        "status" text DEFAULT 'running' NOT NULL,
        "mode" text DEFAULT 'heuristic' NOT NULL,
        "games_found" integer DEFAULT 0 NOT NULL,
        "games_analyzed" integer DEFAULT 0 NOT NULL,
        "games_skipped" integer DEFAULT 0 NOT NULL,
        "trace" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "council" jsonb DEFAULT '{}'::jsonb NOT NULL,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "completed_at" timestamp with time zone
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "predictions" (
        "id" serial PRIMARY KEY NOT NULL,
        "run_id" integer NOT NULL,
        "sort_order" integer DEFAULT 0 NOT NULL,
        "slate_date" text NOT NULL,
        "sport" text NOT NULL,
        "event_id" text NOT NULL,
        "matchup" text NOT NULL,
        "start_time" timestamp with time zone,
        "category" text NOT NULL,
        "pick" text NOT NULL,
        "line_label" text DEFAULT '' NOT NULL,
        "odds" integer DEFAULT -110 NOT NULL,
        "units" real DEFAULT 1 NOT NULL,
        "confidence" real DEFAULT 56 NOT NULL,
        "edge" real DEFAULT 0 NOT NULL,
        "agents" jsonb DEFAULT '[]'::jsonb NOT NULL,
        "reasoning" text DEFAULT '' NOT NULL,
        "grade" jsonb DEFAULT '{}'::jsonb NOT NULL,
        "outcome" text DEFAULT 'pending' NOT NULL,
        "final_score" text,
        "graded_at" timestamp with time zone,
        CONSTRAINT "predictions_run_id_runs_id_fk"
          FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id")
          ON DELETE cascade ON UPDATE no action
      )
    `);

    // ---- in-place upgrades for databases created by earlier versions ----
    await db.execute(sql`
      ALTER TABLE "agents"      ADD COLUMN IF NOT EXISTS "owner_id"   text NOT NULL DEFAULT 'house';
    `);
    await db.execute(sql`
      ALTER TABLE "agents"      ADD COLUMN IF NOT EXISTS "agent_key"  text NOT NULL DEFAULT '';
    `);
    await db.execute(sql`
      ALTER TABLE "runs"        ADD COLUMN IF NOT EXISTS "owner_id"   text NOT NULL DEFAULT 'house';
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "owner_id"   text NOT NULL DEFAULT 'house';
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "dedupe_key" text NOT NULL DEFAULT '';
    `);
    // legacy agent rows used the bare key as primary key
    await db.execute(sql`
      UPDATE "agents" SET "agent_key" = "id" WHERE "agent_key" = '';
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "agents_owner_key_idx"
        ON "agents" ("owner_id", "agent_key");
    `);
    // Hard guarantee: one wager identity per owner can exist only once.
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "predictions_owner_dedupe_idx"
        ON "predictions" ("owner_id", "dedupe_key")
        WHERE "dedupe_key" <> '';
    `);
    await db.execute(sql`
      ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "markets" jsonb NOT NULL DEFAULT '[]'::jsonb;
    `);
    await db.execute(sql`
      ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "include_events" jsonb NOT NULL DEFAULT '[]'::jsonb;
    `);
    await db.execute(sql`
      ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "is_public" integer NOT NULL DEFAULT 0;
    `);
    await db.execute(sql`
      ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "carried" jsonb NOT NULL DEFAULT '[]'::jsonb;
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "runs_owner_idx" ON "runs" ("owner_id", "id" DESC);
    `);

    // ---- v5: market-anchored engine, price provenance, personal tracker ----
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "model_prob" real;
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "market_prob" real;
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "price_source" text NOT NULL DEFAULT 'book';
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "min_price" integer;
    `);
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "engine_version" integer NOT NULL DEFAULT 4;
    `);
    await db.execute(sql`
      ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "discipline" text NOT NULL DEFAULT 'standard';
    `);
    await db.execute(sql`
      ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "prompt_version" integer NOT NULL DEFAULT 0;
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "predictions_pending_idx" ON "predictions" ("outcome", "start_time");
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "user_bets" (
        "id" serial PRIMARY KEY NOT NULL,
        "owner_id" text NOT NULL,
        "prediction_id" integer NOT NULL,
        "stake" real NOT NULL,
        "odds" integer NOT NULL,
        "note" text DEFAULT '' NOT NULL,
        "result_override" text,
        "placed_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "user_bets_prediction_id_predictions_id_fk"
          FOREIGN KEY ("prediction_id") REFERENCES "public"."predictions"("id")
          ON DELETE cascade ON UPDATE no action
      )
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "user_bets_owner_prediction_idx"
        ON "user_bets" ("owner_id", "prediction_id");
    `);
    // ---- v5.3: a forecast for every game, graded into the Scoreboard ----
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "forecasts" (
        "id" serial PRIMARY KEY NOT NULL,
        "slate_date" text NOT NULL,
        "sport" text NOT NULL,
        "event_id" text NOT NULL,
        "matchup" text NOT NULL,
        "start_time" timestamp with time zone NOT NULL,
        "pick" text NOT NULL,
        "side" text NOT NULL,
        "p_model" real NOT NULL,
        "p_market" real,
        "home_ml" integer,
        "away_ml" integer,
        "odds_provider" text,
        "note" text DEFAULT '' NOT NULL,
        "run_id" integer,
        "engine_version" integer DEFAULT 5 NOT NULL,
        "outcome" text DEFAULT 'pending' NOT NULL,
        "final_score" text,
        "graded_at" timestamp with time zone,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        "updated_at" timestamp with time zone DEFAULT now() NOT NULL
      )
    `);
    await db.execute(sql`
      ALTER TABLE "forecasts" ADD COLUMN IF NOT EXISTS "home_ml" integer;
    `);
    await db.execute(sql`
      ALTER TABLE "forecasts" ADD COLUMN IF NOT EXISTS "away_ml" integer;
    `);
    await db.execute(sql`
      ALTER TABLE "forecasts" ADD COLUMN IF NOT EXISTS "odds_provider" text;
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "forecasts_game_idx"
        ON "forecasts" ("slate_date", "sport", "event_id");
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "forecasts_pending_idx" ON "forecasts" ("outcome", "start_time");
    `);
    // ---- v5.8.0: retain every available pregame sportsbook market for Tonight's Board ----
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "pregame_odds_snapshots" (
        "id" serial PRIMARY KEY NOT NULL,
        "slate_date" text NOT NULL,
        "sport" text NOT NULL,
        "event_id" text NOT NULL,
        "matchup" text NOT NULL,
        "start_time" timestamp with time zone NOT NULL,
        "odds" jsonb NOT NULL,
        "captured_at" timestamp with time zone DEFAULT now() NOT NULL
      )
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "pregame_odds_snapshots_game_idx"
        ON "pregame_odds_snapshots" ("slate_date", "sport", "event_id");
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "shadow_evaluations" (
        "id" serial PRIMARY KEY NOT NULL,
        "run_id" integer NOT NULL,
        "slate_date" text NOT NULL,
        "sport" text NOT NULL,
        "event_id" text NOT NULL,
        "matchup" text NOT NULL,
        "start_time" timestamp with time zone NOT NULL,
        "experiment" text NOT NULL,
        "variant" text NOT NULL,
        "agent" text DEFAULT '' NOT NULL,
        "candidate_key" text NOT NULL,
        "category" text NOT NULL,
        "pick" text NOT NULL,
        "line_label" text DEFAULT '' NOT NULL,
        "odds" integer NOT NULL,
        "price_source" text NOT NULL,
        "model_prob" real NOT NULL,
        "model_prob_before" real,
        "model_prob_after" real,
        "market_prob" real,
        "p_push" real DEFAULT 0 NOT NULL,
        "shadow_units" real DEFAULT 0 NOT NULL,
        "grade" jsonb DEFAULT '{}'::jsonb NOT NULL,
        "applied" integer DEFAULT 1 NOT NULL,
        "actual_released" integer DEFAULT 0 NOT NULL,
        "pre_review_selected" integer DEFAULT 0 NOT NULL,
        "outcome" text DEFAULT 'pending' NOT NULL,
        "final_score" text,
        "graded_at" timestamp with time zone,
        "created_at" timestamp with time zone DEFAULT now() NOT NULL,
        CONSTRAINT "shadow_evaluations_run_id_runs_id_fk"
          FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id")
          ON DELETE cascade ON UPDATE no action
      )
    `);
    await db.execute(sql`
      ALTER TABLE "shadow_evaluations" ADD COLUMN IF NOT EXISTS "pre_review_selected" integer NOT NULL DEFAULT 0;
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "shadow_evaluations_identity_idx"
        ON "shadow_evaluations" ("run_id", "experiment", "variant", "agent", "candidate_key");
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "shadow_evaluations_pending_idx"
        ON "shadow_evaluations" ("outcome", "start_time");
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "shadow_evaluations_run_idx"
        ON "shadow_evaluations" ("run_id");
    `);
    // ---- v5.5.0: playbooks — every agent's record belongs to the playbook it was earned under ----
    for (const col of [
      `"voids" integer NOT NULL DEFAULT 0`,
      `"playbook_no" integer NOT NULL DEFAULT 1`,
      `"playbook_started_at" timestamp with time zone NOT NULL DEFAULT now()`,
      `"playbook_source" text NOT NULL DEFAULT 'builtin'`,
      `"playbook_note" text NOT NULL DEFAULT ''`,
      `"ladder_step" integer NOT NULL DEFAULT 0`,
      `"params" jsonb NOT NULL DEFAULT '{}'::jsonb`,
      `"exp_wins" real NOT NULL DEFAULT 0`,
      `"exp_var" real NOT NULL DEFAULT 0`,
    ]) {
      await db.execute(sql.raw(`ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS ${col}`));
    }
    await db.execute(sql`
      ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "playbooks" jsonb NOT NULL DEFAULT '{}'::jsonb;
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "agent_playbooks" (
        "id" serial PRIMARY KEY NOT NULL,
        "owner_id" text DEFAULT 'house' NOT NULL,
        "agent_key" text NOT NULL,
        "no" integer NOT NULL,
        "source" text DEFAULT 'builtin' NOT NULL,
        "note" text DEFAULT '' NOT NULL,
        "prompt" text DEFAULT '' NOT NULL,
        "params" jsonb DEFAULT '{}'::jsonb NOT NULL,
        "ladder_step" integer DEFAULT 0 NOT NULL,
        "started_at" timestamp with time zone NOT NULL,
        "ended_at" timestamp with time zone,
        "wins" integer DEFAULT 0 NOT NULL,
        "losses" integer DEFAULT 0 NOT NULL,
        "pushes" integer DEFAULT 0 NOT NULL,
        "voids" integer DEFAULT 0 NOT NULL,
        "exp_wins" real DEFAULT 0 NOT NULL,
        "exp_var" real DEFAULT 0 NOT NULL,
        "rating_end" real
      )
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "agent_playbooks_owner_key_no_idx"
        ON "agent_playbooks" ("owner_id", "agent_key", "no");
    `);
  }
}
