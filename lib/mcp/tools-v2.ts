import "server-only";

import { z } from "zod";
import { addDays, formatDay, formatMinutes, isISODate, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { dashboardData } from "../v2/dashboard-data";
import { check, checkinsBetween, dashboardSummary, entriesBetween, loopItems, type Ctx, type DashboardSummary, type Session, type WorkoutSet } from "../v2/load";
import {
  AREAS,
  ENTRY_KINDS,
  RATINGS,
  checkinStreak,
  courseLine,
  goalLine,
  normaliseAccount,
  normaliseArea,
  normaliseKind,
  openLoops,
  paceText,
  weekLines,
  weekRange,
  type Course,
  type CourseSection,
  type Goal,
  type GoalLine,
  type LogEntry,
  type WeeklyTarget,
  vocabDone,
} from "../v2/summary";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

function context(): Ctx {
  const userId = process.env.COMPOUND_USER_ID;
  if (!userId) throw new Error("COMPOUND_USER_ID is not set");
  return { db: createAdminClient(), userId, today: todayIST() };
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

const dateArg = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("YYYY-MM-DD. Defaults to today in India time (the day rolls over at 4 am).");

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "item";

const num = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
const pct = (value: number) => `${Math.round(value * 100)}%`;

function pickOne<T extends { id: string; title: string }>(rows: T[], query: string, what: string): T | string {
  const q = query.trim().toLowerCase();
  const byId = rows.find((r) => r.id.toLowerCase() === q);
  if (byId) return byId;
  const exact = rows.filter((r) => r.title.toLowerCase() === q);
  if (exact.length === 1) return exact[0];
  const partial = rows.filter((r) => r.title.toLowerCase().includes(q));
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) return `"${query}" matches several ${what}s: ${partial.map((r) => `${r.title} (${r.id})`).join("; ")}. Use the id.`;
  return `No ${what} matches "${query}". Open ${what}s: ${rows.map((r) => `${r.title} (${r.id})`).join("; ") || "none"}.`;
}

async function uniqueId(ctx: Ctx, table: string, title: string): Promise<string> {
  const base = slug(title);
  const taken = (check(await ctx.db.from(table).select("id").eq("user_id", ctx.userId).like("id", `${base}%`)) as { id: string }[]).map((r) => r.id);
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function goalText(g: GoalLine): string {
  const bits: string[] = [];
  if (g.kind === "number" && g.target) {
    bits.push(`${Number(g.current ?? 0).toLocaleString("en-IN")}/${Number(g.target).toLocaleString("en-IN")} ${g.unit ?? ""}`.trim());
    if (g.pct !== null) bits.push(pct(g.pct));
  } else if (g.status) bits.push(g.status);
  if (g.daysLeft !== null) bits.push(g.daysLeft >= 0 ? `${g.daysLeft} days left (${formatDay(g.deadline!)})` : `deadline passed ${-g.daysLeft} days ago`);
  if (g.perWeekNeeded) bits.push(`needs +${Math.ceil(g.perWeekNeeded)}/week`);
  return `- ${g.title} [${g.id}]: ${bits.join(" · ")}`;
}

function amount(value: number, measure: string): string {
  return measure === "minutes" ? formatMinutes(value) : num(value);
}

function summaryText(s: DashboardSummary): string {
  const lines: string[] = [];
  const nextDeadline = s.goals.filter((g) => g.daysLeft !== null && g.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!)[0];
  lines.push(
    `${formatDay(s.date)} · today ${s.today ? `checked in (${s.today.rating})` : "NOT checked in yet"} · check-in streak ${s.streak.current} (best ${s.streak.best})` +
      (nextDeadline ? ` · next deadline: ${nextDeadline.title} in ${nextDeadline.daysLeft} days` : ""),
  );
  lines.push("", "Goals:", ...(s.goals.length ? s.goals.map(goalText) : ["- none yet"]));
  lines.push("", `This week (${formatDay(s.week.from)} to ${formatDay(s.week.to)}):`);
  lines.push(
    ...(s.weekly.length
      ? s.weekly.map(
          (w) =>
            `- ${w.label} [${w.key}]: ${amount(w.actual, w.measure)} of ${amount(w.target, w.measure)} · should be ${amount(Math.round(w.expected * 10) / 10, w.measure)} by tonight · ${w.status}` +
            (w.today ? ` · today ${amount(w.today.actual, w.measure)} of ${amount(w.today.need, w.measure)}` : ""),
        )
      : ["- no weekly targets set"]),
  );
  const posted = Object.entries(s.totals.postedByAccount).map(([a, n]) => `${num(n)} on ${a}`);
  lines.push(
    `- Totals: posted ${posted.join(", ") || "nothing"} · recorded ${num(s.totals.recorded)} · study ${formatMinutes(s.totals.studyMinutes)} · workouts ${s.totals.workouts} · runs ${s.totals.runs} (${num(Math.round(s.totals.runKm * 10) / 10)} km) · days logged ${s.totals.daysLogged} · days checked in ${s.totals.daysCheckedIn}`,
  );
  lines.push(
    "",
    "Courses:",
    ...(s.courses.length
      ? s.courses.map(
          (c) =>
            `- ${c.title} [${c.id}]: ${pct(c.pct)}` +
            (c.totalMin ? ` · ${formatMinutes(c.doneMin)} of ${formatMinutes(c.totalMin)}, ${formatMinutes(c.minutesLeft ?? 0)} left` : ` · ${c.sectionsDone}/${c.sections} sections`) +
            (c.current ? ` · next: section ${c.current}` : " · complete"),
        )
      : ["- none"]),
  );
  lines.push("", `Open loops (${s.loops.length}, oldest first; days since last touched):`);
  lines.push(
    ...(s.loops.length
      ? s.loops.slice(0, 15).map((l) => `- ${l.age} d · [${l.kind}] ${l.title} (${l.status}; id ${l.id})${l.next ? ` · next: ${l.next}` : ""}`)
      : ["- nothing open"]),
  );
  if (s.loops.length > 15) lines.push(`- …and ${s.loops.length - 15} more (get_open_loops)`);
  const run = s.lastRun;
  const lift = s.lastStrength;
  lines.push(
    "",
    `Last run: ${run ? `${formatDay(run.date)} · ${num(Number(run.distance_km ?? 0))} km in ${formatMinutes(Number(run.duration_min ?? 0))} · ${paceText(Number(run.duration_min ?? 0), Number(run.distance_km ?? 0))}` : "none logged"}`,
    `Last strength session: ${lift ? `${formatDay(lift.date)}${lift.focus ? ` · ${lift.focus}` : ""}` : "none logged"}`,
    s.followers ? `Followers (@yashraj.decodes): ${s.followers.value.toLocaleString("en-IN")} on ${formatDay(s.followers.date)}` : "Followers: no snapshot yet",
    `Vocab: ${vocabDone(s.vocab) ? "DONE today" : "NOT done today"} · ${s.vocab.today}/${s.vocab.perDay} new words today · ${s.vocab.reviewedToday ? `quizzed ${s.vocab.reviewedToday} today` : "no quiz yet today"} · ${s.vocab.due} due for review · ${s.vocab.accuracy30 === null ? "no quizzes in 30 days" : `${pct(s.vocab.accuracy30)} right over 30 days`} · ${s.vocab.total} words in total`,
  );
  return lines.join("\n");
}

async function weekProgressFor(ctx: Ctx, date: string, entry: { area: string; kind: string; account: string | null }): Promise<string> {
  const week = weekRange(date);
  const [targets, entries, checkins] = await Promise.all([
    ctx.db.from("weekly_targets").select("*").eq("user_id", ctx.userId).eq("active", true),
    entriesBetween(ctx, week.from, week.to),
    checkinsBetween(ctx, week.from, week.to),
  ]);
  const relevant = (check(targets) as WeeklyTarget[]).filter(
    (t) =>
      t.measure !== "checkins" &&
      (!t.area || t.area === entry.area) &&
      (!t.kind || t.kind === entry.kind) &&
      (!t.account || normaliseAccount(t.account) === entry.account),
  );
  if (!relevant.length) return "";
  const lines = weekLines(relevant, entries, checkins.map((c) => c.date), date);
  return "\n" + lines.map((w) => `${w.label} this week: ${amount(w.actual, w.measure)} of ${amount(w.target, w.measure)} (${w.status})`).join("\n");
}

async function setsFor(ctx: Ctx, sessionIds: string[]): Promise<WorkoutSet[]> {
  if (!sessionIds.length) return [];
  return check(
    await ctx.db.from("workout_sets").select("*").eq("user_id", ctx.userId).in("session_id", sessionIds).order("exercise").order("set_n"),
  ) as WorkoutSet[];
}

const weightText = (kg: number | null) => (kg ? ` × ${num(Number(kg))} kg` : "");

function setText(s: WorkoutSet): string {
  if (s.actual_reps !== null) return `${s.actual_reps}${weightText(s.actual_weight_kg ?? s.planned_weight_kg)}`;
  return `(plan ${s.planned_reps ?? "?"}${weightText(s.planned_weight_kg)})`;
}

function sessionText(session: Session, sets: WorkoutSet[]): string {
  const head = `${formatDay(session.date)} · ${session.focus ? `${session.focus} · ` : ""}${session.kind} · ${session.status}`;
  if (session.kind === "run" && session.distance_km) {
    return `${head} · ${num(Number(session.distance_km))} km in ${formatMinutes(Number(session.duration_min ?? 0))} · ${paceText(Number(session.duration_min ?? 0), Number(session.distance_km))}${session.avg_hr ? ` · avg HR ${session.avg_hr}` : ""} [id ${session.id}]`;
  }
  const byExercise = new Map<string, WorkoutSet[]>();
  for (const s of sets.filter((x) => x.session_id === session.id)) byExercise.set(s.exercise, [...(byExercise.get(s.exercise) ?? []), s]);
  const detail = [...byExercise].map(([exercise, list]) => `  ${exercise}: ${list.sort((a, b) => a.set_n - b.set_n).map(setText).join(", ")}`);
  return [`${head}${session.duration_min ? ` · ${formatMinutes(Number(session.duration_min))}` : ""} [id ${session.id}]`, ...detail].join("\n");
}

async function openSession(ctx: Ctx, sessionId?: string): Promise<Session | string> {
  if (sessionId) {
    const found = check(await ctx.db.from("workout_sessions").select("*").eq("user_id", ctx.userId).eq("id", sessionId).maybeSingle()) as Session | null;
    return found ?? `No workout session with id ${sessionId}.`;
  }
  const open = check(
    await ctx.db
      .from("workout_sessions")
      .select("*")
      .eq("user_id", ctx.userId)
      .in("status", ["planned", "in_progress"])
      .lte("date", ctx.today)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1),
  ) as Session[];
  return open[0] ?? "No open workout. Plan one with plan_workout first.";
}

export function registerV2Tools(server: McpServer) {
  server.registerTool(
    "log_activity",
    {
      title: "Log an activity",
      description:
        "Log ONE thing Yash did. Make one call per item: 'posted a reel, recorded 3 videos, skipped gym' is three calls (a skipped plan is a note). area: content, study, work, fitness, writing or life. kind: posted, recorded, studied, workout, run, note or milestone. For content give the account (yashraj.decodes or almost.adults) and n. For course study prefer update_course_progress (it logs the minutes itself); for gym sets use plan_workout, log_set and finish_workout; for runs use record_run.",
      inputSchema: z.object({
        date: dateArg,
        area: z.string().describe(`One of ${AREAS.join(", ")} (gym and running are fitness)`),
        kind: z.string().describe(`One of ${ENTRY_KINDS.join(", ")}`),
        text: z.string().min(1).max(2000).describe("What happened, in one short sentence in his words"),
        account: z.string().max(60).optional().describe('Content account, e.g. "yashraj.decodes" or "almost.adults"'),
        n: z.number().nonnegative().max(1000).optional().describe("How many: reels posted, videos recorded, pages written"),
        minutes: z.number().nonnegative().max(1440).optional().describe("How long it took"),
        course_id: z.string().max(60).optional().describe("Course id from get_dashboard_summary, when the study was for a course"),
      }),
    },
    async (args: { date?: string; area: string; kind: string; text: string; account?: string; n?: number; minutes?: number; course_id?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      if (date > ctx.today) return fail("Can't log a future day.");
      const area = normaliseArea(args.area);
      const kind = normaliseKind(args.kind);
      if (!area) return fail(`Unknown area "${args.area}". Use one of: ${AREAS.join(", ")}.`);
      if (!kind) return fail(`Unknown kind "${args.kind}". Use one of: ${ENTRY_KINDS.join(", ")}.`);
      const account = normaliseAccount(args.account);
      check(
        await ctx.db.from("log_entries").insert({
          user_id: ctx.userId,
          date,
          area,
          kind,
          account,
          n: args.n ?? null,
          minutes: args.minutes ?? null,
          text: args.text.trim(),
          course_id: args.course_id ?? null,
          source: "claude",
        }),
      );
      const progress = await weekProgressFor(ctx, date, { area, kind, account });
      const bits = [args.n !== undefined ? `n ${num(args.n)}` : "", args.minutes ? formatMinutes(args.minutes) : "", account ? `@${account}` : ""].filter(Boolean);
      return text(`Logged for ${formatDay(date)}: [${area}/${kind}] ${args.text.trim()}${bits.length ? ` (${bits.join(", ")})` : ""}${progress}`);
    },
  );

  server.registerTool(
    "checkin_day",
    {
      title: "Check in the day",
      description:
        "Save the day's check-in, one per day (saving again replaces it). rating: Great, Good, Okay or Bad. verdict: your honest take on the day, a roast is fine. summary: a short recap. Log the day's items with log_activity first, then check in.",
      inputSchema: z.object({
        date: dateArg,
        rating: z.enum(RATINGS),
        verdict: z.string().min(1).max(2000),
        summary: z.string().max(2000).optional(),
      }),
    },
    async (args: { date?: string; rating: (typeof RATINGS)[number]; verdict: string; summary?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      if (date > ctx.today) return fail("Can't check in a future day.");
      check(
        await ctx.db
          .from("day_checkins")
          .upsert(
            { user_id: ctx.userId, date, rating: args.rating, verdict: args.verdict.trim(), summary: args.summary?.trim() || null },
            { onConflict: "user_id,date" },
          ),
      );
      const dates = (check(await ctx.db.from("day_checkins").select("date").eq("user_id", ctx.userId).lte("date", ctx.today)) as { date: string }[]).map((d) => d.date);
      const streak = checkinStreak(dates, ctx.today);
      return text(`Checked in ${formatDay(date)} as ${args.rating}. Check-in streak: ${streak.current} (best ${streak.best}).`);
    },
  );

  server.registerTool(
    "get_dashboard_summary",
    {
      title: "Get dashboard summary",
      description:
        "Everything needed to talk to Yash about how he's doing: whether today is checked in, check-in streak, each goal with days left, % done and weekly pace needed, this week vs his weekly targets (gym, runs, study minutes, reels…), courses with % and time left, open loops (things he said he'd do, oldest first, with days since last touched), last run and last strength session, latest follower count. Call this at the start of every check-in conversation, then bring up loops untouched for 2+ days.",
      inputSchema: z.object({ date: dateArg }),
      annotations: { readOnlyHint: true },
    },
    async (args: { date?: string }) => {
      const ctx = context();
      const base = summaryText(await dashboardSummary(ctx, args.date ?? ctx.today));
      const waiting = await ctx.db
        .from("workout_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ctx.userId)
        .eq("source", "fitbit")
        .is("confirmed", null)
        .gte("date", addDays(ctx.today, -14))
        .gte("duration_min", 15);
      const n = waiting.count ?? 0;
      return text(n ? `${base}\n\nWatch workouts waiting for his yes or no: ${n} (call get_unconfirmed_workouts and ask)` : base);
    },
  );

  server.registerTool(
    "get_dashboard_data",
    {
      title: "Get dashboard data (JSON)",
      description:
        "Machine-readable JSON for Yash's Compound dashboard page: summary, 18 weeks of daily activity, 12 weeks of totals, patterns, runs, followers and the last 14 days. For conversation use get_dashboard_summary instead.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => text(JSON.stringify(await dashboardData(context()))),
  );

  server.registerTool(
    "get_day",
    {
      title: "Get a day",
      description: "One day in full: its check-in (rating, verdict, summary), every log entry, and any workouts with their sets.",
      inputSchema: z.object({ date: dateArg }),
      annotations: { readOnlyHint: true },
    },
    async (args: { date?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const [entries, checkins, sessions] = await Promise.all([
        entriesBetween(ctx, date, date),
        checkinsBetween(ctx, date, date),
        ctx.db.from("workout_sessions").select("*").eq("user_id", ctx.userId).eq("date", date).order("created_at"),
      ]);
      const sessionRows = check(sessions) as Session[];
      const sets = await setsFor(ctx, sessionRows.map((s) => s.id));
      const c = checkins[0];
      return text(
        [
          `${formatDay(date)}: ${c ? `${c.rating}. ${c.verdict ?? ""}${c.summary ? `\nSummary: ${c.summary}` : ""}` : "not checked in"}`,
          "",
          "Entries:",
          ...(entries.length ? entries.map(entryText) : ["- none"]),
          ...(sessionRows.length ? ["", "Workouts:", ...sessionRows.map((s) => sessionText(s, sets))] : []),
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "list_log",
    {
      title: "List the log",
      description: "Every log entry and check-in between two dates (inclusive), grouped by day. Use for weekly reviews. Defaults to the last 7 days.",
      inputSchema: z.object({ from: dateArg, to: dateArg }),
      annotations: { readOnlyHint: true },
    },
    async (args: { from?: string; to?: string }) => {
      const ctx = context();
      const to = args.to ?? ctx.today;
      const from = args.from ?? addDays(to, -6);
      if (!isISODate(from) || !isISODate(to) || from > to) return fail("Give from and to as YYYY-MM-DD, from before to.");
      const [entries, checkins] = await Promise.all([entriesBetween(ctx, from, to), checkinsBetween(ctx, from, to)]);
      const days: string[] = [];
      for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
      return text(
        days
          .map((d) => {
            const c = checkins.find((x) => x.date === d);
            const list = entries.filter((e) => e.date === d);
            return [`${formatDay(d)}${c ? ` · ${c.rating}: ${c.verdict ?? ""}` : " · no check-in"}`, ...(list.length ? list.map(entryText) : ["- nothing logged"])].join("\n");
          })
          .join("\n\n"),
      );
    },
  );

  server.registerTool(
    "get_open_loops",
    {
      title: "Get open loops",
      description:
        "Everything Yash said he'd do and hasn't closed: backlog items, reading list, ideas, open to-dos and unfinished planned workouts, with days since each was last touched (oldest first). Nothing leaves this list until he says it's done or dropped. Close or update with update_backlog_item, update_reading_item, update_idea, update_task or finish_workout, using the kind and id shown.",
      inputSchema: z.object({
        min_days: z.number().int().min(0).max(365).optional().describe("Only items untouched for at least this many days"),
        kind: z.enum(["backlog", "reading", "idea", "todo", "workout"]).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: { min_days?: number; kind?: string }) => {
      const ctx = context();
      const loops = openLoops(await loopItems(ctx), ctx.today, args.min_days ?? 0).filter((l) => !args.kind || l.kind === args.kind);
      if (!loops.length) return text("Nothing open with those filters.");
      return text(loops.map((l) => `- ${l.age} d · [${l.kind}] ${l.title} (${l.status}; since ${formatDay(l.since)}; id ${l.id})${l.next ? ` · next: ${l.next}` : ""}`).join("\n"));
    },
  );

  server.registerTool(
    "add_goal",
    {
      title: "Add a goal",
      description: "Add a big goal with a deadline. kind 'number' for a countable goal (followers, kg, km) with current and target; 'milestone' for a yes/no goal with a status.",
      inputSchema: z.object({
        id: z.string().max(48).optional().describe("Short slug; made from the title if omitted"),
        title: z.string().min(1).max(200),
        kind: z.enum(["number", "milestone"]),
        current: z.number().optional(),
        target: z.number().optional(),
        unit: z.string().max(40).optional(),
        deadline: dateArg,
        status: z.string().max(60).optional(),
        note: z.string().max(2000).optional(),
        metric: z.string().max(80).optional().describe("Metric name that keeps current up to date, e.g. followers.yashraj.decodes"),
      }),
    },
    async (args: { id?: string; title: string; kind: "number" | "milestone"; current?: number; target?: number; unit?: string; deadline?: string; status?: string; note?: string; metric?: string }) => {
      const ctx = context();
      const id = args.id ? slug(args.id) : await uniqueId(ctx, "goals", args.title);
      const count = (check(await ctx.db.from("goals").select("id").eq("user_id", ctx.userId)) as { id: string }[]).length;
      const { error } = await ctx.db.from("goals").insert({
        user_id: ctx.userId,
        id,
        title: args.title.trim(),
        kind: args.kind,
        current: args.current ?? null,
        target: args.target ?? null,
        unit: args.unit ?? null,
        deadline: args.deadline ?? null,
        status: args.status ?? null,
        note: args.note ?? null,
        metric: args.metric ?? null,
        sort_order: count + 1,
      });
      if (error) return fail(error.code === "23505" ? `A goal with id "${id}" already exists. Use update_goal.` : error.message);
      return text(`Added goal ${id}: ${args.title.trim()}.`);
    },
  );

  server.registerTool(
    "update_goal",
    {
      title: "Update a goal",
      description: "Change a goal's current value, target, status, deadline, title or note. Goal ids are shown in get_dashboard_summary.",
      inputSchema: z.object({
        id: z.string(),
        current: z.number().optional(),
        target: z.number().optional(),
        status: z.string().max(60).optional(),
        deadline: dateArg,
        title: z.string().max(200).optional(),
        note: z.string().max(2000).optional(),
      }),
    },
    async (args: { id: string; current?: number; target?: number; status?: string; deadline?: string; title?: string; note?: string }) => {
      const ctx = context();
      const goals = check(await ctx.db.from("goals").select("*").eq("user_id", ctx.userId)) as Goal[];
      const goal = pickOne(goals, args.id, "goal");
      if (typeof goal === "string") return fail(goal);
      const patch: Record<string, unknown> = {};
      for (const key of ["current", "target", "status", "deadline", "title", "note"] as const) if (args[key] !== undefined) patch[key] = args[key];
      if (!Object.keys(patch).length) return fail("Nothing to change.");
      check(await ctx.db.from("goals").update(patch).eq("user_id", ctx.userId).eq("id", goal.id));
      return text(`Updated.\n${goalText(goalLine({ ...goal, ...patch } as Goal, ctx.today))}`);
    },
  );

  server.registerTool(
    "record_metric",
    {
      title: "Record a metric",
      description:
        "Record a number at a date, e.g. metric 'followers.yashraj.decodes' value 290. One value per metric per day (recording again replaces it). Goals linked to the metric, like the 5,000 followers goal, update automatically.",
      inputSchema: z.object({
        metric: z.string().min(1).max(80),
        value: z.number(),
        date: dateArg,
        source: z.string().max(80).optional().describe('Where the number came from, e.g. "Instagram profile"'),
      }),
    },
    async (args: { metric: string; value: number; date?: string; source?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const metric = args.metric.trim().toLowerCase();
      check(
        await ctx.db
          .from("metric_snapshots")
          .upsert({ user_id: ctx.userId, metric, value: args.value, date, source: args.source ?? "claude" }, { onConflict: "user_id,metric,date" }),
      );
      const history = check(
        await ctx.db.from("metric_snapshots").select("value, date").eq("user_id", ctx.userId).eq("metric", metric).order("date", { ascending: false }).limit(2),
      ) as { value: number; date: string }[];
      const latest = history[0];
      const previous = history.find((h) => h.date < date);
      const lines = [`${metric} = ${num(args.value)} on ${formatDay(date)}${previous ? ` (${args.value - Number(previous.value) >= 0 ? "+" : ""}${num(args.value - Number(previous.value))} since ${formatDay(previous.date)})` : ""}.`];
      if (latest && latest.date === date) {
        const linked = check(await ctx.db.from("goals").select("*").eq("user_id", ctx.userId).eq("metric", metric)) as Goal[];
        for (const goal of linked) {
          check(await ctx.db.from("goals").update({ current: args.value }).eq("user_id", ctx.userId).eq("id", goal.id));
          lines.push(goalText(goalLine({ ...goal, current: args.value }, ctx.today)));
        }
      }
      return text(lines.join("\n"));
    },
  );

  server.registerTool(
    "add_course",
    {
      title: "Add a course",
      description: "Add a course with its sections (in order) so progress can be tracked by time. duration_min per section is optional when unknown.",
      inputSchema: z.object({
        id: z.string().max(48).optional(),
        title: z.string().min(1).max(200),
        provider: z.string().max(120).optional(),
        goal_id: z.string().max(48).optional(),
        sections: z.array(z.object({ title: z.string().min(1).max(200), duration_min: z.number().int().nonnegative().max(10000).optional() })).min(1).max(60),
      }),
    },
    async (args: { id?: string; title: string; provider?: string; goal_id?: string; sections: { title: string; duration_min?: number }[] }) => {
      const ctx = context();
      const id = args.id ? slug(args.id) : await uniqueId(ctx, "courses", args.title);
      const { error } = await ctx.db.from("courses").insert({ user_id: ctx.userId, id, title: args.title.trim(), provider: args.provider ?? null, goal_id: args.goal_id ?? null });
      if (error) return fail(error.code === "23505" ? `A course with id "${id}" already exists.` : error.message);
      check(
        await ctx.db
          .from("course_sections")
          .insert(args.sections.map((s, i) => ({ user_id: ctx.userId, course_id: id, n: i + 1, title: s.title.trim(), duration_min: s.duration_min ?? 0 }))),
      );
      const total = args.sections.reduce((sum, s) => sum + (s.duration_min ?? 0), 0);
      return text(`Added course ${id}: ${args.title.trim()}, ${args.sections.length} sections${total ? `, ${formatMinutes(total)} in total` : ""}.`);
    },
  );

  server.registerTool(
    "update_course_progress",
    {
      title: "Update course progress",
      description:
        "Record progress on a course section and log the matching study minutes automatically. 'Watched 40 minutes of section 1' → add_min 40. Use done_min to set the section's total watched minutes instead, and status done for sections whose length is unknown (like exam-guide sections). Course ids and the next section are in get_dashboard_summary.",
      inputSchema: z.object({
        course_id: z.string(),
        section_n: z.number().int().min(1).max(200),
        add_min: z.number().int().min(1).max(1440).optional(),
        done_min: z.number().int().min(0).max(10000).optional(),
        status: z.enum(["todo", "doing", "done"]).optional(),
        note: z.string().max(1000).optional(),
        date: dateArg,
      }),
    },
    async (args: { course_id: string; section_n: number; add_min?: number; done_min?: number; status?: "todo" | "doing" | "done"; note?: string; date?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const courses = check(await ctx.db.from("courses").select("*").eq("user_id", ctx.userId)) as Course[];
      const course = pickOne(courses, args.course_id, "course");
      if (typeof course === "string") return fail(course);
      const sections = check(await ctx.db.from("course_sections").select("*").eq("user_id", ctx.userId).eq("course_id", course.id)) as CourseSection[];
      const section = sections.find((s) => s.n === args.section_n);
      if (!section) return fail(`${course.title} has sections 1–${sections.length}.`);
      const before = Number(section.done_min);
      const after = args.done_min ?? before + (args.add_min ?? 0);
      const duration = Number(section.duration_min);
      const status = args.status ?? (duration > 0 && after >= duration ? "done" : after > 0 ? "doing" : section.status);
      const notes = args.note ? [section.notes, `${date}: ${args.note.trim()}`].filter(Boolean).join("\n") : section.notes;
      check(
        await ctx.db
          .from("course_sections")
          .update({ done_min: after, status, notes })
          .eq("user_id", ctx.userId)
          .eq("course_id", course.id)
          .eq("n", section.n),
      );
      const delta = after - before;
      if (delta > 0) {
        check(
          await ctx.db.from("log_entries").insert({
            user_id: ctx.userId,
            date,
            area: "study",
            kind: "studied",
            minutes: delta,
            text: `${course.title}, section ${section.n} (${section.title}): ${formatMinutes(delta)}`,
            course_id: course.id,
            source: "claude",
          }),
        );
      }
      const updated = sections.map((s) => (s.n === section.n ? { ...s, done_min: after, status } : s));
      const line = courseLine(course, updated);
      return text(
        `Section ${section.n} (${section.title}): ${duration ? `${formatMinutes(Math.min(after, duration))} of ${formatMinutes(duration)}` : status}${delta > 0 ? `, logged ${formatMinutes(delta)} of study` : ""}.\n` +
          `${course.title}: ${pct(line.pct)}${line.minutesLeft !== null ? `, ${formatMinutes(line.minutesLeft)} left` : `, ${line.sectionsDone}/${line.sections} sections`}${line.current ? ` · next: section ${line.current}` : " · complete"}`,
      );
    },
  );

  server.registerTool(
    "add_reading_item",
    {
      title: "Add to reading list",
      description: "Add something Yash wants to read or research, with the questions he wants answered.",
      inputSchema: z.object({
        title: z.string().min(1).max(200),
        questions: z.array(z.string().max(300)).max(20).optional(),
        notes: z.string().max(2000).optional(),
        status: z.enum(["to read", "reading"]).optional(),
        added: dateArg.describe("When he first said it; defaults to today"),
      }),
    },
    async (args: { title: string; questions?: string[]; notes?: string; status?: "to read" | "reading"; added?: string }) => {
      const ctx = context();
      const id = await uniqueId(ctx, "reading_items", args.title);
      const added = args.added ?? ctx.today;
      check(
        await ctx.db.from("reading_items").insert({
          user_id: ctx.userId,
          id,
          title: args.title.trim(),
          questions: args.questions ?? [],
          notes: args.notes ?? null,
          status: args.status ?? "to read",
          added,
          updated_at: `${added}T12:00:00Z`,
        }),
      );
      return text(`Added to the reading list: ${args.title.trim()} (id ${id}).`);
    },
  );

  server.registerTool(
    "update_reading_item",
    {
      title: "Update reading item",
      description: "Change a reading item's status (to read, reading, done, dropped), notes or questions. Also call it when he made progress without a status change, so reminders restart from today.",
      inputSchema: z.object({
        id: z.string().describe("Id or title"),
        status: z.enum(["to read", "reading", "done", "dropped"]).optional(),
        notes: z.string().max(4000).optional().describe("Replaces the notes"),
        add_questions: z.array(z.string().max(300)).max(20).optional(),
        title: z.string().max(200).optional(),
      }),
    },
    async (args: { id: string; status?: string; notes?: string; add_questions?: string[]; title?: string }) => {
      const ctx = context();
      const rows = check(await ctx.db.from("reading_items").select("id, title, questions, status").eq("user_id", ctx.userId)) as { id: string; title: string; questions: string[]; status: string }[];
      const item = pickOne(rows, args.id, "reading item");
      if (typeof item === "string") return fail(item);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.status) patch.status = args.status;
      if (args.notes !== undefined) patch.notes = args.notes;
      if (args.title) patch.title = args.title;
      if (args.add_questions?.length) patch.questions = [...item.questions, ...args.add_questions];
      check(await ctx.db.from("reading_items").update(patch).eq("user_id", ctx.userId).eq("id", item.id));
      return text(`Updated "${args.title ?? item.title}"${args.status ? `: now ${args.status}` : ""}.`);
    },
  );

  server.registerTool(
    "add_backlog_item",
    {
      title: "Add a backlog item",
      description: "Add something Yash wants to document, build, ship or get done (bigger than a one-day to-do), with the very next step.",
      inputSchema: z.object({
        title: z.string().min(1).max(200),
        next_step: z.string().max(500).optional(),
        status: z.enum(["to do", "blocked", "doing"]).optional(),
        added: dateArg.describe("When he first said it; defaults to today"),
      }),
    },
    async (args: { title: string; next_step?: string; status?: "to do" | "blocked" | "doing"; added?: string }) => {
      const ctx = context();
      const id = await uniqueId(ctx, "backlog_items", args.title);
      const added = args.added ?? ctx.today;
      check(
        await ctx.db.from("backlog_items").insert({
          user_id: ctx.userId,
          id,
          title: args.title.trim(),
          next_step: args.next_step ?? null,
          status: args.status ?? "to do",
          added,
          updated_at: `${added}T12:00:00Z`,
        }),
      );
      return text(`Added to the backlog: ${args.title.trim()} (id ${id}).`);
    },
  );

  server.registerTool(
    "update_backlog_item",
    {
      title: "Update backlog item",
      description: "Change a backlog item's status (to do, blocked, doing, done, dropped), next step or title. Also call it when he made progress without a status change, so reminders restart from today.",
      inputSchema: z.object({
        id: z.string().describe("Id or title"),
        status: z.enum(["to do", "blocked", "doing", "done", "dropped"]).optional(),
        next_step: z.string().max(500).optional(),
        title: z.string().max(200).optional(),
      }),
    },
    async (args: { id: string; status?: string; next_step?: string; title?: string }) => {
      const ctx = context();
      const rows = check(await ctx.db.from("backlog_items").select("id, title, status").eq("user_id", ctx.userId)) as { id: string; title: string; status: string }[];
      const item = pickOne(rows, args.id, "backlog item");
      if (typeof item === "string") return fail(item);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.status) patch.status = args.status;
      if (args.next_step !== undefined) patch.next_step = args.next_step;
      if (args.title) patch.title = args.title;
      check(await ctx.db.from("backlog_items").update(patch).eq("user_id", ctx.userId).eq("id", item.id));
      return text(`Updated "${args.title ?? item.title}"${args.status ? `: now ${args.status}` : ""}${args.next_step ? ` · next: ${args.next_step}` : ""}.`);
    },
  );

  server.registerTool(
    "update_idea",
    {
      title: "Update an idea",
      description: "Move an idea along: new, exploring, parked (dropped for now) or done. Also call it when he acted on an idea, so reminders restart from today.",
      inputSchema: z.object({
        id: z.string().describe("Id or title"),
        status: z.enum(["new", "exploring", "parked", "done"]).optional(),
        details: z.string().max(4000).optional().describe("Replaces the details"),
      }),
    },
    async (args: { id: string; status?: string; details?: string }) => {
      const ctx = context();
      const rows = check(await ctx.db.from("ideas").select("id, title, status").eq("user_id", ctx.userId)) as { id: string; title: string; status: string }[];
      const idea = pickOne(rows, args.id, "idea");
      if (typeof idea === "string") return fail(idea);
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (args.status) patch.status = args.status;
      if (args.details !== undefined) patch.details = args.details;
      check(await ctx.db.from("ideas").update(patch).eq("user_id", ctx.userId).eq("id", idea.id));
      return text(`Updated idea "${idea.title}"${args.status ? `: now ${args.status}` : ""}.`);
    },
  );

  server.registerTool(
    "update_task",
    {
      title: "Update a to-do",
      description: "Mark a to-do done, skipped (dropped) or back to do. To-do ids are in get_open_loops.",
      inputSchema: z.object({ id: z.string().describe("Id or title"), status: z.enum(["done", "skipped", "todo"]) }),
    },
    async (args: { id: string; status: "done" | "skipped" | "todo" }) => {
      const ctx = context();
      const rows = check(await ctx.db.from("tasks").select("id, title, status").eq("user_id", ctx.userId).is("milestone_id", null)) as { id: string; title: string; status: string }[];
      const task = pickOne(rows, args.id, "to-do");
      if (typeof task === "string") return fail(task);
      const patch =
        args.status === "done"
          ? { status: "done", completed_at: new Date().toISOString(), finished_on: ctx.today }
          : args.status === "skipped"
            ? { status: "skipped", completed_at: null, finished_on: ctx.today }
            : { status: "todo", completed_at: null, finished_on: null };
      check(await ctx.db.from("tasks").update(patch).eq("user_id", ctx.userId).eq("id", task.id));
      return text(`"${task.title}" is now ${args.status === "skipped" ? "dropped" : args.status}.`);
    },
  );

  server.registerTool(
    "set_weekly_target",
    {
      title: "Set a weekly target",
      description:
        "Change or add one of Yash's weekly targets (counted Monday to Sunday). Existing keys are shown in get_dashboard_summary, e.g. gym, runs, study, reels, checkins. To add a new one give key, label, target and how to count it: measure count (entries), n (sum of n), minutes (sum of minutes), days (days with a matching entry) or checkins, filtered by area, kind and account.",
      inputSchema: z.object({
        key: z.string().min(1).max(40),
        target: z.number().nonnegative().optional(),
        label: z.string().max(80).optional(),
        area: z.string().optional(),
        kind: z.string().optional(),
        account: z.string().optional(),
        measure: z.enum(["count", "n", "minutes", "days", "checkins"]).optional(),
        active: z.boolean().optional(),
      }),
    },
    async (args: { key: string; target?: number; label?: string; area?: string; kind?: string; account?: string; measure?: WeeklyTarget["measure"]; active?: boolean }) => {
      const ctx = context();
      const key = slug(args.key);
      const existing = check(await ctx.db.from("weekly_targets").select("*").eq("user_id", ctx.userId).eq("key", key).maybeSingle()) as WeeklyTarget | null;
      const area = args.area ? normaliseArea(args.area) : undefined;
      const kind = args.kind ? normaliseKind(args.kind) : undefined;
      if (args.area && !area) return fail(`Unknown area "${args.area}".`);
      if (args.kind && !kind) return fail(`Unknown kind "${args.kind}".`);
      if (!existing) {
        if (args.target === undefined || !args.label || !args.measure) return fail(`No weekly target "${key}" yet. To add it, give target, label and measure.`);
        const count = (check(await ctx.db.from("weekly_targets").select("key").eq("user_id", ctx.userId)) as unknown[]).length;
        check(
          await ctx.db.from("weekly_targets").insert({
            user_id: ctx.userId,
            key,
            label: args.label,
            target: args.target,
            measure: args.measure,
            area: area ?? null,
            kind: kind ?? null,
            account: normaliseAccount(args.account),
            sort_order: count + 1,
          }),
        );
        return text(`Added weekly target ${args.label}: ${args.target} a week.`);
      }
      const patch: Record<string, unknown> = {};
      if (args.target !== undefined) patch.target = args.target;
      if (args.label) patch.label = args.label;
      if (args.measure) patch.measure = args.measure;
      if (area !== undefined) patch.area = area;
      if (kind !== undefined) patch.kind = kind;
      if (args.account !== undefined) patch.account = normaliseAccount(args.account);
      if (args.active !== undefined) patch.active = args.active;
      if (!Object.keys(patch).length) return fail("Nothing to change.");
      check(await ctx.db.from("weekly_targets").update(patch).eq("user_id", ctx.userId).eq("key", key));
      return text(`${existing.label}: ${args.active === false ? "switched off" : `now ${args.target ?? existing.target} a week`}.`);
    },
  );

  server.registerTool(
    "plan_workout",
    {
      title: "Plan a workout",
      description:
        "Save a workout plan Yash can log against, e.g. today's chest day. For strength give each exercise with sets, reps and weight; call get_workouts first to see what he did last time and progress gently. Returns the session id. The plan stays open (and shows in open loops from tomorrow) until finish_workout marks it done or skipped.",
      inputSchema: z.object({
        date: dateArg,
        kind: z.enum(["strength", "run", "cardio", "mobility", "sport", "other"]).optional().describe("Defaults to strength"),
        focus: z.string().max(60).optional().describe('e.g. "chest", "legs", "push", "easy run"'),
        exercises: z
          .array(
            z.object({
              exercise: z.string().min(1).max(80),
              sets: z.number().int().min(1).max(10),
              reps: z.number().int().min(1).max(100).optional(),
              weight_kg: z.number().nonnegative().max(500).optional(),
            }),
          )
          .max(15)
          .optional(),
        notes: z.string().max(500).optional(),
      }),
    },
    async (args: { date?: string; kind?: Session["kind"]; focus?: string; exercises?: { exercise: string; sets: number; reps?: number; weight_kg?: number }[]; notes?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const session = check(
        await ctx.db
          .from("workout_sessions")
          .insert({ user_id: ctx.userId, date, kind: args.kind ?? "strength", focus: args.focus?.trim() || null, notes: args.notes ?? null, status: "planned", source: "claude" })
          .select("*")
          .single(),
      ) as Session;
      const rows = (args.exercises ?? []).flatMap((e) =>
        Array.from({ length: e.sets }, (_, i) => ({
          user_id: ctx.userId,
          session_id: session.id,
          exercise: e.exercise.trim(),
          set_n: i + 1,
          planned_reps: e.reps ?? null,
          planned_weight_kg: e.weight_kg ?? null,
        })),
      );
      if (rows.length) check(await ctx.db.from("workout_sets").insert(rows));
      const plan = (args.exercises ?? []).map((e) => `- ${e.exercise}: ${e.sets} × ${e.reps ?? "?"}${weightText(e.weight_kg ?? null)}`);
      return text([`Planned ${args.focus ? `${args.focus} ` : ""}${session.kind} for ${formatDay(date)} [id ${session.id}]`, ...plan].join("\n"));
    },
  );

  server.registerTool(
    "log_set",
    {
      title: "Log a set",
      description:
        "Log one set Yash just did, e.g. 'bench, 9 reps at 20 kg'. Fills the next planned set of that exercise in his open workout and reports planned vs done; extra sets or unplanned exercises are added. Defaults to his latest open workout.",
      inputSchema: z.object({
        exercise: z.string().min(1).max(80),
        reps: z.number().int().min(0).max(300),
        weight_kg: z.number().nonnegative().max(500).optional(),
        set_n: z.number().int().min(1).max(20).optional(),
        session_id: z.string().uuid().optional(),
        note: z.string().max(200).optional(),
      }),
    },
    async (args: { exercise: string; reps: number; weight_kg?: number; set_n?: number; session_id?: string; note?: string }) => {
      const ctx = context();
      const found = await openSession(ctx, args.session_id);
      let session: Session;
      if (typeof found === "string") {
        if (args.session_id) return fail(found);
        session = check(
          await ctx.db.from("workout_sessions").insert({ user_id: ctx.userId, date: ctx.today, kind: "strength", status: "in_progress", source: "claude" }).select("*").single(),
        ) as Session;
      } else session = found;
      const sets = await setsFor(ctx, [session.id]);
      const q = args.exercise.trim().toLowerCase();
      const names = [...new Set(sets.map((s) => s.exercise))];
      const name = names.find((n) => n.toLowerCase() === q) ?? names.filter((n) => n.toLowerCase().includes(q) || q.includes(n.toLowerCase()))[0] ?? args.exercise.trim();
      const mine = sets.filter((s) => s.exercise === name).sort((a, b) => a.set_n - b.set_n);
      const target = args.set_n ? mine.find((s) => s.set_n === args.set_n) : mine.find((s) => s.actual_reps === null);
      const lastWeight = [...mine].reverse().find((x) => x.actual_weight_kg !== null)?.actual_weight_kg ?? mine.find((x) => x.planned_weight_kg !== null)?.planned_weight_kg ?? null;
      const weight = args.weight_kg ?? target?.planned_weight_kg ?? lastWeight;
      if (target) {
        check(
          await ctx.db
            .from("workout_sets")
            .update({ actual_reps: args.reps, actual_weight_kg: weight, note: args.note ?? target.note, done_at: new Date().toISOString() })
            .eq("id", target.id),
        );
      } else {
        check(
          await ctx.db.from("workout_sets").insert({
            user_id: ctx.userId,
            session_id: session.id,
            exercise: name,
            set_n: args.set_n ?? (mine.at(-1)?.set_n ?? 0) + 1,
            actual_reps: args.reps,
            actual_weight_kg: weight,
            note: args.note ?? null,
            done_at: new Date().toISOString(),
          }),
        );
      }
      if (session.status === "planned") check(await ctx.db.from("workout_sessions").update({ status: "in_progress" }).eq("id", session.id));
      const setNo = target?.set_n ?? args.set_n ?? (mine.at(-1)?.set_n ?? 0) + 1;
      const planned = target?.planned_reps;
      const diff = planned ? args.reps - planned : null;
      const left = mine.filter((s) => s.actual_reps === null && s.id !== target?.id);
      return text(
        `${name}, set ${setNo}: ${planned ? `planned ${planned}${weightText(target?.planned_weight_kg ?? null)} → ` : ""}did ${args.reps}${weightText(weight)}` +
          (diff !== null ? ` (${diff === 0 ? "on plan" : `${diff > 0 ? "+" : ""}${diff} rep${Math.abs(diff) === 1 ? "" : "s"}`})` : " (unplanned set)") +
          `. ${left.length ? `${left.length} planned set${left.length === 1 ? "" : "s"} of ${name} left.` : `All ${name} sets logged.`}`,
      );
    },
  );

  server.registerTool(
    "finish_workout",
    {
      title: "Finish a workout",
      description:
        "Close Yash's open workout as done (logs it for the week's gym count with a summary of the sets) or skipped. Defaults to his latest open workout. Use when he says he's done, or when he drops a planned session.",
      inputSchema: z.object({
        session_id: z.string().uuid().optional(),
        status: z.enum(["done", "skipped"]).optional().describe("Defaults to done"),
        duration_min: z.number().positive().max(600).optional(),
        notes: z.string().max(500).optional(),
      }),
    },
    async (args: { session_id?: string; status?: "done" | "skipped"; duration_min?: number; notes?: string }) => {
      const ctx = context();
      const found = await openSession(ctx, args.session_id);
      if (typeof found === "string") return fail(found);
      const status = args.status ?? "done";
      const sets = await setsFor(ctx, [found.id]);
      check(
        await ctx.db
          .from("workout_sessions")
          .update({
            status,
            finished_at: new Date().toISOString(),
            duration_min: args.duration_min ?? found.duration_min,
            notes: args.notes ? [found.notes, args.notes].filter(Boolean).join("\n") : found.notes,
          })
          .eq("id", found.id),
      );
      const doneSets = sets.filter((s) => s.actual_reps !== null);
      const missed = sets.filter((s) => s.actual_reps === null);
      const exercises = [...new Set(doneSets.map((s) => s.exercise))];
      const label = `${found.focus ? `${found.focus} ` : ""}${found.kind}`;
      if (status === "done") {
        const summary = `${label}: ${exercises.length} exercises, ${doneSets.length} sets${sets.some((s) => s.planned_reps !== null) ? ` (${sets.filter((s) => s.planned_reps !== null).length} planned)` : ""}`;
        const existing = check(await ctx.db.from("log_entries").select("id").eq("user_id", ctx.userId).eq("session_id", found.id).maybeSingle()) as { id: string } | null;
        const row = {
          date: found.date,
          area: "fitness",
          kind: found.kind === "run" ? "run" : "workout",
          minutes: args.duration_min ?? found.duration_min ?? null,
          text: summary,
          session_id: found.id,
        };
        if (existing) check(await ctx.db.from("log_entries").update(row).eq("id", existing.id));
        else check(await ctx.db.from("log_entries").insert({ ...row, user_id: ctx.userId, source: "claude" }));
      }
      const refreshed = { ...found, status, duration_min: args.duration_min ?? found.duration_min };
      return text(
        `${status === "done" ? "Done" : "Skipped"}: ${label} on ${formatDay(found.date)}.\n${sessionText(refreshed, sets)}` +
          (status === "done" && missed.length ? `\nNot logged: ${missed.map((s) => `${s.exercise} set ${s.set_n}`).join(", ")}.` : ""),
      );
    },
  );

  server.registerTool(
    "get_workouts",
    {
      title: "Get workouts",
      description:
        "Yash's recent workouts with every set (planned vs done) and runs with distance and pace, newest first. Filter by exercise (to see progression before suggesting weights), focus (e.g. chest) or kind. Use before planning a session or giving training feedback.",
      inputSchema: z.object({
        exercise: z.string().max(80).optional(),
        focus: z.string().max(60).optional(),
        kind: z.enum(["strength", "run", "cardio", "mobility", "sport", "other"]).optional(),
        days: z.number().int().min(1).max(365).optional().describe("How far back, default 56"),
        limit: z.number().int().min(1).max(30).optional().describe("Default 10"),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: { exercise?: string; focus?: string; kind?: string; days?: number; limit?: number }) => {
      const ctx = context();
      let query = ctx.db
        .from("workout_sessions")
        .select("*")
        .eq("user_id", ctx.userId)
        .gte("date", addDays(ctx.today, -(args.days ?? 56)))
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(args.limit ?? 10);
      if (args.kind) query = query.eq("kind", args.kind);
      if (args.focus) query = query.ilike("focus", `%${args.focus}%`);
      const sessions = check(await query) as Session[];
      let sets = await setsFor(ctx, sessions.map((s) => s.id));
      if (args.exercise) {
        const q = args.exercise.toLowerCase();
        sets = sets.filter((s) => s.exercise.toLowerCase().includes(q));
      }
      const shown = args.exercise ? sessions.filter((s) => sets.some((x) => x.session_id === s.id)) : sessions;
      if (!shown.length) return text("No workouts found with those filters.");
      return text(shown.map((s) => sessionText(s, sets)).join("\n\n"));
    },
  );

  server.registerTool(
    "record_run",
    {
      title: "Record a run",
      description:
        "Save a run from Strava, Fitbit or what Yash tells you, and get its pace compared with his recent runs. Pass the activity id as external_id with its source so re-syncing never saves the same run twice. Counts toward the week's runs.",
      inputSchema: z.object({
        date: dateArg,
        distance_km: z.number().positive().max(200),
        duration_min: z.number().positive().max(1440).describe("Moving time in minutes"),
        avg_hr: z.number().int().positive().max(250).optional(),
        calories: z.number().int().nonnegative().max(10000).optional(),
        source: z.enum(["strava", "fitbit", "claude"]).optional(),
        external_id: z.string().max(64).optional(),
        notes: z.string().max(500).optional(),
      }),
    },
    async (args: { date?: string; distance_km: number; duration_min: number; avg_hr?: number; calories?: number; source?: "strava" | "fitbit" | "claude"; external_id?: string; notes?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const source = args.source ?? "claude";
      const row = {
        user_id: ctx.userId,
        date,
        kind: "run",
        status: "done",
        source,
        external_id: args.external_id ?? null,
        distance_km: args.distance_km,
        duration_min: args.duration_min,
        avg_hr: args.avg_hr ?? null,
        calories: args.calories ?? null,
        notes: args.notes ?? null,
        finished_at: new Date().toISOString(),
      };
      let session: Session;
      const existing = args.external_id
        ? (check(
            await ctx.db.from("workout_sessions").select("*").eq("user_id", ctx.userId).eq("source", source).eq("external_id", args.external_id).maybeSingle(),
          ) as Session | null)
        : null;
      if (existing) session = check(await ctx.db.from("workout_sessions").update(row).eq("id", existing.id).select("*").single()) as Session;
      else session = check(await ctx.db.from("workout_sessions").insert(row).select("*").single()) as Session;
      const pace = paceText(args.duration_min, args.distance_km);
      const entry = { date, area: "fitness", kind: "run", minutes: args.duration_min, text: `Run: ${num(args.distance_km)} km in ${formatMinutes(args.duration_min)} (${pace})`, session_id: session.id };
      const linked = check(await ctx.db.from("log_entries").select("id").eq("user_id", ctx.userId).eq("session_id", session.id).maybeSingle()) as { id: string } | null;
      if (linked) check(await ctx.db.from("log_entries").update(entry).eq("id", linked.id));
      else check(await ctx.db.from("log_entries").insert({ ...entry, user_id: ctx.userId, source: source === "claude" ? "claude" : source }));
      const recent = check(
        await ctx.db
          .from("workout_sessions")
          .select("date, distance_km, duration_min")
          .eq("user_id", ctx.userId)
          .eq("kind", "run")
          .eq("status", "done")
          .neq("id", session.id)
          .lte("date", date)
          .order("date", { ascending: false })
          .limit(5),
      ) as { date: string; distance_km: number; duration_min: number }[];
      const km = recent.reduce((sum, r) => sum + Number(r.distance_km), 0);
      const mins = recent.reduce((sum, r) => sum + Number(r.duration_min), 0);
      return text(
        `${existing ? "Updated" : "Saved"} run on ${formatDay(date)}: ${num(args.distance_km)} km in ${formatMinutes(args.duration_min)}, ${pace}${args.avg_hr ? `, avg HR ${args.avg_hr}` : ""}.` +
          (recent.length ? `\nLast ${recent.length} runs before it: average ${paceText(mins, km)}, longest ${num(Math.max(...recent.map((r) => Number(r.distance_km))))} km.` : "\nFirst run in Compound."),
      );
    },
  );
}

function entryText(e: LogEntry): string {
  const bits = [e.n !== null ? `n ${num(Number(e.n))}` : "", e.minutes ? formatMinutes(Number(e.minutes)) : "", e.account ? `@${e.account}` : ""].filter(Boolean);
  return `- [${e.area}/${e.kind}] ${e.text}${bits.length ? ` (${bits.join(", ")})` : ""}`;
}
