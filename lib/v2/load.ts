import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "../dates";
import {
  checkinStreak,
  courseLine,
  goalLine,
  openLoops,
  weekLines,
  weekRange,
  type Checkin,
  type Course,
  type CourseLine,
  type CourseSection,
  type Goal,
  type GoalLine,
  type LogEntry,
  type Loop,
  type LoopItem,
  type WeekLine,
  type WeeklyTarget,
} from "./summary";

export type Ctx = { db: SupabaseClient; userId: string; today: string };

export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

export type Session = {
  id: string;
  date: string;
  kind: string;
  focus: string | null;
  status: string;
  source: string;
  duration_min: number | null;
  distance_km: number | null;
  avg_hr: number | null;
  notes: string | null;
};

export type WorkoutSet = {
  id: string;
  session_id: string;
  exercise: string;
  set_n: number;
  planned_reps: number | null;
  planned_weight_kg: number | null;
  actual_reps: number | null;
  actual_weight_kg: number | null;
  note: string | null;
  done_at: string | null;
};

export async function entriesBetween({ db, userId }: Ctx, from: string, to: string): Promise<LogEntry[]> {
  return check(
    await db
      .from("log_entries")
      .select("id, date, area, kind, account, n, minutes, text, course_id, session_id, source")
      .eq("user_id", userId)
      .gte("date", from)
      .lte("date", to)
      .order("date")
      .order("created_at"),
  ) as LogEntry[];
}

export async function checkinsBetween({ db, userId }: Ctx, from: string, to: string): Promise<Checkin[]> {
  return check(
    await db.from("day_checkins").select("date, rating, verdict, summary").eq("user_id", userId).gte("date", from).lte("date", to).order("date"),
  ) as Checkin[];
}

export async function loopItems({ db, userId, today }: Ctx): Promise<LoopItem[]> {
  const [backlog, reading, ideas, tasks, sessions] = await Promise.all([
    db.from("backlog_items").select("id, title, status, next_step, added, updated_at").eq("user_id", userId).in("status", ["to do", "blocked", "doing"]),
    db.from("reading_items").select("id, title, status, added, updated_at").eq("user_id", userId).in("status", ["to read", "reading"]),
    db.from("ideas").select("id, title, status, created_at, updated_at").eq("user_id", userId).in("status", ["new", "exploring"]),
    db.from("tasks").select("id, title, status, listed_on, created_at").eq("user_id", userId).is("milestone_id", null).in("status", ["todo", "in_progress"]),
    db.from("workout_sessions").select("id, date, kind, focus, status").eq("user_id", userId).in("status", ["planned", "in_progress"]).lt("date", today),
  ]);
  const day = (stamp: string) => stamp.slice(0, 10);
  const later = (a: string, b: string) => (a > b ? a : b);
  return [
    ...(check(backlog) as { id: string; title: string; status: string; next_step: string | null; added: string; updated_at: string }[]).map((b) => ({
      kind: "backlog" as const,
      id: b.id,
      title: b.title,
      status: b.status,
      since: b.added,
      touched: later(b.added, day(b.updated_at)),
      next: b.next_step,
    })),
    ...(check(reading) as { id: string; title: string; status: string; added: string; updated_at: string }[]).map((r) => ({
      kind: "reading" as const,
      id: r.id,
      title: r.title,
      status: r.status,
      since: r.added,
      touched: later(r.added, day(r.updated_at)),
      next: null,
    })),
    ...(check(ideas) as { id: string; title: string; status: string; created_at: string; updated_at: string }[]).map((i) => ({
      kind: "idea" as const,
      id: i.id,
      title: i.title,
      status: i.status,
      since: day(i.created_at),
      touched: day(i.updated_at),
      next: null,
    })),
    ...(check(tasks) as { id: string; title: string; status: string; listed_on: string | null; created_at: string }[]).map((t) => ({
      kind: "todo" as const,
      id: t.id,
      title: t.title,
      status: t.status,
      since: t.listed_on ?? day(t.created_at),
      touched: t.listed_on ?? day(t.created_at),
      next: null,
    })),
    ...(check(sessions) as { id: string; date: string; kind: string; focus: string | null; status: string }[]).map((s) => ({
      kind: "workout" as const,
      id: s.id,
      title: `${s.focus ? `${s.focus} ` : ""}${s.kind} session planned for ${s.date}`,
      status: s.status,
      since: s.date,
      touched: s.date,
      next: "Finish it with finish_workout, or mark it skipped",
    })),
  ];
}

export type DashboardSummary = {
  date: string;
  week: { from: string; to: string };
  streak: { current: number; best: number; checkedInToday: boolean };
  today: Checkin | null;
  goals: GoalLine[];
  weekly: WeekLine[];
  totals: {
    postedByAccount: Record<string, number>;
    recorded: number;
    studyMinutes: number;
    studyByCourse: Record<string, number>;
    workouts: number;
    runs: number;
    runKm: number;
    daysCheckedIn: number;
    daysLogged: number;
  };
  courses: CourseLine[];
  loops: Loop[];
  counts: { backlogOpen: number; readingOpen: number; ideasOpen: number; todosOpen: number };
  lastRun: Session | null;
  lastStrength: Session | null;
  followers: { value: number; date: string } | null;
  vocab: VocabStats;
};

export type VocabStats = { today: number; perDay: number; reviewedToday: number; due: number; accuracy30: number | null; total: number };

export async function vocabStats({ db, userId }: Ctx, date: string): Promise<VocabStats> {
  const [today, due, reviews, total, targets] = await Promise.all([
    db.from("vocab_words").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("learned_on", date),
    db.from("vocab_words").select("id", { count: "exact", head: true }).eq("user_id", userId).lte("next_review", date).lt("learned_on", date),
    db.from("vocab_reviews").select("correct, reviewed_on").eq("user_id", userId).gte("reviewed_on", addDays(date, -29)).lte("reviewed_on", date),
    db.from("vocab_words").select("id", { count: "exact", head: true }).eq("user_id", userId),
    db.from("targets").select("rules").eq("user_id", userId).eq("kind", "daily").eq("active", true),
  ]);
  for (const r of [today, due, reviews, total, targets]) if (r.error) throw new Error(r.error.message);
  const rows = (reviews.data ?? []) as { correct: boolean; reviewed_on: string }[];
  const groups = ((targets.data ?? []) as { rules: { vocab?: { groups?: { count: number }[] } } }[]).flatMap((t) => t.rules?.vocab?.groups ?? []);
  return {
    today: today.count ?? 0,
    perDay: groups.reduce((sum, g) => sum + g.count, 0) || 10,
    reviewedToday: rows.filter((r) => r.reviewed_on === date).length,
    due: due.count ?? 0,
    accuracy30: rows.length ? rows.filter((r) => r.correct).length / rows.length : null,
    total: total.count ?? 0,
  };
}

export async function dashboardSummary(ctx: Ctx, date = ctx.today): Promise<DashboardSummary> {
  const { db, userId } = ctx;
  const week = weekRange(date);
  const [goals, targets, entries, weekCheckins, allCheckinDates, courses, sections, items, runs, strength, followers, vocab] = await Promise.all([
    db.from("goals").select("*").eq("user_id", userId).order("sort_order"),
    db.from("weekly_targets").select("*").eq("user_id", userId).eq("active", true).order("sort_order"),
    entriesBetween(ctx, week.from, week.to),
    checkinsBetween(ctx, week.from, week.to),
    db.from("day_checkins").select("date").eq("user_id", userId).lte("date", date).gte("date", addDays(date, -400)),
    db.from("courses").select("*").eq("user_id", userId).eq("active", true).order("sort_order"),
    db.from("course_sections").select("course_id, n, title, duration_min, done_min, status, notes").eq("user_id", userId),
    loopItems({ ...ctx, today: date }),
    db.from("workout_sessions").select("*").eq("user_id", userId).eq("kind", "run").eq("status", "done").lte("date", date).order("date", { ascending: false }).limit(1),
    db.from("workout_sessions").select("*").eq("user_id", userId).neq("kind", "run").eq("status", "done").lte("date", date).order("date", { ascending: false }).limit(1),
    db.from("metric_snapshots").select("value, date").eq("user_id", userId).eq("metric", "followers.yashraj.decodes").lte("date", date).order("date", { ascending: false }).limit(1),
    vocabStats(ctx, date),
  ]);

  const checkinDates = (check(allCheckinDates) as { date: string }[]).map((c) => c.date);
  const weekDates = weekCheckins.map((c) => c.date);
  const postedByAccount: Record<string, number> = {};
  const studyByCourse: Record<string, number> = {};
  let recorded = 0;
  let studyMinutes = 0;
  let workouts = 0;
  let runCount = 0;
  for (const e of entries) {
    if (e.kind === "posted") postedByAccount[e.account ?? "unspecified"] = (postedByAccount[e.account ?? "unspecified"] ?? 0) + Number(e.n ?? 1);
    if (e.kind === "recorded") recorded += Number(e.n ?? 1);
    if (e.area === "study" && e.minutes) {
      studyMinutes += Number(e.minutes);
      const key = e.course_id ?? "other";
      studyByCourse[key] = (studyByCourse[key] ?? 0) + Number(e.minutes);
    }
    if (e.kind === "workout") workouts += 1;
    if (e.kind === "run") runCount += 1;
  }
  const weekRuns = check(
    await db.from("workout_sessions").select("distance_km").eq("user_id", userId).eq("kind", "run").eq("status", "done").gte("date", week.from).lte("date", week.to),
  ) as { distance_km: number | null }[];
  const loops = openLoops(items, date);
  const latestFollowers = (check(followers) as { value: number; date: string }[])[0] ?? null;

  return {
    date,
    week,
    streak: checkinStreak(checkinDates, date),
    today: weekCheckins.find((c) => c.date === date) ?? null,
    goals: (check(goals) as Goal[]).map((g) => goalLine(g, date)),
    weekly: weekLines(check(targets) as WeeklyTarget[], entries, weekDates, date),
    totals: {
      postedByAccount,
      recorded,
      studyMinutes,
      studyByCourse,
      workouts,
      runs: runCount,
      runKm: weekRuns.reduce((sum, r) => sum + Number(r.distance_km ?? 0), 0),
      daysCheckedIn: weekDates.length,
      daysLogged: new Set(entries.map((e) => e.date)).size,
    },
    courses: (check(courses) as Course[]).map((c) => courseLine(c, check(sections) as CourseSection[])),
    loops,
    counts: {
      backlogOpen: loops.filter((l) => l.kind === "backlog").length,
      readingOpen: loops.filter((l) => l.kind === "reading").length,
      ideasOpen: loops.filter((l) => l.kind === "idea").length,
      todosOpen: loops.filter((l) => l.kind === "todo").length,
    },
    lastRun: (check(runs) as Session[])[0] ?? null,
    lastStrength: (check(strength) as Session[])[0] ?? null,
    followers: latestFollowers ? { value: Number(latestFollowers.value), date: latestFollowers.date } : null,
    vocab,
  };
}
