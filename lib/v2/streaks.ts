import "server-only";

import { addDays, isWeekend, weekStart } from "../dates";
import { check, entriesBetween, type Ctx } from "./load";
import type { LogEntry, WeeklyTarget } from "./summary";

const WINDOW_DAYS = 126;

export type Habit = {
  key: string;
  label: string;
  cadence: "daily" | "weekly";
  current: number;
  best: number;
  unit: "day" | "week";
  have: number;
  need: number;
  valueUnit: "min" | "count";
  doneToday: boolean;
  met: boolean;
};

function dailyStreak(hit: (date: string) => boolean, today: string, from: string) {
  let cursor = hit(today) ? today : addDays(today, -1);
  let current = 0;
  while (cursor >= from && hit(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  for (let d = from; d <= today; d = addDays(d, 1)) {
    run = hit(d) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best };
}

function weeklyStreak(met: (weekStartDate: string) => boolean, today: string, from: string) {
  const thisWeek = weekStart(today);
  const firstWeek = weekStart(from) < from ? addDays(weekStart(from), 7) : weekStart(from);
  let cursor = met(thisWeek) ? thisWeek : addDays(thisWeek, -7);
  let current = 0;
  while (cursor >= firstWeek && met(cursor)) {
    current += 1;
    cursor = addDays(cursor, -7);
  }
  let best = 0;
  let run = 0;
  for (let w = firstWeek; w <= thisWeek; w = addDays(w, 7)) {
    run = met(w) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best };
}

const distinctDays = (entries: LogEntry[], pick: (e: LogEntry) => boolean, start: string) =>
  new Set(entries.filter((e) => pick(e) && e.date >= start && e.date < addDays(start, 7)).map((e) => e.date)).size;

export type TodayV2 = {
  habits: Habit[];
  week: { date: string; level: number }[];
  nextDeadline: { title: string; daysLeft: number } | null;
  wins: string[];
  plan: { date: string; focus: string; done: boolean; isToday: boolean; past: boolean }[];
};

export async function todayV2(ctx: Ctx): Promise<TodayV2> {
  const today = ctx.today;
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const [entries, journal, vocab, checkins, targets, goals, planRows] = await Promise.all([
    entriesBetween(ctx, from, today),
    ctx.db.from("journal_entries").select("entry_date").eq("user_id", ctx.userId).gte("entry_date", from).lte("entry_date", today),
    ctx.db.from("vocab_reviews").select("reviewed_on").eq("user_id", ctx.userId).gte("reviewed_on", from).lte("reviewed_on", today),
    ctx.db.from("day_checkins").select("date").eq("user_id", ctx.userId).gte("date", from).lte("date", today),
    ctx.db.from("weekly_targets").select("*").eq("user_id", ctx.userId).eq("active", true),
    ctx.db.from("goals").select("title, deadline, status").eq("user_id", ctx.userId).not("deadline", "is", null).gte("deadline", today).order("deadline").limit(8),
    ctx.db.from("workout_plan").select("weekday, focus").eq("user_id", ctx.userId).order("weekday"),
  ]);

  const weekly = (check(targets) as WeeklyTarget[]) ?? [];
  const find = (key: string) => weekly.find((t) => t.key === key);
  const studyT = find("study");
  const weekdayNeed = Number(studyT?.per_weekday ?? 90);
  const weekendNeed = Number(studyT?.per_weekend_day ?? 150);
  const gymNeed = Number(find("gym")?.target ?? 3);
  const runNeed = Number(find("runs")?.target ?? 2);

  const studyByDay = new Map<string, number>();
  for (const e of entries) if (e.area === "study") studyByDay.set(e.date, (studyByDay.get(e.date) ?? 0) + Number(e.minutes ?? 0));
  const journalDays = new Set((check(journal) as { entry_date: string }[]).map((r) => r.entry_date));
  const vocabDays = new Set((check(vocab) as { reviewed_on: string }[]).map((r) => r.reviewed_on));
  const checkinDays = new Set((check(checkins) as { date: string }[]).map((r) => r.date));

  const studyNeed = (d: string) => (isWeekend(d) ? weekendNeed : weekdayNeed);
  const dailySpecs: { key: string; label: string; need: number; unit: "min" | "count"; have: (d: string) => number; hit: (d: string) => boolean }[] = [
    { key: "study", label: "Study", need: studyNeed(today), unit: "min", have: (d) => studyByDay.get(d) ?? 0, hit: (d) => (studyByDay.get(d) ?? 0) >= studyNeed(d) },
    { key: "vocab", label: "Vocab", need: 1, unit: "count", have: (d) => (vocabDays.has(d) ? 1 : 0), hit: (d) => vocabDays.has(d) },
    { key: "journal", label: "Journal", need: 1, unit: "count", have: (d) => (journalDays.has(d) ? 1 : 0), hit: (d) => journalDays.has(d) },
    { key: "checkin", label: "Evening check-in", need: 1, unit: "count", have: (d) => (checkinDays.has(d) ? 1 : 0), hit: (d) => checkinDays.has(d) },
  ];

  const habits: Habit[] = [];
  const weekNow = weekStart(today);
  const weeklySpecs: { key: string; label: string; need: number; pick: (e: LogEntry) => boolean }[] = [
    { key: "gym", label: "Gym", need: gymNeed, pick: (e) => e.kind === "workout" },
    { key: "runs", label: "Runs", need: runNeed, pick: (e) => e.kind === "run" },
  ];
  for (const w of weeklySpecs) {
    const met = (start: string) => distinctDays(entries, w.pick, start) >= w.need;
    const { current, best } = weeklyStreak(met, today, from);
    const have = distinctDays(entries, w.pick, weekNow);
    habits.push({
      key: w.key,
      label: w.label,
      cadence: "weekly",
      current,
      best,
      unit: "week",
      have,
      need: w.need,
      valueUnit: "count",
      doneToday: entries.some((e) => e.date === today && w.pick(e)),
      met: have >= w.need,
    });
  }
  for (const d of dailySpecs) {
    const { current, best } = dailyStreak(d.hit, today, from);
    habits.push({
      key: d.key,
      label: d.label,
      cadence: "daily",
      current,
      best,
      unit: "day",
      have: d.have(today),
      need: d.need,
      valueUnit: d.unit,
      doneToday: d.hit(today),
      met: d.hit(today),
    });
  }

  const open = (check(goals) as { title: string; deadline: string; status: string | null }[]).find((g) => g.status !== "done");
  const nextDeadline = open ? { title: open.title, daysLeft: Math.round((Date.parse(open.deadline) - Date.parse(today)) / 86400000) } : null;
  const dayLevel = (d: string) => {
    const hits = dailySpecs.filter((x) => x.hit(d)).length + weeklySpecs.filter((w) => entries.some((e) => e.date === d && w.pick(e))).length;
    const total = dailySpecs.length + weeklySpecs.length;
    return hits === 0 ? 0 : hits >= total - 1 ? 2 : 1;
  };
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekNow, i)).map((date) => ({ date, level: date > today ? 0 : dayLevel(date) }));
  const plan = ((planRows.error ? [] : planRows.data) as { weekday: number; focus: string }[]).map((r) => {
    const date = addDays(weekNow, r.weekday);
    return { date, focus: r.focus, done: entries.some((e) => e.date === date && e.kind === "workout"), isToday: date === today, past: date < today };
  });
  const inWeek = (d: string) => d >= weekNow && d <= today;
  const wk = entries.filter((e) => inWeek(e.date));
  const gymDays = new Set(wk.filter((e) => e.kind === "workout").map((e) => e.date)).size;
  const runDays = new Set(wk.filter((e) => e.kind === "run").map((e) => e.date)).size;
  const studyMin = wk.filter((e) => e.area === "study").reduce((a, e) => a + Number(e.minutes ?? 0), 0);
  const posted = wk.filter((e) => e.kind === "posted").reduce((a, e) => a + Number(e.n ?? 1), 0);
  const vocabWeek = [...vocabDays].filter(inWeek).length;
  const journalWeek = [...journalDays].filter(inWeek).length;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const wins: string[] = [];
  if (gymDays) wins.push(`${plural(gymDays, "gym day")} this week`);
  if (runDays) wins.push(`${plural(runDays, "run")} this week`);
  if (studyMin >= 30) wins.push(`${Math.floor(studyMin / 60)}h ${String(studyMin % 60).padStart(2, "0")}m of study`);
  if (posted) wins.push(`${plural(posted, "reel")} posted`);
  if (vocabWeek) wins.push(`Vocab on ${plural(vocabWeek, "day")}`);
  if (journalWeek) wins.push(`${plural(journalWeek, "journal entry").replace("entrys", "entries")}`);
  for (const h of habits) {
    const unit = h.unit === "week" ? "week" : "day";
    for (const m of [30, 14, 7, 3]) {
      if (h.current >= m) {
        wins.push(`${h.label}: ${m} ${unit}s in a row`);
        break;
      }
    }
    if (h.cadence === "weekly" && h.met) wins.push(`${h.label} target hit for the week`);
  }
  return { habits, week, nextDeadline, plan, wins };
}
