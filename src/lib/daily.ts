/**
 * The daily job: forecast every upcoming game, then grade everything that has finished.
 *
 * Why it exists: the Scoreboard (forecast.ts) can only say something once it has 30+ graded games with a
 * market price per sport, and a forecast only exists for a slate someone has run. This job runs the slate
 * by itself, once a day, so the sample grows whether or not anyone opens the app.
 *
 * What it deliberately does NOT do: it never creates a run, never releases a pick, never touches the ledger.
 * It only records forecasts (predictions with no stake) and grades results. A scheduled job that quietly
 * released bets would change the track record behind the owner's back; this one cannot.
 *
 * It needs no AI keys — forecasts are the deterministic scout's number. Triggered by a scheduler through
 * /api/cron/daily, which is protected by CRON_SECRET and refuses everything if that is not set.
 */
import { SPORT_PATHS, mapLimit } from "./espn";
import { cachedSlate, gradeForecasts, gradePending, storeForecasts } from "./engine";
import { readGame } from "./team-model";
import { storePregameSnapshots } from "./pregame-snapshot-store";
export interface DailyJobOptions {
  /** slate dates (YYYY-MM-DD, Eastern); default today and tomorrow */
  dates?: string[];
  /** sports to cover; default every sport the app supports (unknown ids are ignored) */
  sports?: string[];
  /** total wall-clock budget in ms; the job stops starting new work when it runs low */
  budgetMs?: number;
  /** grade finished games afterwards (default true) */
  grade?: boolean;
  /** for tests */
  now?: Date;
}
export interface DailyJobResult {
  ok: true;
  startedAt: string;
  elapsedMs: number;
  dates: string[];
  /** one entry per date × sport group that was loaded */
  slates: { date: string; sports: string[]; games: number; forecasts: number; note?: string }[];
  /** work that was not done, and why (out of time, ESPN down, …) */
  skipped: { date: string; sports: string[]; reason: string }[];
  /** things worth a look — e.g. every sport found zero games today, which is what an ESPN outage looks like */
  warnings: string[];
  forecastsStored: number;
  graded:
    | null
    | {
        bets: { graded: number; wins: number; losses: number; pushes: number; voided: number } | null;
        forecasts: { graded: number; wins: number; losses: number; voided: number } | null;
      };
}
/** The Eastern-time calendar date (YYYY-MM-DD) of an instant — the slate's own convention. */
export function etDate(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}
/**
 * The slate dates a daily run covers: today (Eastern) and the following days. Added as calendar days on the
 * date string, never as 24-hour steps, so a daylight-saving change cannot repeat or skip a date.
 */
export function dailyDates(now: Date, days = 2): string[] {
  const n = Math.min(Math.max(Math.floor(days) || 1, 1), 3);
  const [y, m, d] = etDate(now).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}
const MIN_SLICE_MS = 4_000;
const GRADING_RESERVE_MS = 8_000;
/** Resolve to null if `p` has not settled within `ms` or fails (the work itself carries on; it is idempotent). */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise<T | null>((resolve) => {
    const t = setTimeout(() => resolve(null), Math.max(ms, 0));
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      () => {
        clearTimeout(t);
        resolve(null);
      },
    );
  });
}
export async function runDailyJob(opts: DailyJobOptions = {}): Promise<DailyJobResult> {
  const started = Date.now();
  const dates = opts.dates ?? dailyDates(opts.now ?? new Date());
  const known = new Set(Object.keys(SPORT_PATHS));
  const sports = (opts.sports ?? [...known]).filter((s) => known.has(s));
  const grade = opts.grade !== false;
  const deadline = started + (opts.budgetMs ?? 50_000);
  // UFC and DWCS share one ESPN card feed, so they are loaded together; every other sport on its own, which also
  // means one sport's outage cannot take the rest down (a scoreboard failure aborts its whole call).
  const groups: string[][] = [];
  for (const s of sports) {
    if (s === "dwcs" && sports.includes("ufc")) continue;
    groups.push(s === "ufc" && sports.includes("dwcs") ? ["ufc", "dwcs"] : [s]);
  }
  const slates: DailyJobResult["slates"] = [];
  const skipped: DailyJobResult["skipped"] = [];
  let stored = 0;
  for (const date of dates) {
    await mapLimit(groups, 3, async (group) => {
      const left = deadline - Date.now() - (grade ? GRADING_RESERVE_MS : 0);
      if (left < MIN_SLICE_MS) {
        skipped.push({ date, sports: group, reason: "out of time" });
        return;
      }
      try {
        const { games, degraded } = await cachedSlate(date, group, { budgetMs: Math.min(15_000, left), maxInjuryLookups: 120 });
        const pre = games.filter((g) => g.status === "pre");
        // Keep forecast collection independent: a snapshot DB failure is logged but must not discard forecasts.
        try {
          await storePregameSnapshots(date, group, pre);
        } catch (snapshotError) {
          console.warn("[daily] pregame market snapshot persistence unavailable", { date, sports: group, snapshotError });
        }
        const intels = pre.filter((g) => !g.combat).map((g) => ({ g, intel: readGame(g) }));
        const n = await storeForecasts(null, date, pre, intels);
        stored += n;
        slates.push({ date, sports: group, games: pre.length, forecasts: n, ...(degraded.length ? { note: degraded.join("; ").slice(0, 200) } : {}) });
      } catch (e) {
        skipped.push({ date, sports: group, reason: e instanceof Error ? e.message.slice(0, 160) : "failed" });
      }
    });
  }
  const order = (a: { date: string; sports: string[] }, b: { date: string; sports: string[] }) => a.date.localeCompare(b.date) || a.sports[0].localeCompare(b.sports[0]);
  slates.sort(order);
  skipped.sort(order);
  // The ESPN client swallows a failed request and returns an empty board, so "ESPN is down" and "no games today"
  // look identical per sport. Across several sports, zero games on today's date is almost surely an outage.
  const warnings: string[] = [];
  const today = slates.filter((s) => s.date === dates[0]);
  if (today.length >= 3 && today.every((s) => s.games === 0)) {
    warnings.push(`no games found for any sport on ${dates[0]} — if that is unexpected, ESPN may be unreachable (check /api/diag)`);
  }
  if (skipped.length) warnings.push(`${skipped.length} slate load${skipped.length === 1 ? "" : "s"} skipped (see "skipped")`);
  // Grading is idempotent and writes row by row, so giving up on it when time is short loses nothing — the next
  // run (or a tap on "sync & grade") picks up where it stopped.
  let graded: DailyJobResult["graded"] = null;
  if (grade) {
    const left = deadline - Date.now();
    const bets = await within(gradePending(), left);
    const forecasts = await within(gradeForecasts(), deadline - Date.now());
    graded = { bets, forecasts };
    // The job runs unattended, so a ladder step taken during its grading has to show up somewhere a person will look.
    const moved = bets?.playbooks ?? [];
    if (moved.length) {
      warnings.push(
        `${moved.length} agent playbook${moved.length === 1 ? "" : "s"} stepped up after grading: ${moved.map((m) => `${m.codename} → step ${m.step}/${m.steps} (${m.label})`).join("; ")}`,
      );
    }
  }
  return { ok: true, startedAt: new Date(started).toISOString(), elapsedMs: Date.now() - started, dates, slates, skipped, warnings, forecastsStored: stored, graded };
}
