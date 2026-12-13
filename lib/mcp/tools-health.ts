import "server-only";

import { z } from "zod";
import { addDays, formatDay, formatMinutes, todayIST } from "../dates";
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
}
