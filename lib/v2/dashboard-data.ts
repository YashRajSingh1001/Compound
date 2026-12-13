import "server-only";

import { addDays, weekStart } from "../dates";
import { check, checkinsBetween, dashboardSummary, entriesBetween, type Ctx } from "./load";
import { paceText } from "./summary";

const HEAT_DAYS = 126;

export async function dashboardData(ctx: Ctx) {
  const date = ctx.today;
  const from = addDays(weekStart(date), -(HEAT_DAYS - 7));
  const [summary, entries, checkins, runs, sessions, followers, reviews] = await Promise.all([
    dashboardSummary(ctx, date),
    entriesBetween(ctx, from, date),
    checkinsBetween(ctx, from, date),
    ctx.db.from("workout_sessions").select("date, distance_km, duration_min, avg_hr").eq("user_id", ctx.userId).eq("kind", "run").eq("status", "done").order("date").limit(60),
    ctx.db.from("workout_sessions").select("date, kind, focus, status").eq("user_id", ctx.userId).gte("date", from).lte("date", date),
    ctx.db.from("metric_snapshots").select("date, value").eq("user_id", ctx.userId).eq("metric", "followers.yashraj.decodes").order("date"),
    ctx.db.from("vocab_reviews").select("reviewed_on, correct").eq("user_id", ctx.userId).gte("reviewed_on", addDays(date, -83)),
  ]);

  const healthRows = await ctx.db
    .from("health_daily")
    .select("date, steps, distance_m, active_kcal, hr_avg, sleep_min, weight_kg")
    .eq("user_id", ctx.userId)
    .gte("date", addDays(date, -13))
    .lte("date", date)
    .order("date");
  const waiting = await ctx.db
    .from("workout_sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("source", "fitbit")
    .is("confirmed", null)
    .gte("date", addDays(date, -14))
    .gte("duration_min", 15);

  const days = [];
  for (let d = from; d <= date; d = addDays(d, 1)) {
    const list = entries.filter((e) => e.date === d);
    const c = checkins.find((x) => x.date === d);
    days.push({
      date: d,
      entries: list.length,
      study: list.filter((e) => e.area === "study").reduce((s, e) => s + Number(e.minutes ?? 0), 0),
      workout: list.some((e) => e.kind === "workout"),
      run: list.some((e) => e.kind === "run"),
      posted: list.filter((e) => e.kind === "posted").reduce((s, e) => s + Number(e.n ?? 1), 0),
      rating: c?.rating ?? null,
    });
  }

  const weeks = [];
  for (let w = weekStart(addDays(date, -77)); w <= date; w = addDays(w, 7)) {
    const inWeek = days.filter((d) => d.date >= w && d.date < addDays(w, 7));
    const rev = (check(reviews) as { reviewed_on: string; correct: boolean }[]).filter((r) => r.reviewed_on >= w && r.reviewed_on < addDays(w, 7));
    weeks.push({
      week: w,
      study: inWeek.reduce((s, d) => s + d.study, 0),
      gym: inWeek.filter((d) => d.workout).length,
      runs: inWeek.filter((d) => d.run).length,
      posted: inWeek.reduce((s, d) => s + d.posted, 0),
      vocab: rev.length ? Math.round((rev.filter((r) => r.correct).length / rev.length) * 100) : null,
    });
  }

  const recent = days.filter((d) => d.date > addDays(date, -56));
  const avg = (list: typeof recent) => (list.length ? Math.round(list.reduce((s, d) => s + d.study, 0) / list.length) : 0);
  const workoutDays = recent.filter((d) => d.workout || d.run);
  const restDays = recent.filter((d) => !d.workout && !d.run);

  const log = [];
  for (let d = date; d > addDays(date, -14); d = addDays(d, -1)) {
    const c = checkins.find((x) => x.date === d);
    log.push({
      date: d,
      rating: c?.rating ?? null,
      verdict: c?.verdict ?? null,
      entries: entries.filter((e) => e.date === d).map((e) => ({ area: e.area, kind: e.kind, text: e.text, n: e.n, minutes: e.minutes, account: e.account })),
    });
  }

  return {
    generated: new Date().toISOString(),
    summary: { ...summary, courses: summary.courses.map(({ list, ...c }) => ({ ...c, sections: list.map((s) => ({ n: s.n, title: s.title, status: s.status, done_min: s.done_min, duration_min: s.duration_min })) })) },
    days,
    weeks,
    patterns: { studyOnWorkoutDays: avg(workoutDays), studyOnOtherDays: avg(restDays), workoutDays: workoutDays.length, otherDays: restDays.length },
    runs: (check(runs) as { date: string; distance_km: number; duration_min: number; avg_hr: number | null }[]).map((r) => ({
      date: r.date,
      km: Number(r.distance_km),
      minutes: Number(r.duration_min),
      pace: paceText(Number(r.duration_min), Number(r.distance_km)),
      paceSec: r.distance_km ? Math.round((Number(r.duration_min) * 60) / Number(r.distance_km)) : null,
      hr: r.avg_hr,
    })),
    sessions: check(sessions),
    health: healthRows.error ? [] : (healthRows.data ?? []),
    pendingWorkouts: waiting.error ? 0 : (waiting.count ?? 0),
    followers: (check(followers) as { date: string; value: number }[]).map((f) => ({ date: f.date, value: Number(f.value) })),
    log,
  };
}
