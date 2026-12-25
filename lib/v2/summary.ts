import { addDays, daysBetween, isWeekend, weekStart, weekdayIndex } from "../dates";

export const AREAS = ["content", "study", "work", "fitness", "writing", "life"] as const;
export const ENTRY_KINDS = ["posted", "recorded", "studied", "workout", "run", "note", "milestone"] as const;
export const RATINGS = ["Great", "Good", "Okay", "Bad"] as const;

export type Area = (typeof AREAS)[number];
export type EntryKind = (typeof ENTRY_KINDS)[number];
export type Rating = (typeof RATINGS)[number];

export type LogEntry = {
  id: string;
  date: string;
  area: Area;
  kind: EntryKind;
  account: string | null;
  n: number | null;
  minutes: number | null;
  text: string;
  course_id: string | null;
  session_id: string | null;
  source: string;
  format?: string | null;
};

export type Checkin = { date: string; rating: Rating; verdict: string | null; summary: string | null };

export type Goal = {
  id: string;
  title: string;
  kind: "number" | "milestone";
  current: number | null;
  target: number | null;
  unit: string | null;
  deadline: string | null;
  status: string | null;
  note: string | null;
  metric: string | null;
  sort_order: number;
};

export type Course = { id: string; title: string; provider: string | null; goal_id: string | null; active: boolean; sort_order: number };

export type CourseSection = {
  course_id: string;
  n: number;
  title: string;
  duration_min: number;
  done_min: number;
  status: "todo" | "doing" | "done";
  notes: string | null;
};

export type WeeklyTarget = {
  key: string;
  label: string;
  area: string | null;
  kind: string | null;
  account: string | null;
  measure: "count" | "n" | "minutes" | "days" | "checkins";
  target: number;
  active: boolean;
  sort_order: number;
  per_weekday?: number | null;
  per_weekend_day?: number | null;
};

export type LoopKind = "backlog" | "reading" | "idea" | "todo" | "workout";

export type LoopItem = { kind: LoopKind; id: string; title: string; status: string; since: string; touched: string; next: string | null };

export type Loop = LoopItem & { age: number };

const AREA_ALIASES: Record<string, Area> = { gym: "fitness", run: "fitness", running: "fitness", workout: "fitness", health: "fitness", office: "work", job: "work", learning: "study" };
const KIND_ALIASES: Record<string, EntryKind> = { post: "posted", reel: "posted", record: "recorded", study: "studied", gym: "workout", running: "run", ran: "run" };

export function normaliseArea(value: string): Area | null {
  const v = value.trim().toLowerCase();
  if ((AREAS as readonly string[]).includes(v)) return v as Area;
  return AREA_ALIASES[v] ?? null;
}

export function normaliseKind(value: string): EntryKind | null {
  const v = value.trim().toLowerCase();
  if ((ENTRY_KINDS as readonly string[]).includes(v)) return v as EntryKind;
  return KIND_ALIASES[v] ?? null;
}

export const normaliseAccount = (value: string | null | undefined) => value?.trim().replace(/^@/, "").toLowerCase() || null;

export function weekRange(date: string): { from: string; to: string } {
  return { from: weekStart(date), to: date };
}

export function checkinStreak(dates: string[], today: string): { current: number; best: number; checkedInToday: boolean } {
  const days = new Set(dates.filter((d) => d <= today));
  const checkedInToday = days.has(today);
  let cursor = checkedInToday ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...days].sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best, checkedInToday };
}

export function matchesTarget(entry: LogEntry, target: WeeklyTarget): boolean {
  if (target.area && entry.area !== target.area) return false;
  if (target.kind && entry.kind !== target.kind) return false;
  if (target.account && normaliseAccount(entry.account) !== normaliseAccount(target.account)) return false;
  return true;
}

export function measure(target: WeeklyTarget, entries: LogEntry[], checkinDates: string[]): number {
  if (target.measure === "checkins") return new Set(checkinDates).size;
  const hits = entries.filter((e) => matchesTarget(e, target));
  if (target.measure === "count") return hits.length;
  if (target.measure === "n") return hits.reduce((sum, e) => sum + Number(e.n ?? 1), 0);
  if (target.measure === "minutes") return hits.reduce((sum, e) => sum + Number(e.minutes ?? 0), 0);
  return new Set(hits.map((e) => e.date)).size;
}

export type PaceStatus = "done" | "ahead" | "on pace" | "behind";

export type WeekLine = {
  key: string;
  label: string;
  measure: WeeklyTarget["measure"];
  actual: number;
  target: number;
  expected: number;
  status: PaceStatus;
  today: { actual: number; need: number } | null;
};

export function dayNeed(target: WeeklyTarget, date: string): number | null {
  if (target.per_weekday == null && target.per_weekend_day == null) return null;
  return Number((isWeekend(date) ? target.per_weekend_day : target.per_weekday) ?? 0);
}

export function paceStatus(actual: number, target: number, expected: number, whole: boolean): PaceStatus {
  if (target > 0 && actual >= target) return "done";
  const bar = whole ? Math.floor(expected) : expected * 0.9;
  if (actual > expected * 1.1 && actual > 0) return "ahead";
  return actual >= bar ? "on pace" : "behind";
}

export function weekLines(targets: WeeklyTarget[], entries: LogEntry[], checkinDates: string[], date: string): WeekLine[] {
  const start = weekStart(date);
  const elapsedDays = Array.from({ length: weekdayIndex(date) + 1 }, (_, i) => addDays(start, i));
  return targets
    .filter((t) => t.active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((t) => {
      const actual = measure(t, entries, checkinDates);
      const split = dayNeed(t, date) !== null;
      const expected = split
        ? elapsedDays.reduce((sum, d) => sum + (dayNeed(t, d) ?? 0), 0)
        : (Number(t.target) * elapsedDays.length) / 7;
      const need = dayNeed(t, date);
      return {
        key: t.key,
        label: t.label,
        measure: t.measure,
        actual,
        target: Number(t.target),
        expected,
        status: paceStatus(actual, Number(t.target), expected, t.measure !== "minutes"),
        today: need === null ? null : { actual: measure(t, entries.filter((e) => e.date === date), checkinDates.filter((d) => d === date)), need },
      };
    });
}

export type GoalLine = Goal & { daysLeft: number | null; pct: number | null; perWeekNeeded: number | null };

export function goalLine(goal: Goal, today: string): GoalLine {
  const daysLeft = goal.deadline ? daysBetween(today, goal.deadline) : null;
  if (goal.kind !== "number" || !goal.target) return { ...goal, daysLeft, pct: null, perWeekNeeded: null };
  const current = Number(goal.current ?? 0);
  const target = Number(goal.target);
  const pct = Math.max(0, Math.min(current / target, 1));
  const weeksLeft = daysLeft !== null && daysLeft > 0 ? daysLeft / 7 : null;
  return { ...goal, daysLeft, pct, perWeekNeeded: weeksLeft ? Math.max(target - current, 0) / weeksLeft : null };
}

export type CourseLine = {
  id: string;
  title: string;
  provider: string | null;
  pct: number;
  totalMin: number;
  doneMin: number;
  minutesLeft: number | null;
  sectionsDone: number;
  sections: number;
  current: string | null;
  list: CourseSection[];
};

export function courseLine(course: Course, allSections: CourseSection[]): CourseLine {
  const list = allSections.filter((s) => s.course_id === course.id).sort((a, b) => a.n - b.n);
  const totalMin = list.reduce((sum, s) => sum + Number(s.duration_min), 0);
  const doneMin = list.reduce((sum, s) => sum + Math.min(Number(s.done_min), Number(s.duration_min) || Number(s.done_min)), 0);
  const sectionsDone = list.filter((s) => s.status === "done").length;
  const pct = totalMin > 0 ? doneMin / totalMin : list.length ? sectionsDone / list.length : 0;
  const next = list.find((s) => s.status === "doing") ?? list.find((s) => s.status === "todo");
  return {
    id: course.id,
    title: course.title,
    provider: course.provider,
    pct,
    totalMin,
    doneMin,
    minutesLeft: totalMin > 0 ? totalMin - doneMin : null,
    sectionsDone,
    sections: list.length,
    current: next ? `${next.n}. ${next.title}` : null,
    list,
  };
}

export const vocabDone = (stats: { today: number; perDay: number; reviewedToday: number }) => stats.today >= stats.perDay && stats.reviewedToday > 0;

export const ageInDays = (touched: string, today: string) => Math.max(daysBetween(touched, today), 0);

export function openLoops(items: LoopItem[], today: string, minAge = 0): Loop[] {
  return items
    .map((item) => ({ ...item, age: ageInDays(item.touched, today) }))
    .filter((loop) => loop.age >= minAge)
    .sort((a, b) => b.age - a.age || a.title.localeCompare(b.title));
}

export const remindToday = (age: number) => age === 2 || age === 7 || (age > 7 && (age - 7) % 7 === 0);

export function paceText(durationMin: number, distanceKm: number): string {
  if (!distanceKm) return "-";
  const secondsPerKm = Math.round((durationMin * 60) / distanceKm);
  return `${Math.floor(secondsPerKm / 60)}:${String(secondsPerKm % 60).padStart(2, "0")}/km`;
}
