import "server-only";

import { z } from "zod";
import { addDays, formatDay, formatMinutes, todayIST } from "../dates";
import { paceText } from "../v2/summary";
import { syncHealth } from "../google-health/sync";
import { createAdminClient } from "../supabase/admin";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], ...(isError ? { isError: true } : {}) });

function userId(): string {
  const id = process.env.COMPOUND_USER_ID;
  if (!id) throw new Error("COMPOUND_USER_ID is not set");
  return id;
}

export function registerHealthTools(server: McpServer) {
  server.registerTool(
    "get_health_data",
    {
      title: "Get Google Health data",
      description:
        "Yash's watch data from Google Health, saved daily: steps, distance, active and total calories, heart rate (average, low, high), sleep and weight, for the last N days (default 7), plus recent workouts. Use it for fitness feedback and before planning training. If it is empty or stale, call sync_health.",
      inputSchema: z.object({ days: z.number().int().min(1).max(60).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { days?: number }) => {
      const db = createAdminClient();
      const today = todayIST();
      const from = addDays(today, -((args.days ?? 7) - 1));
      const [daily, sessions] = await Promise.all([
        db.from("health_daily").select("*").eq("user_id", userId()).gte("date", from).lte("date", today).order("date", { ascending: false }),
        db.from("workout_sessions").select("date, kind, focus, duration_min, distance_km, avg_hr, calories").eq("user_id", userId()).eq("source", "fitbit").gte("date", from).order("date", { ascending: false }).limit(20),
      ]);
      if (daily.error) return text(daily.error.message, true);
      if (sessions.error) return text(sessions.error.message, true);
      const rows = (daily.data ?? []) as Record<string, number | string | null>[];
      if (!rows.length) return text("No Google Health data saved yet. Call sync_health, or ask Yash to open /api/google-health/connect once.");
      const n = (v: unknown, d = 0) => (v === null || v === undefined ? "-" : Number(v).toFixed(d));
      const lines = rows.map(
        (r) =>
          `${formatDay(String(r.date))}: steps ${n(r.steps)} · ${r.distance_m === null ? "-" : (Number(r.distance_m) / 1000).toFixed(1)} km · active ${n(r.active_kcal)} kcal · HR ${n(r.hr_avg)} (${n(r.hr_min)}–${n(r.hr_max)}) · sleep ${r.sleep_min === null ? "-" : formatMinutes(Number(r.sleep_min))} · weight ${n(r.weight_kg, 1)} kg`,
      );
      const work = ((sessions.data ?? []) as { date: string; kind: string; focus: string | null; duration_min: number | null; distance_km: number | null; avg_hr: number | null; calories: number | null }[]).map(
        (s) => `${formatDay(s.date)}: ${s.focus ?? s.kind} (${s.kind})${s.duration_min ? ` · ${formatMinutes(Number(s.duration_min))}` : ""}${s.distance_km ? ` · ${Number(s.distance_km).toFixed(1)} km` : ""}${s.avg_hr ? ` · avg HR ${s.avg_hr}` : ""}${s.calories ? ` · ${s.calories} kcal` : ""}`,
      );
      return text([...lines, "", "Workouts from the watch:", ...(work.length ? work : ["none"])].join("\n"));
    },
  );

  server.registerTool(
    "sync_health",
    {
      title: "Sync Google Health now",
      description: "Pull the latest steps, heart rate, sleep, weight and workouts from Google Health into Compound (last 3 days by default, up to 14). Runs from the watch are added to the week's run count. It also runs by itself every night.",
      inputSchema: z.object({ days: z.number().int().min(1).max(14).optional() }),
    },
    async (args: { days?: number }) => {
      try {
        const r = await syncHealth(userId(), todayIST(), args.days ?? 3);
        return text(
          `Synced ${formatDay(r.from)} to ${formatDay(r.to)}: saved ${r.ok.join(", ") || "nothing"}; ${r.workouts} workouts, ${r.runs} new runs.` +
            (r.failed.length ? `\nFailed:\n${r.failed.join("\n")}` : ""),
          r.ok.length === 0,
        );
      } catch (error) {
        return text(error instanceof Error ? error.message : String(error), true);
      }
    },
  );

  server.registerTool(
    "get_unconfirmed_workouts",
    {
      title: "Get watch workouts waiting for confirmation",
      description:
        "Workouts the watch recorded that Yash has not yet said yes or no to (last 14 days, 15 minutes or longer). Nothing from the watch counts toward his gym or run targets until he confirms it. Ask him about each one in a single short line, then call confirm_workout with his answer. Never confirm on his behalf.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const today = todayIST();
      const { data, error } = await createAdminClient()
        .from("workout_sessions")
        .select("id, date, kind, focus, duration_min, distance_km, avg_hr")
        .eq("user_id", userId())
        .eq("source", "fitbit")
        .is("confirmed", null)
        .gte("date", addDays(today, -14))
        .gte("duration_min", 15)
        .order("date", { ascending: false })
        .limit(15);
      if (error) return text(error.message, true);
      const rows = (data ?? []) as { id: string; date: string; kind: string; focus: string | null; duration_min: number; distance_km: number | null; avg_hr: number | null }[];
      if (!rows.length) return text("Nothing waiting for confirmation.");
      return text(
        rows
          .map(
            (r) =>
              `- ${formatDay(r.date)}: ${r.focus ?? r.kind} (${r.kind}) · ${formatMinutes(Number(r.duration_min))}${r.distance_km ? ` · ${Number(r.distance_km).toFixed(1)} km · ${paceText(Number(r.duration_min), Number(r.distance_km))}` : ""}${r.avg_hr ? ` · avg HR ${r.avg_hr}` : ""} [id ${r.id}]`,
          )
          .join("\n"),
      );
    },
  );

  server.registerTool(
    "confirm_workout",
    {
      title: "Confirm or dismiss a watch workout",
      description:
        "Record Yash's answer about a watch workout. count_as gym adds it to this week's gym sessions, run adds it to this week's runs, none dismisses it (a walk, a duplicate, not a real session). Only call it after he has answered for that workout.",
      inputSchema: z.object({ id: z.string().uuid(), count_as: z.enum(["gym", "run", "none"]) }),
    },
    async (args: { id: string; count_as: "gym" | "run" | "none" }) => {
      const db = createAdminClient();
      const { data: session, error } = await db
        .from("workout_sessions")
        .select("id, date, kind, focus, duration_min, distance_km")
        .eq("user_id", userId())
        .eq("id", args.id)
        .maybeSingle();
      if (error) return text(error.message, true);
      if (!session) return text("No workout with that id.", true);
      const upd = await db.from("workout_sessions").update({ confirmed: args.count_as !== "none" }).eq("id", session.id);
      if (upd.error) return text(upd.error.message, true);
      if (args.count_as === "none") return text(`Dismissed: ${formatDay(session.date)} ${session.focus ?? session.kind}.`);
      const existing = await db.from("log_entries").select("id").eq("user_id", userId()).eq("session_id", session.id).maybeSingle();
      if (!existing.data) {
        const minutes = session.duration_min ? Math.round(Number(session.duration_min)) : null;
        const ins = await db.from("log_entries").insert({
          user_id: userId(),
          date: session.date,
          area: "fitness",
          kind: args.count_as === "run" ? "run" : "workout",
          minutes,
          text: `${args.count_as === "run" ? "Run" : "Gym session"} confirmed from the watch${session.distance_km ? `: ${Number(session.distance_km).toFixed(1)} km` : ""}${minutes ? ` in ${minutes} min` : ""}`,
          session_id: session.id,
          source: "fitbit",
        });
        if (ins.error) return text(ins.error.message, true);
      }
      return text(`Counted: ${formatDay(session.date)} ${session.focus ?? session.kind} as a ${args.count_as === "run" ? "run" : "gym session"}.`);
    },
  );
}
