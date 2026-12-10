/**
 * The built-in roster: what each of the 17 agents is for, how it is measured, and the ladder of
 * stricter playbooks it may step up when it slacks (see playbook.ts). Pure data — no database.
 *
 * Two kinds of agent, and the text says which, because a prompt that no model ever reads is not a prompt:
 *  - DETERMINISTIC (8): QUANT, MEDIC, CHRONO, SHARP, PROPS, HISTORIAN, COMMISSIONER, RISK are plain code.
 *    Their text is a SPECIFICATION generated from the settings actually in force, so it can never claim a
 *    number the engine is not using.
 *  - REVIEWER (9): the seven sport experts, STRATEGA and CONTRARIAN. Their text IS the system prompt sent to a
 *    language model (when LLM review is on). It tells the model exactly what it is shown, what to check, and
 *    when to stay silent; the JSON contract and the hard bounds (REVIEW_RULES in review.ts) are appended by code.
 */

import type { AgentKind, LadderStep, PlaybookParams } from "./playbook";
import { BUILT_IN } from "./playbook";

/**
 * Bump when the built-in playbooks change. Rows seeded from an older version are upgraded automatically:
 * the previous playbook is ARCHIVED with the record it earned (nothing is lost) and a new one starts at 0-0.
 * 6 = Playbook Lab (5.5.0): real prompts, versioned records, ladders.
 */
export const PROMPT_VERSION = 6;

export interface AgentDef {
  id: string;
  codename: string;
  layer: "scout" | "analyst" | "council";
  sortOrder: number;
  title: string;
  job: string;
  kind: AgentKind;
  /** the text for a playbook at ladder rung `step` (0 = built-in) running settings `p` */
  render: (step: number, p: PlaybookParams) => string;
  /** the built-in (rung 0) text */
  prompt: string;
  /** tighter and tighter playbooks the system may move to by itself; never looser than the built-in */
  ladder: LadderStep[];
}

const pc = (x: number): string => `${+(x * 100).toFixed(2)}%`;
const pts = (x: number): string => {
  const v = +(x * 100).toFixed(2);
  return `${v} ${v === 1 ? "pt" : "pts"}`;
};
const zf = (z: number): string => `${+z.toFixed(2)}`.replace("-", "−");

function rung(ladder: LadderStep[], step: number): string {
  if (step <= 0) return "PLAYBOOK: built-in settings — the loosest this agent can ever run at.";
  const s = ladder[step - 1];
  return `PLAYBOOK: step ${step} of ${ladder.length} — ${s ? s.label : "custom"}. (Built-in settings are the loosest this agent can run at; steps only get stricter.)`;
}

const DET_HEAD = (name: string): string =>
  `${name}\nDETERMINISTIC — no language model reads this text. It is the agent's specification, and every number below is the setting actually in force.`;

// ---------------------------------------------------------------------------
// reviewer prompts: what the model is shown, what to check, when to stay silent
// ---------------------------------------------------------------------------

const SEES = [
  "WHAT YOU ARE SHOWN: for each game, the injuries listed (team, player, status) and, where they exist, rest flags (back-to-back, 3-in-4), probable starters, or fight context.",
  "For each numbered candidate: the pick, its price, OUR probability next to the MARKET's, its expected value, and which agents back it.",
].join("\n");

const FRAME = (who: string, scope: string): string =>
  [
    `You are ${who}, ${scope}.`,
    "A deterministic engine has already priced every candidate: it starts from the sportsbook's own probability with the vig removed and nudges it a little for ESPN's projection, injuries and rest. The sportsbook knows more than the engine does, so a large gap between our number and the market's is usually the engine's mistake.",
    "Your only job is to catch a concrete fact in the data shown that the number gets wrong. Most candidates deserve no comment — saying nothing is correct when nothing concrete is wrong.",
  ].join("\n");

const CLOSE =
  "DECIDE: veto only for a concrete conflict you can quote from the data; trim (1–5 points) when the engine's number rests on something the market has already priced or counted twice; otherwise say nothing. Never invent a fact that is not in the data.";

function reviewerText(
  ladder: LadderStep[],
  step: number,
  who: string,
  scope: string,
  checks: string[],
  limits: string,
): string {
  const stance = step > 0 ? ladder[step - 1]?.stance : undefined;
  return [
    FRAME(who, scope),
    SEES,
    "CHECK, in this order:",
    ...checks.map((c, i) => `${i + 1}. ${c}`),
    limits,
    CLOSE,
    stance ?? "",
  ]
    .filter(Boolean)
    .join("\n");
}

const STANCES: string[] = [
  "STANCE — trim earlier: when the engine's edge rests on a single adjustment, trim 1–2 points even without a second concern.",
  "STANCE — assume overstatement: when our probability is more than 4 points above the market's and fewer than two scouts (QUANT, MEDIC, CHRONO) back the pick, trim 2–3 points.",
  "STANCE — default to caution: when our probability is more than 3 points above the market's and fewer than two scouts back the pick, trim 3–5 points. Vetoes still need a concrete conflict.",
];

function reviewerLadder(sur: [number, number, number], what: string): LadderStep[] {
  const label = ["Trim earlier", "Assume overstatement", "Default to caution"];
  return [0, 1, 2].map((i) => ({
    label: `${label[i]} · +${pts(sur[i])} EV`,
    why: `${what} must now clear ${pts(sur[i])} more expected value, and its model prompt gets a stricter stance (${label[i].toLowerCase()}).`,
    params: { evSurcharge: sur[i] },
    stance: STANCES[i],
  }));
}

// ---------------------------------------------------------------------------
// the roster
// ---------------------------------------------------------------------------

type Raw = Omit<AgentDef, "prompt">;
const mk = (d: Raw): AgentDef => ({ ...d, prompt: d.render(0, {}) });

const TILT_STEPS = [0.04, 0.05, 0.06];

function tiltLadder(name: string, thing: string): LadderStep[] {
  return TILT_STEPS.map((t) => ({
    label: `Pickier backing (${pc(t)} of σ)`,
    why: `${name} only counts as backing a pick when ${thing} by ${pc(t)} of σ instead of ${pc(BUILT_IN.tilt)} — fewer, better-confirmed picks carry its name, and fewer pass the confirming-signals gate.`,
    params: { tilt: t },
  }));
}

const quantLadder = tiltLadder("QUANT", "ESPN's projection leans the pick's way");
const medicLadder = tiltLadder("MEDIC", "the injury effect favours the pick");
const chronoLadder = tiltLadder("CHRONO", "the rest edge favours the pick");

const sharpLadder: LadderStep[] = [0.015, 0.01, 0.0075].map((v) => ({
  label: `Cheaper vig only (≤ ${pts(v)})`,
  why: `SHARP only vouches for a side when the book's vig on it is at most ${pts(v)} (built-in ${pts(BUILT_IN.maxVig)}), so it stops lending its name to expensive prices.`,
  params: { maxVig: v },
}));

const propsLadder: LadderStep[] = [0.004, 0.008, 0.012].map((v) => ({
  label: `Higher bar (+${pts(v)} EV)`,
  why: `Any derived-market pick PROPS backs must clear ${pts(v)} more expected value — these markets have no posted line, so they should earn a bigger cushion.`,
  params: { evSurcharge: v },
}));

const historianLadder: LadderStep[] = [
  { label: "Quicker to cool a bucket (z ≤ −1.15)", c: -1.15, f: -1.8 },
  { label: "Quicker still (z ≤ −1.0)", c: -1.0, f: -1.6 },
  { label: "Hair-trigger (z ≤ −0.85)", c: -0.85, f: -1.4 },
].map((s) => ({
  label: s.label,
  why: `A market bucket is treated as cold (half stakes, higher bar) at z ≤ ${zf(s.c)} and paused at z ≤ ${zf(s.f)}, instead of ${zf(BUILT_IN.coldZ)} / ${zf(BUILT_IN.frozenZ)} — HISTORIAN reacts to a losing stretch sooner.`,
  params: { coldZ: s.c, frozenZ: s.f },
}));

const commissionerLadder: LadderStep[] = [0.003, 0.006, 0.01].map((v) => ({
  label: `Higher bar (+${pts(v)} EV on every pick)`,
  why: `Every pick must clear ${pts(v)} more expected value than the discipline's bar — the card gets smaller and pickier.`,
  params: { evSurcharge: v },
}));

const riskLadder: LadderStep[] = [0.875, 0.75, 0.625].map((v) => ({
  label: `Smaller ceilings (×${v})`,
  why: `The per-bet stake ceilings shrink to ${pc(v)} of normal (2u → ${+(2 * v).toFixed(2)}u posted-line, rounded down to quarter units), cutting what the biggest bets can lose.`,
  params: { capScale: v },
}));

const stratLadder = reviewerLadder([0.003, 0.006, 0.01], "Any pick backed by two or more scouts");
const contraLadder = reviewerLadder([0.004, 0.008, 0.012], "Any underdog or plus-money pick");
const teamExpertLadder = (sport: string): LadderStep[] => reviewerLadder([0.003, 0.006, 0.01], `Any ${sport} pick`);
const nflLadder = teamExpertLadder("NFL");
const nbaLadder = teamExpertLadder("NBA");
const mlbLadder = teamExpertLadder("MLB");
const nhlLadder = teamExpertLadder("NHL");
const ncaafLadder = teamExpertLadder("NCAAF");
const ncaabLadder = teamExpertLadder("NCAAB");
const mmaLadder: LadderStep[] = [0.01, 0.02, 0.03].map((v, i) => ({
  label: `Higher probability floors (+${pts(v)})`,
  why: `Every MMA probability floor rises by ${pts(v)}, so a fight pick needs a stronger case before it is released (MMA has no price to test, so the floor is its bar). The model prompt also gets a stricter stance.`,
  params: { probLift: v },
  stance: STANCES[i],
}));

export const AGENT_DEFS: AgentDef[] = [
  // ---------------- SCOUTS: deterministic signal producers ----------------
  mk({
    id: "scout-quant", codename: "QUANT", layer: "scout", sortOrder: 1, kind: "deterministic", ladder: quantLadder,
    title: "Market-Anchored Probability Scout",
    job: "Starts from the sportsbook's probability with the vig removed and nudges it toward ESPN's independent matchup projection. Never rates teams from win-loss records.",
    render: (step, p) =>
      [
        DET_HEAD("QUANT — market-anchored probability."),
        "JOB: take the sportsbook's own probability with the vig removed and nudge it toward ESPN's independent matchup projection (BPI/FPI). The projection is blended in at 20% weight and capped at ±0.15σ, so it can nudge the price but never override it. A win-loss record is a far weaker predictor than the market, so QUANT never rates teams from records.",
        `BACKS A PICK when its nudge points the same way as the pick by at least ${pc(p.tilt ?? BUILT_IN.tilt)} of one standard deviation of the game margin${(p.tilt ?? BUILT_IN.tilt) > BUILT_IN.tilt ? ` (built-in ${pc(BUILT_IN.tilt)})` : ""}. In MMA it is credited when ESPN fighter stats loaded.`,
        "MEASURED BY: only the picks it backed, graded win/loss at the price taken, against the break-even odds of those prices. Its record belongs to this playbook alone.",
        "NOT TUNABLE BY THE LADDER: the 20% weight. Changing it would change every forecast and spoil the Scoreboard's evidence; only the backing threshold moves.",
        rung(quantLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "scout-medic", codename: "MEDIC", layer: "scout", sortOrder: 2, kind: "deterministic", ladder: medicLadder,
    title: "Injury & Availability Scout",
    job: "Prices confirmed absences when a report is available. An unavailable report produces no MEDIC signal; the game can still be analysed with an extra EV hurdle and reduced trust.",
    render: (step, p) =>
      [
        DET_HEAD("MEDIC — availability."),
        "JOB: price the injuries ESPN lists. Out (also inactive or injured reserve) counts 1.0, Doubtful 0.7, Questionable / day-to-day / game-time 0.3; a team leader counts fully, anyone else 0.45; each team's total is capped at the weight of three full outs, then converted to margin with a per-sport value. Only 25% of the effect is kept, because public injuries are already in the line.",
        "HARD RULE: if the report could not be fetched, never infer that the team is healthy. Make no MEDIC adjustment and do not back a candidate. The game may still be analysed from verified market/rest/projection data; selection adds a 1.5 percentage-point EV hurdle and cuts team-candidate trust by 25%. A fetched empty report is distinct from a report that was never obtained.",
        `BACKS A PICK when the net injury effect favours it by at least ${pc(p.tilt ?? BUILT_IN.tilt)} of one standard deviation of the margin (for an under: when absences lower expected scoring by that much of the total's σ)${(p.tilt ?? BUILT_IN.tilt) > BUILT_IN.tilt ? ` (built-in ${pc(BUILT_IN.tilt)})` : ""}.`,
        "MEASURED BY: only the picks it backed, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(medicLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "scout-chrono", codename: "CHRONO", layer: "scout", sortOrder: 3, kind: "deterministic", ladder: chronoLadder,
    title: "Rest & Schedule Scout",
    job: "Quantifies back-to-backs, three-in-four stretches, travel and rest gaps, then keeps only the part the market has not priced.",
    render: (step, p) =>
      [
        DET_HEAD("CHRONO — rest and schedule."),
        "JOB: penalise the tired side of a back-to-back (more with travel), a 3-in-4 stretch, and a big rest gap, using a value per sport. It keeps 35% of the effect because schedules are public and lines already reflect most of it.",
        `BACKS A PICK when the rest edge favours it by at least ${pc(p.tilt ?? BUILT_IN.tilt)} of one standard deviation of the margin${(p.tilt ?? BUILT_IN.tilt) > BUILT_IN.tilt ? ` (built-in ${pc(BUILT_IN.tilt)})` : ""}.`,
        "MEASURED BY: only the picks it backed, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(chronoLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "scout-sharp", codename: "SHARP", layer: "scout", sortOrder: 4, kind: "deterministic", ladder: sharpLadder,
    title: "Market Integrity & Price Scout",
    job: "Validates the board before anything is bet on it, and vouches for a pick only when the book charges little vig on that side.",
    render: (step, p) =>
      [
        DET_HEAD("SHARP — market integrity and price quality."),
        "INTEGRITY CHECKS (a failed check passes on the game): each market's two prices must imply 100–115% together; the spread and the moneyline must agree on the favourite (not tested near a coin flip); in the NHL and MLB the −1.5 price must be longer than that team's moneyline and the +1.5 price shorter, because a swapped price would invent a large fake edge; a spread priced on one side only is skipped, never defaulted to −110. It never lays steeper than −350 on a moneyline.",
        `VOUCHES FOR A PICK when the vig paid on that side is at most ${pts(p.maxVig ?? BUILT_IN.maxVig)}${(p.maxVig ?? BUILT_IN.maxVig) < BUILT_IN.maxVig ? ` (built-in ${pts(BUILT_IN.maxVig)})` : ""}. This credit does not count toward the confirming signals a pick needs.`,
        "MEASURED BY: only the picks it vouched for, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(sharpLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "scout-props", codename: "PROPS", layer: "scout", sortOrder: 5, kind: "deterministic", ladder: propsLadder,
    title: "Derived Markets & Props Scout",
    job: "Handles markets with no posted line in the free feed (team totals, halves, quarters, player props). Every number is a MODEL LINE with a price you must beat.",
    render: (step, p) =>
      [
        DET_HEAD("PROPS — derived markets (opt-in only, via Market focus)."),
        "JOB: the free feed has no posted line for team totals, halves, quarters or player props, so every number here is ours. Player props use the median, not the mean (yardage is right-skewed, so \"over the average\" loses). Each pick says \"over only if your book's number is X or lower; never pay worse than Y\". It never invents a line it cannot derive from the data it was given.",
        `BAR: a probability of at least 57%, +1 pt expected value over the normal bar${(p.evSurcharge ?? 0) > 0 ? `, and +${pts(p.evSurcharge ?? 0)} more from this playbook` : ""}; staked at half trust and at most 1u.`,
        "MEASURED BY: only the derived-market picks it backed, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(propsLadder, step),
      ].join("\n"),
  }),

  // ---------------- SPORT REVIEWERS: language-model prompts ----------------
  mk({
    id: "expert-nfl", codename: "NFL_EXPERT", layer: "scout", sortOrder: 6, kind: "reviewer", ladder: nflLadder,
    title: "NFL Reviewer",
    job: "Reviews NFL candidates against the injuries listed: vetoes a pick that depends on a listed-out starter, trims one that counts an absence the line already holds.",
    render: (step) =>
      reviewerText(nflLadder, step, "NFL_EXPERT", "the NFL reviewer in a sports-betting cluster", [
        "INJURIES — a pick that needs a team at full strength while its starters are listed Out or Doubtful is a concrete conflict: veto. The reverse is a trim: if our probability moved on an absence the market obviously priced (a long-listed star), the engine counted it twice.",
        "KEY NUMBERS — 3 and 7 carry the most weight in NFL margins, so half a point either side matters. If our probability on a spread is more than 4 points away from the market's, the data is more likely wrong than the market: trim.",
        "TOTALS — a total backed only by injuries at non-scoring positions is weak: trim.",
      ], "You cannot see weather, depth charts or who is actually dressed. Do not guess at them. Rest flags are rare in the NFL; ignore them if absent."),
  }),
  mk({
    id: "expert-nba", codename: "NBA_EXPERT", layer: "scout", sortOrder: 7, kind: "reviewer", ladder: nbaLadder,
    title: "NBA Reviewer",
    job: "Reviews NBA candidates: is a star's absence already in the line, and do the rest flags cancel out?",
    render: (step) =>
      reviewerText(nbaLadder, step, "NBA_EXPERT", "the NBA reviewer in a sports-betting cluster", [
        "INJURIES — a star's absence is public and priced within minutes. If our probability moved on one and the market's number already sits on the same side, trim. Veto only when the pick depends on a player the data lists as Out.",
        "REST — back-to-back and 3-in-4 flags are shown. One tired team is worth a point or two; if BOTH teams carry a flag the edge cancels: trim.",
        "STACKING — an NBA edge exists mostly when several independent signals stack. Count the scouts (QUANT, MEDIC, CHRONO) in \"backed by\"; a candidate with only one deserves a trim of 1–2 points.",
      ], "You cannot see lineups, minutes limits or load management beyond the injury list."),
  }),
  mk({
    id: "expert-mlb", codename: "MLB_EXPERT", layer: "scout", sortOrder: 8, kind: "reviewer", ladder: mlbLadder,
    title: "MLB Reviewer",
    job: "Reviews MLB candidates against the probable starters shown; refuses a moneyline when a starter is missing from the data and trims heavy chalk with a thin edge.",
    render: (step) =>
      reviewerText(mlbLadder, step, "MLB_EXPERT", "the MLB reviewer in a sports-betting cluster", [
        "STARTERS — probable starters are listed with their records. The engine only prices a moneyline when both are posted; if a candidate's game shows fewer than two names, veto it as a data error.",
        "CHALK — a moneyline priced worse than -200 needs a real edge. If our probability is less than 3 points above the market's, trim.",
        "INJURIES — position players listed Out matter far less than a starter. Do not trim or veto on bench names.",
      ], "You cannot see bullpens, lineups, ballpark or weather."),
  }),
  mk({
    id: "expert-nhl", codename: "NHL_EXPERT", layer: "scout", sortOrder: 9, kind: "reviewer", ladder: nhlLadder,
    title: "NHL Reviewer",
    job: "Reviews NHL candidates without assuming a goalie (goalie news is not in the feed), trims edges that come only from rest, and checks puck-line prices for sanity.",
    render: (step) =>
      reviewerText(nhlLadder, step, "NHL_EXPERT", "the NHL reviewer in a sports-betting cluster", [
        "GOALIE — the starting goalie matters more than anything else and is NOT in the data. Never assume one. A goalie listed Out is the only goalie fact you have; use it.",
        "RISK — hockey is close to a coin flip, so the engine already demands extra edge. If a candidate's edge comes only from rest, trim 1–2 points.",
        "PUCK LINE — a ±1.5 candidate should be priced coherently with the same team's moneyline. If the numbers shown look inverted, veto it as a data error.",
      ], "You cannot see lines, goalies or special-teams data."),
  }),
  mk({
    id: "expert-mma", codename: "MMA_EXPERT", layer: "scout", sortOrder: 10, kind: "reviewer", ladder: mmaLadder,
    title: "MMA Fight Model & Reviewer",
    job: "Prices every UFC / DWCS / PFL market from one joint model of who wins × how × when, and reviews the resulting picks against the records and model summary.",
    render: (step) =>
      [
        reviewerText(mmaLadder, step, "MMA_EXPERT", "the MMA reviewer in a sports-betting cluster", [
          "BASE RATE — a pick is only released when it differs from the division's base rate by a margin. One that merely restates the base rate (\"goes the distance\" in a division where most fights do) is not a call about THESE fighters: trim.",
          "CONTRADICTIONS — veto a pick whose premise contradicts the records or model summary shown (for example, a finish handicap on a fighter the summary gives no finishing record).",
          "NO PRICE — most MMA picks are model-priced: the number is ours and the pick states the worst price at which it is still a play. Judge the probability, not the price.",
        ], "For MMA you are shown the weight class, scheduled rounds, both records and the model's one-line summary. You cannot see camp news, weight cuts or odds movement."),
        "HOW THE NUMBERS WERE MADE: one joint model — winner × method × round — prices every market, so the markets agree with each other by construction. Do not flag agreement between markets as a problem.",
      ].join("\n"),
  }),
  mk({
    id: "expert-ncaaf", codename: "NCAAF_EXPERT", layer: "scout", sortOrder: 11, kind: "reviewer", ladder: ncaafLadder,
    title: "NCAAF Reviewer",
    job: "Reviews college-football candidates where injury data is thin: never treats an empty injury list as health, trims edges that rest on one adjustment.",
    render: (step) =>
      reviewerText(ncaafLadder, step, "NCAAF_EXPERT", "the college-football reviewer in a sports-betting cluster", [
        "THIN DATA — college injury reports are sparse. An empty injury list is not evidence of health: never raise a probability because nothing is listed.",
        "ONE ADJUSTMENT — variance is high and lines move. If the edge comes from a single adjustment, trim 1–2 points.",
        "VETO — only for a listed absence that contradicts the pick.",
      ], "You cannot see depth charts, weather or transfers."),
  }),
  mk({
    id: "expert-ncaab", codename: "NCAAB_EXPERT", layer: "scout", sortOrder: 12, kind: "reviewer", ladder: ncaabLadder,
    title: "NCAAB Reviewer",
    job: "Reviews college-basketball candidates where there are hundreds of games and thin information: trims edges resting on one adjustment, never reads silence as health.",
    render: (step) =>
      reviewerText(ncaabLadder, step, "NCAAB_EXPERT", "the college-basketball reviewer in a sports-betting cluster", [
        "THIN DATA — most games have little public information. An empty injury list is not evidence of health.",
        "ONE ADJUSTMENT — if the edge comes from a single adjustment (one rest flag, one injury), trim 1–2 points.",
        "BOTH TIRED — if both teams carry a rest flag, the rest edge cancels: trim.",
      ], "You cannot see lineups, conference tournaments' stakes or travel distances."),
  }),

  // ---------------- ANALYSTS: reviewers across the whole shortlist ----------------
  mk({
    id: "analyst-stratega", codename: "STRATEGA", layer: "analyst", sortOrder: 13, kind: "reviewer", ladder: stratLadder,
    title: "Convergence Analyst",
    job: "Reviews the whole shortlist for picks held up by a single scout and for overlapping exposure in one game; credited on picks two or more scouts agree on.",
    render: (step) =>
      reviewerText(stratLadder, step, "STRATEGA", "the convergence analyst: you review the WHOLE shortlist across every sport", [
        "CONVERGENCE — one noisy signal is not an edge; independent signals that agree are. Count the scouts (QUANT, MEDIC, CHRONO) in \"backed by\" for each candidate. If one scout is all that backs it, trim 1–2 points.",
        "OVERLAP — two candidates in the same game that win or lose together are one bet counted twice. Trim the weaker one's probability, never both.",
        "DATA ERRORS — veto only for a mistake you can point to in the numbers shown (a probability that cannot match its own price).",
      ], "You see every candidate on the shortlist but nothing outside it."),
  }),
  mk({
    id: "analyst-contrarian", codename: "CONTRARIAN", layer: "analyst", sortOrder: 14, kind: "reviewer", ladder: contraLadder,
    title: "Devil's Advocate",
    job: "Challenges the price on every candidate: steep favourites with a thin edge, and any case where our number sits far above the market's. Credited on underdog and plus-money picks.",
    render: (step) =>
      reviewerText(contraLadder, step, "CONTRARIAN", "the devil's advocate: you challenge the PRICE of every candidate on the whole shortlist", [
        "STEEP FAVOURITES — at -250 or shorter one loss erases 2.5 wins. If our probability is less than 3 points above the market's, trim.",
        "BIG GAPS — when our probability is more than 6 points above the market's, the model is more likely wrong than the sportsbook. Trim up to 5 points.",
        "UNDERDOGS — a plus-money pick is fine when the data supports it. If our probability is under 45% and only one scout backs it, trim 1–2 points.",
      ], "You judge prices and gaps, not injuries or rest; the sport reviewers cover those."),
  }),

  // ---------------- COUNCIL: deterministic gates ----------------
  mk({
    id: "council-historian", codename: "HISTORIAN", layer: "council", sortOrder: 15, kind: "deterministic", ladder: historianLadder,
    title: "Track-Record Gatekeeper",
    job: "Tests every market bucket against its own last 28 days and throttles or pauses the ones that are clearly cold. Credited on picks from buckets with a measured record.",
    render: (step, p) =>
      [
        DET_HEAD("HISTORIAN — statistical track-record gating."),
        "JOB: for each market bucket (for example nba:spread, mma:fight_rounds) compare the last 28 days of graded, staked, v5-engine picks with what the prices taken would break even at (a z-test of wins against the sum of break-even probabilities). Leans never count.",
        `UNDER 20 GRADED: no judgement. COLD at z ≤ ${zf(p.coldZ ?? BUILT_IN.coldZ)}${(p.coldZ ?? BUILT_IN.coldZ) > BUILT_IN.coldZ ? ` (built-in ${zf(BUILT_IN.coldZ)})` : ""}: half stakes and a +1.5 pt bar. FROZEN at z ≤ ${zf(p.frozenZ ?? BUILT_IN.frozenZ)}${(p.frozenZ ?? BUILT_IN.frozenZ) > BUILT_IN.frozenZ ? ` (built-in ${zf(BUILT_IN.frozenZ)})` : ""} with 30+ bets: paused, +3 pt, until old results age out.`,
        "WHOLE ENGINE: with 40+ graded bets and z ≤ −1.5, every bar rises 1 pt (fixed).",
        "CREDITED on a pick when its bucket has 20+ graded bets. MEASURED BY: those picks, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(historianLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "council-commissioner", codename: "COMMISSIONER", layer: "council", sortOrder: 16, kind: "deterministic", ladder: commissionerLadder,
    title: "Card Authority",
    job: "Releases only candidates that clear the bar — never pads the card. Its record is the card's record.",
    render: (step, p) =>
      [
        DET_HEAD("COMMISSIONER — card assembly."),
        `JOB: release a posted-price candidate only when its expected value after the vig clears the bar AND enough independent signals confirm it. BAR = the discipline's minimum (Strict 3.5%, Standard 2.2%, Loose 1.2%) + the sport's extra (NBA/NFL 0, MLB 0.5 pt, NHL/NCAAB/NCAAF 1 pt) + HISTORIAN's bump for the bucket + the whole-engine bump${(p.evSurcharge ?? 0) > 0 ? ` + ${pts(p.evSurcharge ?? 0)} from this playbook` : ""}. Confirming signals needed: Strict 2, Standard 2, Loose 1.`,
        "MODEL-PRICED picks have no price to test: their probability floors were applied when they were generated.",
        "LIMITS: one bet per angle per game (spread and moneyline on a side are one bet), a per-game pick limit, no contradictory fight picks. An empty card is a valid and often profitable answer — it never pads.",
        "CREDITED on every released pick, so its record is the card's record. MEASURED BY: those picks, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(commissionerLadder, step),
      ].join("\n"),
  }),
  mk({
    id: "council-risk", codename: "RISK", layer: "council", sortOrder: 17, kind: "deterministic", ladder: riskLadder,
    title: "Bankroll & Risk Manager",
    job: "Sizes every bet with quarter-Kelly and enforces per-bet, per-game and daily caps. Credited on bets whose stake it limited.",
    render: (step, p) => {
      const s = p.capScale ?? BUILT_IN.capScale;
      const cap = (base: number): string => `${+(Math.max(0.25, Math.floor((base * s) / 0.25 + 1e-9) * 0.25)).toFixed(2)}u`;
      return [
        DET_HEAD("RISK — unit management."),
        "JOB: stake = quarter-Kelly on our win probability and the real price, haircut by how much the number is trusted (posted price 1.0, derived markets 0.5, model-priced MMA 0.4, MMA with a real ESPN moneyline 0.7) and by HISTORIAN's bucket multiplier, rounded DOWN to quarter units; below 0.25u the bet is not placed. 1 unit = 1% of a 100-unit bankroll.",
        `CAPS: ${cap(2)} per posted-line bet, ${cap(1)} per model-priced bet${s < 1 ? ` (built-in 2u / 1u)` : ""}; 2u on any one game; a daily limit set by the discipline (Strict 5u, Standard 8u, Loose 12u).`,
        "CREDITED on a bet whose stake reached its cap or whose bucket is cold (stake multiplier below 1). MEASURED BY: those bets, graded win/loss at the price taken, against the break-even odds of those prices.",
        rung(riskLadder, step),
      ].join("\n");
    },
  }),
];

export const DEF_BY_ID = new Map(AGENT_DEFS.map((d) => [d.id, d]));
export const DEF_BY_CODENAME = new Map(AGENT_DEFS.map((d) => [d.codename, d]));
