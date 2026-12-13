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
        db.from("watch_workouts").select("date, kind, name, duration_min, distance_km, avg_hr, calories, state").eq("user_id", userId()).gte("date", from).order("date", { ascending: false }).limit(20),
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
      const work = ((sessions.data ?? []) as { date: string; kind: string; name: string | null; duration_min: number | null; distance_km: number | null; avg_hr: number | null; calories: number | null; state: string }[]).map(
        (s) => `${formatDay(s.date)}: ${s.name ?? s.kind} (${s.kind}, ${s.state === "pending" ? "not yet confirmed by Yash" : s.state})${s.duration_min ? ` · ${formatMinutes(Number(s.duration_min))}` : ""}${s.distance_km ? ` · ${Number(s.distance_km).toFixed(1)} km` : ""}${s.avg_hr ? ` · avg HR ${s.avg_hr}` : ""}${s.calories ? ` · ${s.calories} kcal` : ""}`,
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
        "Workouts the watch recorded that Yash has not yet said yes or no to (15 minutes or longer, from 13 Dec 2026 on). Nothing from the watch counts toward his gym or run targets until he confirms it. The watch's distance and pace can be wrong, so ask him to confirm the real numbers for runs. Ask about each in a single short line, then call confirm_workout. Never confirm on his behalf.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const { data, error } = await createAdminClient()
        .from("watch_workouts")
        .select("id, date, kind, name, duration_min, distance_km, avg_hr")
        .eq("user_id", userId())
        .eq("state", "pending")
        .gte("duration_min", 15)
        .order("date", { ascending: false })
        .limit(15);
      if (error) return text(error.message, true);
      const rows = (data ?? []) as { id: string; date: string; kind: string; name: string | null; duration_min: number; distance_km: number | null; avg_hr: number | null }[];
      if (!rows.length) return text("Nothing waiting for confirmation.");
      return text(
        rows
          .map(
            (r) =>
              `- ${formatDay(r.date)}: ${r.name ?? r.kind} (${r.kind}) · ${formatMinutes(Number(r.duration_min))}${r.distance_km ? ` · watch says ${Number(r.distance_km).toFixed(1)} km, ${paceText(Number(r.duration_min), Number(r.distance_km))}` : ""}${r.avg_hr ? ` · avg HR ${r.avg_hr}` : ""} [id ${r.id}]`,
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
        "Record Yash's answer about a watch workout. count_as gym saves it as a gym session, run saves it as a run, none dismisses it (a walk, a duplicate, not a real session) and it never comes back. For a run, pass distance_km and duration_min if Yash gives different numbers from the watch's. Only call it after he has answered for that workout.",
      inputSchema: z.object({
        id: z.string().uuid(),
        count_as: z.enum(["gym", "run", "none"]),
        distance_km: z.number().positive().max(200).optional(),
        duration_min: z.number().positive().max(1440).optional(),
      }),
    },
    async (args: { id: string; count_as: "gym" | "run" | "none"; distance_km?: number; duration_min?: number }) => {
      const db = createAdminClient();
      const { data: w, error } = await db.from("watch_workouts").select("*").eq("user_id", userId()).eq("id", args.id).maybeSingle();
      if (error) return text(error.message, true);
      if (!w) return text("No watch workout with that id.", true);
      if (args.count_as === "none") {
        const upd = await db.from("watch_workouts").update({ state: "dismissed" }).eq("id", w.id);
        if (upd.error) return text(upd.error.message, true);
        return text(`Dismissed: ${formatDay(w.date)} ${w.name ?? w.kind}.`);
      }
      const duration = args.duration_min ?? (w.duration_min ? Number(w.duration_min) : null);
      const distance = args.distance_km ?? (w.distance_km ? Number(w.distance_km) : null);
      const isRun = args.count_as === "run";
      const ses = await db
        .from("workout_sessions")
        .upsert(
          {
            user_id: userId(),
            date: w.date,
            kind: isRun ? "run" : "strength",
            focus: isRun ? null : w.name,
            status: "done",
            source: "fitbit",
            external_id: w.external_id,
            duration_min: duration,
            distance_km: isRun ? distance : null,
            avg_hr: w.avg_hr,
            calories: w.calories,
            finished_at: w.started_at,
          },
          { onConflict: "user_id,source,external_id" },
        )
        .select("id")
        .single();
      if (ses.error) return text(ses.error.message, true);
      const minutes = duration ? Math.round(duration) : null;
      const label = isRun ? `Run: ${distance ? `${distance.toFixed(1)} km` : ""}${minutes ? ` in ${minutes} min` : ""}` : `Gym session${minutes ? `: ${minutes} min` : ""}`;
      const entry = { user_id: userId(), date: w.date, area: "fitness", kind: isRun ? "run" : "workout", minutes, text: label.trim(), session_id: ses.data.id, source: "fitbit" };
      const existing = await db.from("log_entries").select("id").eq("user_id", userId()).eq("session_id", ses.data.id).maybeSingle();
      const log = existing.data ? await db.from("log_entries").update(entry).eq("id", existing.data.id) : await db.from("log_entries").insert(entry);
      if (log.error) return text(log.error.message, true);
      const upd = await db.from("watch_workouts").update({ state: "counted", session_id: ses.data.id }).eq("id", w.id);
      if (upd.error) return text(upd.error.message, true);
      return text(`Counted: ${formatDay(w.date)} as a ${isRun ? "run" : "gym session"}${isRun && distance && duration ? ` (${distance.toFixed(2)} km, ${paceText(duration, distance)})` : ""}.`);
    },
  );
}
