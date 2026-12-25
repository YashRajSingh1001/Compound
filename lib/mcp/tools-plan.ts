import "server-only";

import { z } from "zod";
import { daysBetween, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { check, type Ctx } from "../v2/load";
import { catchUp, itemFor, loadPlanData, monthReport, ratingFor, stakeFor, weekItems, type Commitment } from "../v2/plan";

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
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const slug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "item";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PACE_MARK: Record<string, string> = { done: "done", ahead: "ahead", on_pace: "on pace", behind: "behind", upcoming: "later" };

async function findCommitment(ctx: Ctx, idOrTitle: string): Promise<{ c?: Commitment; error?: string }> {
  const rows = check(await ctx.db.from("commitment").select("*").eq("user_id", ctx.userId).neq("status", "dropped")) as Commitment[];
  const exact = rows.find((r) => r.id === idOrTitle);
  if (exact) return { c: exact };
  const needle = idOrTitle.toLowerCase();
  const hits = rows.filter((r) => r.title.toLowerCase().includes(needle) || r.id.includes(slug(idOrTitle)));
  if (hits.length === 1) return { c: hits[0] };
  if (hits.length === 0) return { error: `No commitment matches "${idOrTitle}". Use list_commitments to see them.` };
  return { error: `More than one matches "${idOrTitle}": ${hits.map((h) => `${h.title} [${h.id}]`).join("; ")}. Say which one.` };
}

export function registerPlanTools(server: McpServer) {
  server.registerTool(
    "get_week_plan",
    {
      title: "This week and what I owe",
      description:
        "Yash's live plan for a day: every active commitment with progress, whether he is behind or on pace, and the catch-up amount for study (extra minutes a day, capped at 30, spread over 3 to 5 days). Call this first when he says how his day looks or asks what he owes, then tell him plainly, encouragingly and with the real numbers.",
      inputSchema: z.object({ date: isoDate.optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { date?: string }) => {
      const ctx = context();
      const date = args.date ?? ctx.today;
      const d = await loadPlanData(ctx);
      const items = weekItems(d, date);
      const lines = items.map((i) => `- ${i.must_hit ? "[must] " : ""}${i.title}: ${i.line} (${PACE_MARK[i.pace]})`);
      const cu = catchUp(d, date).map((c) => `- ${c.line}`);
      return text([`Plan for ${date}`, "", ...(cu.length ? ["Catch-up", ...cu, ""] : []), "Commitments", ...lines].join("\n"));
    },
  );

  server.registerTool(
    "list_commitments",
    {
      title: "List commitments",
      description: "List every commitment with its id, rhythm, amount, dates and status (active, paused, dropped, done).",
      inputSchema: z.object({ include_dropped: z.boolean().optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { include_dropped?: boolean }) => {
      const ctx = context();
      let q = ctx.db.from("commitment").select("*").eq("user_id", ctx.userId).order("sort_order").order("created_at");
      if (!args.include_dropped) q = q.neq("status", "dropped");
      const rows = check(await q) as Commitment[];
      return text(
        rows
          .map(
            (c) =>
              `[${c.id}] ${c.title} | ${c.cadence}${c.amount != null ? ` ${c.amount}${c.amount_weekend != null ? `/${c.amount_weekend}` : ""} ${c.unit ?? ""}` : ""} | ${c.start_date}${c.due_date ? ` -> due ${c.due_date}` : c.end_date ? ` -> ${c.end_date}` : ""} | ${c.status}${c.must_hit ? " | must-hit" : ""}`,
          )
          .join("\n") || "No commitments yet.",
      );
    },
  );

  server.registerTool(
    "add_commitment",
    {
      title: "Add a commitment",
      description:
        "Add a target to Yash's plan. cadence: daily, weekly, monthly or once (a deadline). amount is the target per period (or the total for a once item); amount_weekend overrides it on Saturdays and Sundays for daily items. unit: min, count, pages, % and so on. must_hit marks a non-negotiable. metric_key links it to data Loop already has: study_minutes, gym_days, run_days, reels, journal_days, vocab_days, checkin_days; leave it empty for things Yash logs by telling you.",
      inputSchema: z.object({
        title: z.string().min(2).max(120),
        cadence: z.enum(["daily", "weekly", "monthly", "once"]),
        amount: z.number().positive().optional(),
        amount_weekend: z.number().positive().optional(),
        unit: z.string().max(20).optional(),
        must_hit: z.boolean().optional(),
        start_date: isoDate.optional(),
        end_date: isoDate.optional(),
        due_date: isoDate.optional(),
        metric_key: z.string().max(40).optional(),
        pillar_id: z.string().max(40).optional(),
        note: z.string().max(500).optional(),
      }),
    },
    async (args: {
      title: string;
      cadence: "daily" | "weekly" | "monthly" | "once";
      amount?: number;
      amount_weekend?: number;
      unit?: string;
      must_hit?: boolean;
      start_date?: string;
      end_date?: string;
      due_date?: string;
      metric_key?: string;
      pillar_id?: string;
      note?: string;
    }) => {
      const ctx = context();
      const id = `${slug(args.title)}-${ctx.today.replace(/-/g, "").slice(2)}`;
      const { error } = await ctx.db.from("commitment").insert({
        user_id: ctx.userId,
        id,
        title: args.title,
        cadence: args.cadence,
        amount: args.amount ?? null,
        amount_weekend: args.amount_weekend ?? null,
        unit: args.unit ?? null,
        must_hit: args.must_hit ?? false,
        start_date: args.start_date ?? ctx.today,
        end_date: args.end_date ?? null,
        due_date: args.due_date ?? null,
        metric_key: args.metric_key ?? null,
        pillar_id: args.pillar_id ?? null,
        note: args.note ?? null,
      });
      if (error) return fail(error.message);
      return text(`Added "${args.title}" [${id}], ${args.cadence}${args.amount != null ? `, ${args.amount} ${args.unit ?? ""}` : ""}.`);
    },
  );

  server.registerTool(
    "update_commitment",
    {
      title: "Change, pause, resume or drop a commitment",
      description:
        "Change a commitment by id or by a bit of its title. status: active, paused, dropped or done. A paused commitment stops counting and can be resumed later. You can also change the amount, weekend amount, dates, unit or must_hit. Confirm with Yash before dropping.",
      inputSchema: z.object({
        commitment: z.string().min(1),
        status: z.enum(["active", "paused", "dropped", "done"]).optional(),
        title: z.string().max(120).optional(),
        amount: z.number().positive().optional(),
        amount_weekend: z.number().positive().optional(),
        unit: z.string().max(20).optional(),
        must_hit: z.boolean().optional(),
        start_date: isoDate.optional(),
        end_date: isoDate.optional(),
        due_date: isoDate.optional(),
        note: z.string().max(500).optional(),
      }),
    },
    async (args: { commitment: string } & Partial<Omit<Commitment, "id">>) => {
      const ctx = context();
      const found = await findCommitment(ctx, args.commitment);
      if (!found.c) return fail(found.error ?? "Not found");
      const { commitment: _ignored, ...patch } = args;
      void _ignored;
      const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      if (!Object.keys(clean).length) return fail("Nothing to change.");
      const { error } = await ctx.db.from("commitment").update(clean).eq("user_id", ctx.userId).eq("id", found.c.id);
      if (error) return fail(error.message);
      return text(`Updated "${found.c.title}": ${Object.entries(clean).map(([k, v]) => `${k} = ${v}`).join(", ")}.`);
    },
  );

  server.registerTool(
    "log_commitment",
    {
      title: "Log progress on a commitment",
      description:
        "Add progress to a commitment that Loop can't count by itself (applications sent, papers read, pages, minutes of ukulele, Substack articles, a finished resume). commitment is its id or part of its title. value defaults to 1. date defaults to today. Study, gym, runs and reels are counted automatically from the normal logs, so do not log those here.",
      inputSchema: z.object({ commitment: z.string().min(1), value: z.number().optional(), date: isoDate.optional(), note: z.string().max(300).optional() }),
    },
    async (args: { commitment: string; value?: number; date?: string; note?: string }) => {
      const ctx = context();
      const found = await findCommitment(ctx, args.commitment);
      if (!found.c) return fail(found.error ?? "Not found");
      const date = args.date ?? ctx.today;
      const { error } = await ctx.db.from("commitment_log").insert({ user_id: ctx.userId, commitment_id: found.c.id, log_date: date, value: args.value ?? 1, note: args.note ?? null });
      if (error) return fail(error.message);
      const d = await loadPlanData(ctx);
      const c = d.commitments.find((x) => x.id === found.c?.id);
      return text(`Logged ${args.value ?? 1} for "${found.c.title}" on ${date}.${c ? ` Now: ${itemFor(d, c, ctx.today).line}` : ""}`);
    },
  );

  server.registerTool(
    "get_plan",
    {
      title: "Get a year's plan",
      description: "The year's centre goal, the 8 pillars with their actions and status, and the monthly sprints. Defaults to the current year.",
      inputSchema: z.object({ year: z.number().int().optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { year?: number }) => {
      const ctx = context();
      const year = args.year ?? Number(ctx.today.slice(0, 4));
      const [py, pillars, actions, months] = await Promise.all([
        ctx.db.from("plan_year").select("*").eq("user_id", ctx.userId).eq("year", year).maybeSingle(),
        ctx.db.from("plan_pillar").select("*").eq("user_id", ctx.userId).eq("year", year).order("position"),
        ctx.db.from("plan_action").select("*").eq("user_id", ctx.userId).order("position"),
        ctx.db.from("plan_month").select("*").eq("user_id", ctx.userId).eq("year", year).order("month"),
      ]);
      const plan = check(py) as { centre_goal: string } | null;
      if (!plan) return fail(`No plan for ${year}.`);
      const acts = check(actions) as { pillar_id: string; id: string; text: string; due_date: string | null; status: string }[];
      const out = [`Centre goal ${year}: ${plan.centre_goal}`, ""];
      for (const p of check(pillars) as { id: string; position: number; name: string }[]) {
        out.push(`${p.position}. ${p.name}`);
        for (const a of acts.filter((x) => x.pillar_id === p.id)) out.push(`   - [${a.id}] ${a.text}${a.due_date ? ` (by ${a.due_date})` : ""} [${a.status}]`);
      }
      out.push("", "Months");
      for (const m of check(months) as { month: number; theme: string | null; review_date: string | null }[]) out.push(`${MONTHS[m.month - 1]}: ${m.theme ?? ""}${m.review_date ? ` (review ${m.review_date})` : ""}`);
      return text(out.join("\n"));
    },
  );

  server.registerTool(
    "add_plan_action",
    {
      title: "Add an action under a pillar",
      description: "Add an action to one of the year's pillars. pillar is the pillar number (1 to 8) or part of its name.",
      inputSchema: z.object({ pillar: z.string(), text: z.string().min(3).max(300), due_date: isoDate.optional(), recurrence: z.string().max(60).optional(), year: z.number().int().optional() }),
    },
    async (args: { pillar: string; text: string; due_date?: string; recurrence?: string; year?: number }) => {
      const ctx = context();
      const year = args.year ?? Number(ctx.today.slice(0, 4));
      const pillars = check(await ctx.db.from("plan_pillar").select("*").eq("user_id", ctx.userId).eq("year", year)) as { id: string; position: number; name: string }[];
      const p = pillars.find((x) => String(x.position) === args.pillar.trim()) ?? pillars.find((x) => x.name.toLowerCase().includes(args.pillar.toLowerCase()));
      if (!p) return fail(`No pillar matches "${args.pillar}".`);
      const count = check(await ctx.db.from("plan_action").select("id").eq("user_id", ctx.userId).eq("pillar_id", p.id)) as { id: string }[];
      const id = `${p.id}-a${count.length + 1}-${ctx.today.replace(/-/g, "").slice(4)}`;
      const { error } = await ctx.db.from("plan_action").insert({ user_id: ctx.userId, id, pillar_id: p.id, position: count.length + 1, text: args.text, due_date: args.due_date ?? null, recurrence: args.recurrence ?? null });
      if (error) return fail(error.message);
      return text(`Added to ${p.name}: ${args.text} [${id}]`);
    },
  );

  server.registerTool(
    "update_plan_action",
    {
      title: "Change a plan action",
      description: "Change an action's status (not_started, on_track, done, dropped), text, due date or note. Use the [id] shown by get_plan.",
      inputSchema: z.object({
        id: z.string(),
        status: z.enum(["not_started", "on_track", "done", "dropped"]).optional(),
        text: z.string().max(300).optional(),
        due_date: isoDate.optional(),
        note: z.string().max(500).optional(),
      }),
    },
    async (args: { id: string; status?: string; text?: string; due_date?: string; note?: string }) => {
      const ctx = context();
      const { id, ...patch } = args;
      const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      if (!Object.keys(clean).length) return fail("Nothing to change.");
      const { data, error } = await ctx.db.from("plan_action").update(clean).eq("user_id", ctx.userId).eq("id", id).select("id");
      if (error) return fail(error.message);
      if (!data?.length) return fail(`No action with id ${id}.`);
      return text(`Updated ${id}.`);
    },
  );

  server.registerTool(
    "get_month",
    {
      title: "Get a month: theme, items, score, stake",
      description: "The month's theme, every commitment judged for that month (weeks hit, days hit, deadlines), the score so far, the rating label and the stake status. Defaults to the current month.",
      inputSchema: z.object({ year: z.number().int().optional(), month: z.number().int().min(1).max(12).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { year?: number; month?: number }) => {
      const ctx = context();
      const year = args.year ?? Number(ctx.today.slice(0, 4));
      const month = args.month ?? Number(ctx.today.slice(5, 7));
      const d = await loadPlanData(ctx);
      const r = monthReport(d, year, month);
      const stake = await stakeFor(ctx, year, month);
      const meta = check(await ctx.db.from("plan_month").select("*").eq("user_id", ctx.userId).eq("year", year).eq("month", month).maybeSingle()) as { theme: string | null; review_date: string | null } | null;
      const out = [
        `${MONTHS[month - 1]} ${year}${meta?.theme ? `: ${meta.theme}` : ""}${meta?.review_date ? ` (review ${meta.review_date})` : ""}`,
        `Score so far: ${r.score ?? "n/a"} (${r.rating ?? "no data yet"}). Non-negotiables ${r.nonNegotiable ?? "n/a"}, the rest ${r.targets ?? "n/a"}. Formula: 60% must-hit items + 40% everything else. Hit is 80 or more, Partly 60 to 79, Missed under 60. A weekly or daily item counts as met at ${r.tolerance}% or better.`,
        `Stake: ${stake.active ? "ACTIVE. " : ""}${stake.reason}`,
        "",
        ...r.lines.map((l) => `- ${l.must_hit ? "[must] " : ""}${l.title}: ${l.detail}${l.hit == null ? "" : l.hit ? " (met)" : " (missed)"}`),
      ];
      return text(out.join("\n"));
    },
  );

  server.registerTool(
    "get_stake_status",
    { title: "Stake status", description: "Whether this month carries the stake (no biryani, no chai) and why.", inputSchema: z.object({}), annotations: { readOnlyHint: true } },
    async () => {
      const ctx = context();
      const s = await stakeFor(ctx, Number(ctx.today.slice(0, 4)), Number(ctx.today.slice(5, 7)));
      return text(`${s.active ? "Stake ACTIVE. " : "No stake. "}${s.reason}`);
    },
  );

  server.registerTool(
    "record_monthly_review",
    {
      title: "Record the month-end review",
      description:
        "Save the month-end review. Ask Yash for each missing number first, then pass metrics (key, value, optional unit), for example followers_yashraj, followers_almost_adults, mf_value, stocks_value, dad_managed_value, bank_balance, fund_balance, applications_total, applications_abroad, books_read, substack_articles, lift_bicep_curl, lift_bench, lift_squat, lift_deadlift, time_10k, freelance_received, monthly_income, monthly_spend. It computes the score, the rating and the stake for next month and returns them: read all of it back to Yash, including what was missed, and suggest changes to next month's items. It refuses to overwrite a locked review. Pass lock: true only when Yash says to lock it.",
      inputSchema: z.object({
        year: z.number().int(),
        month: z.number().int().min(1).max(12),
        metrics: z.array(z.object({ key: z.string().min(2).max(40), value: z.number().optional(), text: z.string().max(200).optional(), unit: z.string().max(20).optional() })).max(60).optional(),
        reflection: z.string().max(4000).optional(),
        held_on: isoDate.optional(),
        lock: z.boolean().optional(),
      }),
    },
    async (args: { year: number; month: number; metrics?: { key: string; value?: number; text?: string; unit?: string }[]; reflection?: string; held_on?: string; lock?: boolean }) => {
      const ctx = context();
      const existing = check(await ctx.db.from("monthly_review").select("locked, held_on").eq("user_id", ctx.userId).eq("year", args.year).eq("month", args.month).maybeSingle()) as { locked: boolean; held_on: string | null } | null;
      if (existing?.locked) return fail("That review is locked. Yash must say so before it is changed.");
      if (existing?.held_on && daysBetween(existing.held_on, ctx.today) > 7) return fail("That review is more than 7 days old, so it is read-only now.");
      const heldOn = args.held_on ?? existing?.held_on ?? ctx.today;
      for (const m of args.metrics ?? []) {
        await ctx.db.from("review_metric").delete().eq("user_id", ctx.userId).eq("year", args.year).eq("month", args.month).eq("key", m.key);
        const { error } = await ctx.db.from("review_metric").insert({ user_id: ctx.userId, year: args.year, month: args.month, key: m.key, value_number: m.value ?? null, value_text: m.text ?? null, unit: m.unit ?? null, measured_on: heldOn });
        if (error) return fail(error.message);
      }
      const d = await loadPlanData(ctx);
      const r = monthReport({ ...d, today: heldOn > ctx.today ? ctx.today : d.today }, args.year, args.month);
      const rating = ratingFor(r.score);
      const triggered = rating === "Missed";
      const { error } = await ctx.db.from("monthly_review").upsert({
        user_id: ctx.userId,
        year: args.year,
        month: args.month,
        held_on: heldOn,
        rating,
        score: r.score,
        stake_triggered: triggered,
        reflection: args.reflection ?? null,
        locked: args.lock ?? false,
        details: r.lines,
      });
      if (error) return fail(error.message);
      const next = args.month === 12 ? { y: args.year + 1, m: 1 } : { y: args.year, m: args.month + 1 };
      await ctx.db.from("stake_state").upsert({
        user_id: ctx.userId,
        year: next.y,
        month: next.m,
        active: triggered,
        rule: "No biryani and no chai for the whole month",
        reason: triggered ? `${MONTHS[args.month - 1]} was rated Missed (${r.score}).` : `${MONTHS[args.month - 1]} was rated ${rating}.`,
      });
      const missed = r.lines.filter((l) => l.hit === false).map((l) => `${l.title} (${l.detail})`);
      return text(
        [
          `${MONTHS[args.month - 1]} ${args.year}: score ${r.score ?? "n/a"}, rated ${rating ?? "no data"}.`,
          `Non-negotiables ${r.nonNegotiable ?? "n/a"} (60%), everything else ${r.targets ?? "n/a"} (40%).`,
          missed.length ? `Missed: ${missed.join("; ")}.` : "Nothing missed.",
          triggered ? `Stake: ${MONTHS[next.m - 1]} carries it, no biryani and no chai.` : "Stake: none for next month.",
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "get_reviews",
    {
      title: "Get past reviews",
      description: "List month-end reviews with score, rating and reflection, and the metrics reported. Filter by year and month if wanted.",
      inputSchema: z.object({ year: z.number().int().optional(), month: z.number().int().min(1).max(12).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { year?: number; month?: number }) => {
      const ctx = context();
      let q = ctx.db.from("monthly_review").select("*").eq("user_id", ctx.userId).order("year").order("month");
      if (args.year) q = q.eq("year", args.year);
      if (args.month) q = q.eq("month", args.month);
      const reviews = check(await q) as { year: number; month: number; rating: string | null; score: number | null; reflection: string | null; locked: boolean }[];
      if (!reviews.length) return text("No reviews yet.");
      const metrics = check(await ctx.db.from("review_metric").select("*").eq("user_id", ctx.userId)) as { year: number; month: number; key: string; value_number: number | null; value_text: string | null; unit: string | null }[];
      return text(
        reviews
          .map((r) => {
            const m = metrics.filter((x) => x.year === r.year && x.month === r.month).map((x) => `${x.key}=${x.value_number ?? x.value_text}${x.unit ? ` ${x.unit}` : ""}`);
            return `${MONTHS[r.month - 1]} ${r.year}: ${r.score ?? "n/a"} ${r.rating ?? ""}${r.locked ? " (locked)" : ""}\n  ${m.join(", ") || "no metrics"}\n  ${r.reflection ?? ""}`;
          })
          .join("\n"),
      );
    },
  );

  server.registerTool(
    "compare_reviews",
    {
      title: "Compare two months",
      description: "Compare the reported numbers of two months, for example a 2027 3 against 2027 2.",
      inputSchema: z.object({ a_year: z.number().int(), a_month: z.number().int().min(1).max(12), b_year: z.number().int(), b_month: z.number().int().min(1).max(12) }),
      annotations: { readOnlyHint: true },
    },
    async (args: { a_year: number; a_month: number; b_year: number; b_month: number }) => {
      const ctx = context();
      const rows = check(await ctx.db.from("review_metric").select("*").eq("user_id", ctx.userId)) as { year: number; month: number; key: string; value_number: number | null }[];
      const at = (y: number, m: number) => new Map(rows.filter((r) => r.year === y && r.month === m).map((r) => [r.key, r.value_number]));
      const a = at(args.a_year, args.a_month);
      const b = at(args.b_year, args.b_month);
      const keys = [...new Set([...a.keys(), ...b.keys()])];
      if (!keys.length) return text("No metrics in either month.");
      return text(
        keys
          .map((k) => {
            const x = a.get(k);
            const y = b.get(k);
            const diff = x != null && y != null ? ` (${y - x >= 0 ? "+" : ""}${Math.round((y - x) * 100) / 100})` : "";
            return `${k}: ${MONTHS[args.a_month - 1]} ${x ?? "n/a"} -> ${MONTHS[args.b_month - 1]} ${y ?? "n/a"}${diff}`;
          })
          .join("\n"),
      );
    },
  );

  server.registerTool(
    "list_years",
    { title: "List years", description: "Years that have a plan or a summary.", inputSchema: z.object({}), annotations: { readOnlyHint: true } },
    async () => {
      const ctx = context();
      const [p, s] = await Promise.all([ctx.db.from("plan_year").select("year").eq("user_id", ctx.userId), ctx.db.from("year_summary").select("year, headline").eq("user_id", ctx.userId)]);
      const years = new Set([...(check(p) as { year: number }[]).map((r) => r.year), ...(check(s) as { year: number }[]).map((r) => r.year)]);
      return text([...years].sort().join(", ") || "None yet.");
    },
  );

  server.registerTool(
    "get_year_summary",
    {
      title: "Get a year's summary",
      description: "What was achieved in a year, item by item, with which items Yash has confirmed.",
      inputSchema: z.object({ year: z.number().int() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { year: number }) => {
      const ctx = context();
      const [s, items] = await Promise.all([
        ctx.db.from("year_summary").select("*").eq("user_id", ctx.userId).eq("year", args.year).maybeSingle(),
        ctx.db.from("year_summary_item").select("*").eq("user_id", ctx.userId).eq("year", args.year).order("position"),
      ]);
      const sum = check(s) as { headline: string | null } | null;
      const rows = check(items) as { area: string; text: string; figure: string | null; confirmed: boolean }[];
      if (!sum && !rows.length) return fail(`No summary for ${args.year}.`);
      return text([`${args.year}: ${sum?.headline ?? ""}`, ...rows.map((r) => `- [${r.area}] ${r.text}${r.figure ? ` (${r.figure})` : ""}${r.confirmed ? "" : " [not confirmed]"}`)].join("\n"));
    },
  );

  server.registerTool(
    "set_year_summary",
    {
      title: "Write or edit a year's summary",
      description: "Set the headline and add, change or confirm achievement items for a year. To change an item pass its text to match in replace_text.",
      inputSchema: z.object({
        year: z.number().int(),
        headline: z.string().max(300).optional(),
        add: z.array(z.object({ area: z.string().max(30), text: z.string().max(400), figure: z.string().max(60).optional(), confirmed: z.boolean().optional() })).max(30).optional(),
        replace_text: z.string().max(200).optional(),
        confirm_text: z.string().max(200).optional(),
      }),
    },
    async (args: { year: number; headline?: string; add?: { area: string; text: string; figure?: string; confirmed?: boolean }[]; replace_text?: string; confirm_text?: string }) => {
      const ctx = context();
      if (args.headline !== undefined) await ctx.db.from("year_summary").upsert({ user_id: ctx.userId, year: args.year, headline: args.headline });
      else await ctx.db.from("year_summary").upsert({ user_id: ctx.userId, year: args.year });
      if (args.replace_text && args.add?.length) {
        const rows = check(await ctx.db.from("year_summary_item").select("id, text").eq("user_id", ctx.userId).eq("year", args.year)) as { id: string; text: string }[];
        const hit = rows.find((r) => r.text.toLowerCase().includes(args.replace_text!.toLowerCase()));
        if (!hit) return fail(`No item contains "${args.replace_text}".`);
        const a = args.add[0];
        await ctx.db.from("year_summary_item").update({ area: a.area, text: a.text, figure: a.figure ?? null, confirmed: a.confirmed ?? false }).eq("id", hit.id);
      } else if (args.add?.length) {
        const count = check(await ctx.db.from("year_summary_item").select("id").eq("user_id", ctx.userId).eq("year", args.year)) as { id: string }[];
        await ctx.db.from("year_summary_item").insert(args.add.map((a, i) => ({ user_id: ctx.userId, year: args.year, area: a.area, text: a.text, figure: a.figure ?? null, confirmed: a.confirmed ?? false, position: count.length + i + 1 })));
      }
      if (args.confirm_text) {
        const rows = check(await ctx.db.from("year_summary_item").select("id, text").eq("user_id", ctx.userId).eq("year", args.year)) as { id: string; text: string }[];
        const hit = rows.find((r) => r.text.toLowerCase().includes(args.confirm_text!.toLowerCase()));
        if (!hit) return fail(`No item contains "${args.confirm_text}".`);
        await ctx.db.from("year_summary_item").update({ confirmed: true }).eq("id", hit.id);
      }
      return text(`Saved the ${args.year} summary.`);
    },
  );

}
