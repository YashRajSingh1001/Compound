import "server-only";

import { addDays, daysBetween, isWeekend, weekStart } from "../dates";
import { check, entriesBetween, type Ctx } from "./load";
import type { LogEntry } from "./summary";

export const CATCHUP_CAP_MIN = 30;
export const CATCHUP_MIN_DAYS = 3;
export const CATCHUP_MAX_DAYS = 5;

export type Commitment = {
  id: string;
  title: string;
  pillar_id: string | null;
  cadence: "daily" | "weekly" | "monthly" | "once";
  amount: number | null;
  amount_weekend: number | null;
  unit: string | null;
  must_hit: boolean;
  start_date: string;
  end_date: string | null;
  due_date: string | null;
  status: "active" | "paused" | "dropped" | "done";
  metric_key: string | null;
  note: string | null;
  sort_order: number;
};

type Log = { commitment_id: string; log_date: string; value: number };
type Metric = { key: string; year: number; month: number; value_number: number | null; measured_on: string | null };

export type PlanData = {
  today: string;
  commitments: Commitment[];
  logs: Log[];
  entries: LogEntry[];
  journal: Set<string>;
  vocab: Set<string>;
  checkins: Set<string>;
  metrics: Metric[];
  tolerance: Map<string, number>;
};

const num = (v: unknown) => (v == null ? null : Number(v));

export async function loadPlanData(ctx: Ctx): Promise<PlanData> {
  const { db, userId, today } = ctx;
  const rows = check(await db.from("commitment").select("*").eq("user_id", userId).order("sort_order").order("created_at")) as Commitment[];
  const commitments = rows.map((r) => ({ ...r, amount: num(r.amount), amount_weekend: num(r.amount_weekend) }));
  const starts = commitments.filter((c) => c.status !== "dropped").map((c) => c.start_date);
  const from = [addDays(today, -60), ...starts].sort()[0];
  const [logs, entries, journal, vocab, checkins, metrics, months] = await Promise.all([
    db.from("commitment_log").select("commitment_id, log_date, value").eq("user_id", userId).gte("log_date", from).lte("log_date", addDays(today, 1)),
    entriesBetween(ctx, from, today),
    db.from("journal_entries").select("entry_date").eq("user_id", userId).gte("entry_date", from).lte("entry_date", today),
    db.from("vocab_reviews").select("reviewed_on").eq("user_id", userId).gte("reviewed_on", from).lte("reviewed_on", today),
    db.from("day_checkins").select("date").eq("user_id", userId).gte("date", from).lte("date", today),
    db.from("review_metric").select("key, year, month, value_number, measured_on").eq("user_id", userId),
    db.from("plan_month").select("year, month, tolerance_pct").eq("user_id", userId),
  ]);
  const tolerance = new Map<string, number>();
  for (const m of check(months) as { year: number; month: number; tolerance_pct: number }[]) tolerance.set(`${m.year}-${m.month}`, m.tolerance_pct);
  return {
    today,
    commitments,
    logs: (check(logs) as Log[]).map((l) => ({ ...l, value: Number(l.value) })),
    entries,
    journal: new Set((check(journal) as { entry_date: string }[]).map((r) => r.entry_date)),
    vocab: new Set((check(vocab) as { reviewed_on: string }[]).map((r) => r.reviewed_on)),
    checkins: new Set((check(checkins) as { date: string }[]).map((r) => r.date)),
    metrics: (check(metrics) as Metric[]).map((m) => ({ ...m, value_number: num(m.value_number) })),
    tolerance,
  };
}

const inRange = (d: string, from: string, to: string) => d >= from && d <= to;
const countSet = (set: Set<string>, from: string, to: string) => [...set].filter((d) => inRange(d, from, to)).length;
const distinctDays = (entries: LogEntry[], pick: (e: LogEntry) => boolean, from: string, to: string) =>
  new Set(entries.filter((e) => pick(e) && inRange(e.date, from, to)).map((e) => e.date)).size;

export function latestMetric(d: PlanData, key: string, uptoYear?: number, uptoMonth?: number): number | null {
  const rows = d.metrics
    .filter((m) => m.key === key && m.value_number != null && (uptoYear == null || m.year * 12 + m.month <= uptoYear * 12 + (uptoMonth ?? 12)))
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month) || String(a.measured_on).localeCompare(String(b.measured_on)));
  return rows.length ? (rows[rows.length - 1].value_number as number) : null;
}

function autoValue(d: PlanData, key: string, from: string, to: string): number | null {
  switch (key) {
    case "study_minutes":
      return d.entries.filter((e) => e.area === "study" && inRange(e.date, from, to)).reduce((s, e) => s + Number(e.minutes ?? 0), 0);
    case "gym_days":
      return distinctDays(d.entries, (e) => e.kind === "workout", from, to);
    case "run_days":
      return distinctDays(d.entries, (e) => e.kind === "run", from, to);
    case "reels":
      return d.entries.filter((e) => e.kind === "posted" && e.account === "yashraj.decodes" && inRange(e.date, from, to)).reduce((s, e) => s + Number(e.n ?? 1), 0);
    case "reels_face":
      return d.entries.filter((e) => e.kind === "posted" && e.account === "yashraj.decodes" && (!e.format || e.format === "face") && inRange(e.date, from, to)).reduce((s, e) => s + Number(e.n ?? 1), 0);
    case "reels_pipeline":
      return d.entries.filter((e) => e.kind === "posted" && e.account === "yashraj.decodes" && e.format === "pipeline" && inRange(e.date, from, to)).reduce((s, e) => s + Number(e.n ?? 1), 0);
    case "journal_days":
      return countSet(d.journal, from, to);
    case "vocab_days":
      return countSet(d.vocab, from, to);
    case "checkin_days":
      return countSet(d.checkins, from, to);
    default:
      return null;
  }
}

export function valueIn(d: PlanData, c: Commitment, from: string, to: string): number {
  const f = from > c.start_date ? from : c.start_date;
  if (f > to) return 0;
  const manual = d.logs.filter((l) => l.commitment_id === c.id && inRange(l.log_date, f, to)).reduce((s, l) => s + l.value, 0);
  if (c.metric_key?.startsWith("metric:")) return latestMetric(d, c.metric_key.slice(7)) ?? 0;
  const auto = c.metric_key ? autoValue(d, c.metric_key, f, to) : null;
  return (auto ?? 0) + manual;
}

export const needOn = (c: Commitment, date: string) => (isWeekend(date) && c.amount_weekend != null ? c.amount_weekend : (c.amount ?? 0));

export const isLive = (c: Commitment, date: string) => c.status === "active" && c.start_date <= date && (!c.end_date || c.end_date >= date);

export function monthRange(year: number, month: number): [string, string] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  return [first, addDays(next, -1)];
}

export type Pace = "done" | "ahead" | "on_pace" | "behind" | "upcoming";

export type Item = {
  id: string;
  title: string;
  must_hit: boolean;
  cadence: Commitment["cadence"];
  unit: string | null;
  have: number;
  need: number | null;
  line: string;
  pace: Pace;
  due: string | null;
  daysLeft: number | null;
};

const fmt = (n: number, unit: string | null) => {
  if (unit === "min") return n >= 60 ? `${Math.floor(n / 60)} h ${String(Math.round(n % 60)).padStart(2, "0")} m` : `${Math.round(n)} m`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function itemFor(d: PlanData, c: Commitment, date: string): Item {
  const base = { id: c.id, title: c.title, must_hit: c.must_hit, cadence: c.cadence, unit: c.unit, due: c.due_date };
  if (c.cadence === "daily") {
    const need = needOn(c, date);
    const have = valueIn(d, c, date, date);
    const pace: Pace = have >= need ? "done" : "on_pace";
    return { ...base, have, need, pace, daysLeft: null, line: have >= need ? `Done today: ${fmt(have, c.unit)}` : `${fmt(have, c.unit)} of ${fmt(need, c.unit)} today` };
  }
  if (c.cadence === "weekly") {
    const ws = weekStart(date);
    const need = c.amount ?? 0;
    const have = valueIn(d, c, ws, addDays(ws, 6));
    const daysLeft = daysBetween(date, addDays(ws, 6)) + 1;
    if (c.amount == null) return { ...base, have, need: null, pace: "on_pace" as Pace, daysLeft, line: `${fmt(have, c.unit)} this week (no target)` };
    const elapsed = 7 - daysLeft;
    const expected = (need * elapsed) / 7;
    const pace: Pace = have >= need ? "done" : have >= expected ? (have > expected + need / 7 ? "ahead" : "on_pace") : "behind";
    const left = Math.max(0, need - have);
    return {
      ...base,
      have,
      need,
      pace,
      daysLeft,
      line: have >= need ? `Done for the week: ${fmt(have, c.unit)}` : `${fmt(have, c.unit)} of ${fmt(need, c.unit)} this week. ${fmt(left, c.unit)} to go in ${plural(daysLeft, "day")}.`,
    };
  }
  if (c.cadence === "monthly") {
    const year = Number(date.slice(0, 4));
    const month = Number(date.slice(5, 7));
    const [from, to] = monthRange(year, month);
    const need = c.amount ?? 0;
    const have = valueIn(d, c, from, to);
    const daysLeft = daysBetween(date, to) + 1;
    return { ...base, have, need, pace: have >= need ? "done" : "on_pace", daysLeft, line: have >= need ? `Done for the month` : `${fmt(have, c.unit)} of ${fmt(need, c.unit)} this month. ${plural(daysLeft, "day")} left.` };
  }
  const due = c.due_date;
  const daysLeft = due ? daysBetween(date, due) : null;
  if (c.amount != null && c.amount > 0 && !c.metric_key?.startsWith("metric:")) {
    const have = valueIn(d, c, c.start_date, date);
    const left = Math.max(0, c.amount - have);
    if (c.status === "done" || have >= c.amount) return { ...base, have, need: c.amount, pace: "done", daysLeft, line: "Done" };
    if (!due) return { ...base, have, need: c.amount, pace: "on_pace", daysLeft, line: `${fmt(have, c.unit)} of ${fmt(c.amount, c.unit)}` };
    const days = Math.max(1, (daysLeft ?? 0) + 1);
    let capacity = Infinity;
    if (c.unit === "min" && c.metric_key === "study_minutes") {
      capacity = 0;
      const study = d.commitments.find((x) => x.metric_key === "study_minutes" && x.cadence === "daily" && x.status === "active");
      for (let i = 0; i < days; i++) capacity += study ? needOn(study, addDays(date, i)) : 0;
    }
    const perDay = Math.ceil(left / days);
    const pace: Pace = left <= capacity ? "on_pace" : "behind";
    return {
      ...base,
      have,
      need: c.amount,
      pace,
      daysLeft,
      line: `${fmt(have, c.unit)} of ${fmt(c.amount, c.unit)}. ${fmt(left, c.unit)} left over ${plural(days, "day")}: about ${fmt(perDay, c.unit)} a day.${pace === "behind" ? " That is more than your planned study time, so add extra." : ""}`,
    };
  }
  if (c.metric_key?.startsWith("metric:")) {
    const have = latestMetric(d, c.metric_key.slice(7)) ?? 0;
    const need = c.amount ?? 0;
    return { ...base, have, need, pace: have >= need ? "done" : "on_pace", daysLeft, line: `${fmt(have, c.unit)} now, aim ${fmt(need, c.unit)}${due ? ` by ${due}` : ""}` };
  }
  const hasLog = d.logs.some((l) => l.commitment_id === c.id);
  const finished = c.status === "done" || hasLog;
  const pace: Pace = finished ? "done" : daysLeft != null && daysLeft < 0 ? "behind" : "on_pace";
  return {
    ...base,
    have: finished ? 1 : 0,
    need: 1,
    pace,
    daysLeft,
    line: finished ? "Done" : daysLeft == null ? "Open" : daysLeft < 0 ? `Was due ${due}` : daysLeft === 0 ? "Due today" : `Due in ${plural(daysLeft, "day")}`,
  };
}

export type CatchUp = {
  commitmentId: string;
  title: string;
  behind: number;
  extraPerDay: number;
  days: number;
  stillBehind: number;
  todayNeed: number;
  todayTotal: number;
  line: string;
};

export function catchUp(d: PlanData, date: string): CatchUp[] {
  const out: CatchUp[] = [];
  for (const c of d.commitments) {
    if (c.cadence !== "daily" || c.unit !== "min" || !c.must_hit || !isLive(c, date)) continue;
    let behind = 0;
    for (let i = 1; i <= 7; i++) {
      const day = addDays(date, -i);
      if (day < c.start_date) break;
      behind += needOn(c, day) - valueIn(d, c, day, day);
    }
    behind = Math.max(0, Math.round(behind));
    const todayNeed = needOn(c, date);
    if (behind === 0) {
      out.push({ commitmentId: c.id, title: c.title, behind: 0, extraPerDay: 0, days: 0, stillBehind: 0, todayNeed, todayTotal: todayNeed, line: `${c.title}: on track. Today is ${fmt(todayNeed, "min")}.` });
      continue;
    }
    const days = Math.min(CATCHUP_MAX_DAYS, Math.max(CATCHUP_MIN_DAYS, Math.ceil(behind / CATCHUP_CAP_MIN)));
    const extra = Math.min(CATCHUP_CAP_MIN, Math.ceil(behind / days));
    const still = Math.max(0, behind - extra * days);
    const todayDone = valueIn(d, c, date, date);
    const todayTotal = todayNeed + extra;
    out.push({
      commitmentId: c.id,
      title: c.title,
      behind,
      extraPerDay: extra,
      days,
      stillBehind: still,
      todayNeed,
      todayTotal,
      line: `${c.title}: ${fmt(behind, "min")} behind over the last 7 days. Add ${extra} min a day for ${days} days (today ${fmt(todayTotal, "min")}, ${fmt(todayDone, "min")} done).${still > 0 ? ` That still leaves ${fmt(still, "min")} behind, so log extra when you can.` : ""}`,
    });
  }
  return out;
}

export function weekItems(d: PlanData, date: string): Item[] {
  return d.commitments.filter((c) => isLive(c, date) && !(c.cadence === "once" && c.due_date && daysBetween(date, c.due_date) > 28)).map((c) => itemFor(d, c, date));
}

export type MonthLine = { id: string; title: string; must_hit: boolean; kind: string; ratio: number | null; hit: boolean | null; detail: string };

export type MonthReport = {
  year: number;
  month: number;
  lines: MonthLine[];
  nonNegotiable: number | null;
  targets: number | null;
  score: number | null;
  rating: "Hit" | "Partly" | "Missed" | null;
  tolerance: number;
  weeks: number;
};

export const ratingFor = (score: number | null) => (score == null ? null : score >= 80 ? "Hit" : score >= 60 ? "Partly" : "Missed");

export function monthReport(d: PlanData, year: number, month: number): MonthReport {
  const [first, last] = monthRange(year, month);
  const tolerance = d.tolerance.get(`${year}-${month}`) ?? 80;
  const asOf = d.today < last ? d.today : last;
  const lines: MonthLine[] = [];
  let weeks = 0;
  for (const c of d.commitments) {
    if (c.status === "dropped" || c.status === "paused") continue;
    if (c.start_date > last || (c.end_date && c.end_date < first)) continue;
    if (c.cadence === "weekly") {
      if (c.amount == null) continue;
      const results: boolean[] = [];
      let ws = weekStart(first) < first ? addDays(weekStart(first), 7) : weekStart(first);
      for (; addDays(ws, 6) <= last; ws = addDays(ws, 7)) {
        if (ws < c.start_date || (c.end_date && addDays(ws, 6) > c.end_date) || addDays(ws, 6) > asOf) continue;
        results.push(valueIn(d, c, ws, addDays(ws, 6)) >= (c.amount ?? 0));
      }
      weeks = Math.max(weeks, results.length);
      if (!results.length) continue;
      const hits = results.filter(Boolean).length;
      const ratio = hits / results.length;
      lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "weekly", ratio, hit: ratio * 100 >= tolerance, detail: `${hits} of ${results.length} full weeks met (${c.amount} ${c.unit ?? ""})`.replace("  ", " ") });
    } else if (c.cadence === "daily") {
      const from = c.start_date > first ? c.start_date : first;
      const to = c.end_date && c.end_date < asOf ? c.end_date : asOf;
      let total = 0;
      let hits = 0;
      for (let day = from; day <= to; day = addDays(day, 1)) {
        total += 1;
        if (valueIn(d, c, day, day) >= needOn(c, day)) hits += 1;
      }
      if (!total) continue;
      const ratio = hits / total;
      lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "daily", ratio, hit: ratio * 100 >= tolerance, detail: `${hits} of ${total} days hit` });
    } else if (c.cadence === "monthly") {
      const have = valueIn(d, c, first, last);
      const ratio = Math.min(1, have / Math.max(1, c.amount ?? 1));
      lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "monthly", ratio, hit: ratio >= 1, detail: `${have} of ${c.amount ?? 0}` });
    } else if (c.cadence === "once") {
      const due = c.due_date;
      if (!due || due < first || due > last) continue;
      if (c.metric_key?.startsWith("metric:")) {
        const have = latestMetric(d, c.metric_key.slice(7), year, month);
        if (have == null) {
          lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "target", ratio: null, hit: null, detail: "Not reported yet" });
        } else {
          const ratio = Math.min(1, have / Math.max(1, c.amount ?? 1));
          lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "target", ratio, hit: ratio >= 1, detail: `${have.toLocaleString("en-IN")} of ${(c.amount ?? 0).toLocaleString("en-IN")} ${c.unit ?? ""}`.trim() });
        }
      } else {
        const it = itemFor(d, c, asOf);
        const finished = it.pace === "done";
        if (!finished && due > asOf) {
          lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "once", ratio: null, hit: null, detail: `Due ${due}` });
        } else {
          lines.push({ id: c.id, title: c.title, must_hit: c.must_hit, kind: "once", ratio: finished ? 1 : it.need ? Math.min(1, it.have / it.need) * 0.5 : 0, hit: finished, detail: finished ? "Done" : `Not done (due ${due})` });
        }
      }
    }
  }
  const avg = (xs: MonthLine[]) => {
    const r = xs.filter((l) => l.ratio != null);
    return r.length ? (r.reduce((s, l) => s + (l.ratio as number), 0) / r.length) * 100 : null;
  };
  const nonNegotiable = avg(lines.filter((l) => l.must_hit));
  const targets = avg(lines.filter((l) => !l.must_hit));
  let score: number | null;
  if (nonNegotiable != null && targets != null) score = nonNegotiable * 0.6 + targets * 0.4;
  else score = nonNegotiable ?? targets;
  const rounded = score == null ? null : Math.round(score);
  return { year, month, lines, nonNegotiable: nonNegotiable == null ? null : Math.round(nonNegotiable), targets: targets == null ? null : Math.round(targets), score: rounded, rating: ratingFor(rounded), tolerance, weeks };
}

export async function stakeFor(ctx: Ctx, year: number, month: number): Promise<{ active: boolean; reason: string }> {
  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const { data } = await ctx.db.from("monthly_review").select("rating, stake_triggered, month, year").eq("user_id", ctx.userId).eq("year", prev.y).eq("month", prev.m).maybeSingle();
  const review = data as { rating: string | null; stake_triggered: boolean } | null;
  if (!review) return { active: false, reason: "No stake. It starts only if a month is missed at its review." };
  if (review.stake_triggered) return { active: true, reason: `Last month was rated ${review.rating}. This whole month: no biryani and no chai.` };
  return { active: false, reason: `Last month was rated ${review.rating}. No stake this month.` };
}
