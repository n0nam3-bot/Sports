import {
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { PlaybookParams } from "../lib/playbook";
import type { OddsInfo } from "../lib/espn";
import type { AgentRunActivity } from "../lib/agent-activity";

export type AgentLayer = "scout" | "analyst" | "council";

export interface ImprovementEntry {
  at: string;
  reason: string;
  detail: string;
  ratingBefore: number;
  ratingAfter: number;
}

export interface TraceEntry {
  at: string;
  layer: AgentLayer | "system";
  agent: string;
  message: string;
  mood: "info" | "success" | "warn" | "error";
}

export interface CouncilDecision {
  headline: string;
  memo: string;
  avoided: string[];
  /** Picks the council re-selected that were already live on your ledger. */
  repeats?: { pick: string; matchup: string; firstRunId: number; outcome: string }[];
  /** v5: how selective the council was */
  discipline?: string;
  /** v5: total units the card risks */
  exposure?: number;
  /** v5: candidates evaluated / not released */
  considered?: number;
  passed?: number;
  /** v5: true when the council deliberately released nothing */
  noPlay?: boolean;
  /** v5.1: positive-edge candidates below the bar, published with no suggested stake */
  leans?: number;
  /** v5.9: aggregate-only participation telemetry for the shared agent roster. */
  agentActivity?: AgentRunActivity[];
  /** v5.1: where the slate went — makes "why so few picks?" answerable at a glance */
  funnel?: {
    games: number;
    analyzed: number;
    priced: number;
    gaps: { reason: string; n: number }[];
    candidates: number;
    plays: number;
    leans: number;
    /** earlier picks on this slate that the council still endorses (not counted again) */
    repeats?: number;
    /** best expected value among posted-price candidates (a fraction), if any */
    bestEv: number | null;
    /** the EV a posted-price play had to clear */
    bar: number;
  };
}

export type BetCategory =
  | "spread"
  | "total"
  | "moneyline"
  | "team_total"
  | "player_prop"
  | "1h_spread"
  | "1h_total"
  | "1q_total"
  | "p1_total"
  | "f5_total"
  | "nrfi"
  | "fight_ml"
  | "fight_method" // legacy: finish vs decision (kept so old rows still grade)
  | "fight_rounds"
  | "fight_distance"
  | "fight_start_round"
  | "fight_spread"
  | "fight_method_win"
  | "fight_sigstr"
  | "fight_td";

/** Which slice of the game a wager settles against. */
export type Segment = "FULL" | "1H" | "1Q" | "P1" | "F5" | "1I" | "FIGHT";

/**
 * Every MMA market the engine can release, as data. The grader settles a pick
 * purely from this object plus the fight result, so adding a market never
 * requires parsing the human-readable pick text.
 */
export type MmaGrade =
  | { kind: "ml"; fighter: "home" | "away" }
  | { kind: "rounds"; dir: "over" | "under"; line: number }
  | { kind: "distance"; yes: boolean }
  | { kind: "start_round"; round: number; yes: boolean }
  /** finish handicap: -1.5 must win by KO/TKO/sub, +1.5 wins unless finished */
  | { kind: "spread"; fighter: "home" | "away"; line: -1.5 | 1.5 }
  | { kind: "method"; fighter: "home" | "away"; method: "ko" | "sub" | "dec" }
  | { kind: "sigstr"; fighter: "home" | "away"; dir: "over" | "under"; line: number }
  | { kind: "td"; fighter: "home" | "away"; dir: "over" | "under"; line: number };

/** Where to read per-fight statistics from once a bout is final. */
export interface FightRef {
  league: "ufc" | "pfl";
  /** ESPN card (event) id — the prediction's eventId is the bout/competition id */
  cardId: string;
  homeId: string | null;
  awayId: string | null;
}

export interface GradeSpec {
  // resolved against the final score of eventId
  side: "home" | "away" | "over" | "under" | "team_over" | "team_under";
  line: number | null; // spread line for the chosen side / total / team total
  teamAbbr?: string; // for team totals + player props
  player?: string; // player props
  stat?: string; // player prop stat key e.g. PTS, REB, AST, PASS_YDS
  segment?: Segment; // defaults to FULL
  /** combat sports: the market as structured data (see MmaGrade) */
  mma?: MmaGrade;
  fightRef?: FightRef;
}

export const agents = pgTable("agents", {
  // id is `${ownerId}:${agentKey}` for per-visitor rosters
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull().default("house"),
  agentKey: text("agent_key").notNull().default(""),
  codename: text("codename").notNull(),
  layer: text("layer").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  title: text("title").notNull(),
  job: text("job").notNull(),
  prompt: text("prompt").notNull(),
  model: text("model").notNull().default("heuristic-core"),
  rating: real("rating").notNull().default(1500),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  pushes: integer("pushes").notNull().default(0),
  improvements: jsonb("improvements")
    .$type<ImprovementEntry[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /** version of the built-in playbook this row was last seeded from */
  promptVersion: integer("prompt_version").notNull().default(0),
  // ---- playbooks (v5.5.0): wins/losses/pushes/voids above belong to the playbook below ----
  voids: integer("voids").notNull().default(0),
  /** which playbook (1, 2, 3…) this row is running; every change starts the next one with a clean record */
  playbookNo: integer("playbook_no").notNull().default(1),
  playbookStartedAt: timestamp("playbook_started_at", { withTimezone: true }).notNull().defaultNow(),
  /** how it began: builtin | handtune | reset | restore | auto | archived */
  playbookSource: text("playbook_source").notNull().default("builtin"),
  playbookNote: text("playbook_note").notNull().default(""),
  /** the rung of the agent's ladder (0 = built-in settings) */
  ladderStep: integer("ladder_step").notNull().default(0),
  /** the settings in force (see PlaybookParams); never looser than built-in */
  params: jsonb("params").$type<PlaybookParams>().notNull().default(sql`'{}'::jsonb`),
  /** over graded wins + losses on this playbook: the sum of the prices' break-even probabilities, and its variance (the z-test) */
  expWins: real("exp_wins").notNull().default(0),
  expVar: real("exp_var").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Every playbook an agent has finished running, with the record it earned. (The one it is running now
 * lives on its `agents` row.) A late result still lands here: a pick is credited to the playbook it was
 * released under, whenever it is graded.
 */
export const agentPlaybooks = pgTable(
  "agent_playbooks",
  {
    id: serial("id").primaryKey(),
    ownerId: text("owner_id").notNull().default("house"),
    agentKey: text("agent_key").notNull(),
    no: integer("no").notNull(),
    source: text("source").notNull().default("builtin"),
    note: text("note").notNull().default(""),
    prompt: text("prompt").notNull().default(""),
    params: jsonb("params").$type<PlaybookParams>().notNull().default(sql`'{}'::jsonb`),
    ladderStep: integer("ladder_step").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    pushes: integer("pushes").notNull().default(0),
    voids: integer("voids").notNull().default(0),
    expWins: real("exp_wins").notNull().default(0),
    expVar: real("exp_var").notNull().default(0),
    ratingEnd: real("rating_end"),
  },
  (t) => [uniqueIndex("agent_playbooks_owner_key_no_idx").on(t.ownerId, t.agentKey, t.no)],
);

export const runs = pgTable("runs", {
  id: serial("id").primaryKey(),
  ownerId: text("owner_id").notNull().default("house"),
  /** true → this run is part of the shared public prediction feed */
  isPublic: integer("is_public").notNull().default(0),
  slateDate: text("slate_date").notNull(), // YYYY-MM-DD
  sports: jsonb("sports").$type<string[]>().notNull(),
  includeEvents: jsonb("include_events")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  markets: jsonb("markets")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  status: text("status").notNull().default("running"), // running | completed | failed
  mode: text("mode").notNull().default("heuristic"), // heuristic | llm
  /** how selective the council is: strict | standard | loose */
  discipline: text("discipline").notNull().default("standard"),
  gamesFound: integer("games_found").notNull().default(0),
  gamesAnalyzed: integer("games_analyzed").notNull().default(0),
  gamesSkipped: integer("games_skipped").notNull().default(0),
  trace: jsonb("trace")
    .$type<TraceEntry[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /**
   * Prediction ids re-selected by this run that were already staked earlier.
   * They are displayed as part of this run's card but graded only once, on
   * the run that first released them.
   */
  carried: jsonb("carried")
    .$type<number[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  council: jsonb("council")
    .$type<CouncilDecision>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const predictions = pgTable("predictions", {
  id: serial("id").primaryKey(),
  ownerId: text("owner_id").notNull().default("house"),
  // stable identity of a wager: same bet twice must never be counted twice
  dedupeKey: text("dedupe_key").notNull().default(""),
  runId: integer("run_id")
    .notNull()
    .references(() => runs.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
  slateDate: text("slate_date").notNull(),
  sport: text("sport").notNull(),
  eventId: text("event_id").notNull(),
  matchup: text("matchup").notNull(),
  startTime: timestamp("start_time", { withTimezone: true }),
  category: text("category").notNull(),
  pick: text("pick").notNull(),
  lineLabel: text("line_label").notNull().default(""),
  odds: integer("odds").notNull().default(-110),
  units: real("units").notNull().default(1),
  /** v5+: the estimated win probability in percent. Older rows: legacy score. */
  confidence: real("confidence").notNull().default(56),
  /** v5+: expected value per unit, in percent. Older rows: legacy score. */
  edge: real("edge").notNull().default(0),
  /** estimated win probability 0..1 (null on pre-v5 rows) */
  modelProb: real("model_prob"),
  /** de-vigged market probability 0..1 when the price came from a sportsbook */
  marketProb: real("market_prob"),
  /** "book" = a posted sportsbook price; "model" = our own fair price */
  priceSource: text("price_source").notNull().default("book"),
  /** model-priced picks: the worst price at which the pick is still a play */
  minPrice: integer("min_price"),
  /** 4 = legacy engine, 5 = market-anchored engine */
  engineVersion: integer("engine_version").notNull().default(4),
  agents: jsonb("agents")
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'::jsonb`),
  /** v5.5.0: the playbook number each backing agent was running when this pick was released (empty on older picks = playbook 1) */
  playbooks: jsonb("playbooks")
    .$type<Record<string, number>>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  reasoning: text("reasoning").notNull().default(""),
  grade: jsonb("grade")
    .$type<GradeSpec>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  outcome: text("outcome").notNull().default("pending"), // win | loss | push | void | pending
  finalScore: text("final_score"),
  gradedAt: timestamp("graded_at", { withTimezone: true }),
});

/**
 * What a person actually bet. Nobody places every pick, and nobody gets the
 * exact suggested price, so the tracker stores the stake and odds the person
 * really used. Settlement flows from the prediction's graded outcome unless
 * the person overrides it (e.g. the book voided the bet or they took a
 * different line).
 */
export const userBets = pgTable(
  "user_bets",
  {
    id: serial("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    predictionId: integer("prediction_id")
      .notNull()
      .references(() => predictions.id, { onDelete: "cascade" }),
    stake: real("stake").notNull(),
    odds: integer("odds").notNull(),
    note: text("note").notNull().default(""),
    /** win | loss | push | void — null means "follow the graded outcome" */
    resultOverride: text("result_override"),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("user_bets_owner_prediction_idx").on(t.ownerId, t.predictionId)],
);

/**
 * One forecast per game: our win probability for the side we favour, next to the vig-free market's.
 * It is a PREDICTION, not a bet — nothing here carries a stake, and a game with no edge still gets one.
 * The probability is the deterministic scout's (before any LLM review or card selection), so it does not
 * depend on discipline, keys or who ran the slate. The latest pre-game forecast wins; once a game is
 * graded the row is frozen. Graded forecasts feed the Scoreboard (model vs market, calibration).
 */
export const forecasts = pgTable(
  "forecasts",
  {
    id: serial("id").primaryKey(),
    slateDate: text("slate_date").notNull(),
    sport: text("sport").notNull(),
    eventId: text("event_id").notNull(),
    matchup: text("matchup").notNull(),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    /** the side we favour: team or fighter name */
    pick: text("pick").notNull(),
    /** home | away */
    side: text("side").notNull(),
    /** our P(pick wins); always >= 0.5 because the pick is the side we favour */
    pModel: real("p_model").notNull(),
    /** the vig-free market's P(pick wins) — below 0.5 when the market favours the other side; null with no posted moneyline */
    pMarket: real("p_market"),
    /** Original pregame sportsbook moneyline snapshot and provider; null when unavailable. */
    homeMl: integer("home_ml"),
    awayMl: integer("away_ml"),
    oddsProvider: text("odds_provider"),
    /** one line of why: rest / injuries / ESPN projection, or fighter stats */
    note: text("note").notNull().default(""),
    /** the run that wrote it (informational; no foreign key) */
    runId: integer("run_id"),
    engineVersion: integer("engine_version").notNull().default(5),
    /** pending | win | loss | void — "win" means the PICK won */
    outcome: text("outcome").notNull().default("pending"),
    finalScore: text("final_score"),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("forecasts_game_idx").on(t.slateDate, t.sport, t.eventId)],
);

export type AgentRow = typeof agents.$inferSelect;
export type AgentPlaybookRow = typeof agentPlaybooks.$inferSelect;
export type RunRow = typeof runs.$inferSelect;
export type PredictionRow = typeof predictions.$inferSelect;
export type UserBetRow = typeof userBets.$inferSelect;
/** First useful sportsbook quote observed before kickoff, retained for all markets after the feed turns live. */
export const pregameOddsSnapshots = pgTable(
  "pregame_odds_snapshots",
  {
    id: serial("id").primaryKey(),
    slateDate: text("slate_date").notNull(),
    sport: text("sport").notNull(),
    eventId: text("event_id").notNull(),
    matchup: text("matchup").notNull(),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    odds: jsonb("odds").$type<OddsInfo>().notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("pregame_odds_snapshots_game_idx").on(t.slateDate, t.sport, t.eventId)],
);

export type ForecastRow = typeof forecasts.$inferSelect;
export type PregameOddsSnapshotRow = typeof pregameOddsSnapshots.$inferSelect;


/**
 * No-stake counterfactuals for the Roster Shadow Lab. These rows are never
 * inserted into predictions and never affect Ledger, P/L, agent ratings or
 * playbook upgrades. Public endpoints expose aggregates only.
 */
export const shadowEvaluations = pgTable(
  "shadow_evaluations",
  {
    id: serial("id").primaryKey(),
    runId: integer("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
    slateDate: text("slate_date").notNull(),
    sport: text("sport").notNull(),
    eventId: text("event_id").notNull(),
    matchup: text("matchup").notNull(),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    experiment: text("experiment").notNull(), // discipline | reviewer
    variant: text("variant").notNull(), // strict | standard | loose | trim | veto
    agent: text("agent").notNull().default(""),
    candidateKey: text("candidate_key").notNull(),
    category: text("category").notNull(),
    pick: text("pick").notNull(),
    lineLabel: text("line_label").notNull().default(""),
    odds: integer("odds").notNull(),
    priceSource: text("price_source").notNull(), // book | model
    modelProb: real("model_prob").notNull(),
    modelProbBefore: real("model_prob_before"),
    modelProbAfter: real("model_prob_after"),
    marketProb: real("market_prob"),
    pPush: real("p_push").notNull().default(0),
    shadowUnits: real("shadow_units").notNull().default(0),
    grade: jsonb("grade").$type<GradeSpec>().notNull().default(sql`'{}'::jsonb`),
    applied: integer("applied").notNull().default(1),
    actualReleased: integer("actual_released").notNull().default(0),
    preReviewSelected: integer("pre_review_selected").notNull().default(0),
    outcome: text("outcome").notNull().default("pending"),
    finalScore: text("final_score"),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("shadow_evaluations_identity_idx").on(t.runId, t.experiment, t.variant, t.agent, t.candidateKey),
    index("shadow_evaluations_pending_idx").on(t.outcome, t.startTime),
    index("shadow_evaluations_run_idx").on(t.runId),
  ],
);

export type ShadowEvaluationRow = typeof shadowEvaluations.$inferSelect;
