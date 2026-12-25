import "server-only";

import { z } from "zod";
import { formatDay, formatMinutes } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { paceText } from "../v2/summary";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], ...(isError ? { isError: true } : {}) });
const uid = () => {
  const id = process.env.COMPOUND_USER_ID;
  if (!id) throw new Error("COMPOUND_USER_ID is not set");
  return id;
};
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

type Session = { id: string; date: string; kind: string; focus: string | null; duration_min: number | null; distance_km: number | null; source: string; external_id: string | null };

export function registerActivityTools(server: McpServer) {
  server.registerTool(
    "update_workout",
    {
      title: "Edit a workout or run",
      description:
        "Fix a saved workout or run: its date, type, name, duration, distance, average heart rate or notes. Use the [id ...] shown by get_day, get_workouts or get_dashboard_summary. The linked log line and the week's counts update with it. Use this whenever Yash says a saved number is wrong.",
      inputSchema: z.object({
        id: z.string().uuid(),
        date: isoDate.optional(),
        kind: z.enum(["strength", "run", "cardio", "mobility", "sport", "other"]).optional(),
        focus: z.string().max(80).optional(),
        duration_min: z.number().positive().max(1440).optional(),
        distance_km: z.number().positive().max(200).optional(),
        avg_hr: z.number().int().positive().max(250).optional(),
        notes: z.string().max(500).optional(),
      }),
    },
    async (args: { id: string; date?: string; kind?: string; focus?: string; duration_min?: number; distance_km?: number; avg_hr?: number; notes?: string }) => {
      const db = createAdminClient();
      const { id, ...patch } = args;
      const found = await db.from("workout_sessions").select("*").eq("user_id", uid()).eq("id", id).maybeSingle();
      if (found.error) return text(found.error.message, true);
      if (!found.data) return text("No workout with that id.", true);
      const upd = await db.from("workout_sessions").update(patch).eq("id", id).select("*").single();
      if (upd.error) return text(upd.error.message, true);
      const s = upd.data as Session;
      const duration = s.duration_min ? Number(s.duration_min) : null;
      const distance = s.distance_km ? Number(s.distance_km) : null;
      const entry: Record<string, unknown> = { date: s.date, minutes: duration ? Math.round(duration) : null };
      if (s.kind === "run" && duration && distance) entry.text = `Run: ${distance.toFixed(2)} km in ${formatMinutes(duration)} (${paceText(duration, distance)})`;
      const log = await db.from("log_entries").update(entry).eq("user_id", uid()).eq("session_id", id);
      if (log.error) return text(log.error.message, true);
      return text(
        `Updated ${formatDay(s.date)} ${s.focus ?? s.kind}${s.kind === "run" && duration && distance ? `: ${distance.toFixed(2)} km in ${formatMinutes(duration)}, ${paceText(duration, distance)}` : ""}.`,
      );
    },
  );

  server.registerTool(
    "delete_workout",
    {
      title: "Delete a workout or run",
      description:
        "Permanently delete a saved workout or run, with its sets and its log line, when Yash says it is wrong or a duplicate. Use the [id ...] shown by get_day or get_workouts. Say what you are deleting and get his yes first. A watch workout that is deleted is marked dismissed and will not come back from the next sync.",
      inputSchema: z.object({ id: z.string().uuid() }),
    },
    async (args: { id: string }) => {
      const db = createAdminClient();
      const found = await db.from("workout_sessions").select("*").eq("user_id", uid()).eq("id", args.id).maybeSingle();
      if (found.error) return text(found.error.message, true);
      if (!found.data) return text("No workout with that id.", true);
      const s = found.data as Session;
      if (s.external_id) {
        const w = await db.from("watch_workouts").update({ state: "dismissed", session_id: null }).eq("user_id", uid()).eq("external_id", s.external_id);
        if (w.error) return text(w.error.message, true);
      }
      const log = await db.from("log_entries").delete().eq("user_id", uid()).eq("session_id", args.id);
      if (log.error) return text(log.error.message, true);
      const del = await db.from("workout_sessions").delete().eq("user_id", uid()).eq("id", args.id);
      if (del.error) return text(del.error.message, true);
      return text(`Deleted ${formatDay(s.date)} ${s.focus ?? s.kind}${s.distance_km ? ` (${Number(s.distance_km).toFixed(1)} km)` : ""}.`);
    },
  );

  server.registerTool(
    "update_log_entry",
    {
      title: "Edit a log line",
      description: "Fix one saved log line (a reel posted, a study block, a note...): its text, date, minutes, count account or reel format (face or pipeline). Use the [id ...] shown by get_day or list_log.",
      inputSchema: z.object({ id: z.string().uuid(), text: z.string().max(300).optional(), date: isoDate.optional(), minutes: z.number().min(0).max(1440).optional(), n: z.number().min(0).optional(), account: z.string().max(60).optional(), format: z.string().max(30).optional() }),
    },
    async (args: { id: string; text?: string; date?: string; minutes?: number; n?: number; account?: string; format?: string }) => {
      const { id, ...patch } = args;
      const res = await createAdminClient().from("log_entries").update(patch).eq("user_id", uid()).eq("id", id).select("date, text").maybeSingle();
      if (res.error) return text(res.error.message, true);
      if (!res.data) return text("No log line with that id.", true);
      return text(`Updated: ${formatDay(res.data.date)} ${res.data.text}`);
    },
  );

  server.registerTool(
    "delete_log_entry",
    {
      title: "Delete a log line",
      description: "Permanently delete one saved log line that is wrong or a duplicate. Use the [id ...] shown by get_day or list_log. Say what you are deleting and get his yes first. For a workout or run, use delete_workout instead.",
      inputSchema: z.object({ id: z.string().uuid() }),
    },
    async (args: { id: string }) => {
      const db = createAdminClient();
      const found = await db.from("log_entries").select("date, text, session_id").eq("user_id", uid()).eq("id", args.id).maybeSingle();
      if (found.error) return text(found.error.message, true);
      if (!found.data) return text("No log line with that id.", true);
      if (found.data.session_id) return text("That line belongs to a workout. Use delete_workout to remove the workout and its line.", true);
      const del = await db.from("log_entries").delete().eq("user_id", uid()).eq("id", args.id);
      if (del.error) return text(del.error.message, true);
      return text(`Deleted: ${formatDay(found.data.date)} ${found.data.text}`);
    },
  );

  server.registerTool(
    "set_workout_plan",
    {
      title: "Set the weekly gym plan",
      description:
        "Replace Yash's planned gym days. Give each planned day and what it targets, e.g. tue: chest and back, thu: legs, sun: shoulders and arms. The days are a guide: the streak counts gym days per week, whichever day they happen. Pass an empty list to clear the plan.",
      inputSchema: z.object({
        days: z.array(z.object({ weekday: z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]), focus: z.string().min(1).max(80) })).max(7),
      }),
    },
    async (args: { days: { weekday: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; focus: string }[] }) => {
      const db = createAdminClient();
      const user = uid();
      const order = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
      const removed = await db.from("workout_plan").delete().eq("user_id", user);
      if (removed.error) return text(`Couldn't clear the old plan: ${removed.error.message}`, true);
      if (args.days.length) {
        const rows = args.days.map((d) => ({ user_id: user, weekday: order.indexOf(d.weekday), focus: d.focus.trim() }));
        const saved = await db.from("workout_plan").insert(rows);
        if (saved.error) return text(`Couldn't save the plan: ${saved.error.message}`, true);
      }
      return text(args.days.length ? `Gym plan saved: ${args.days.map((d) => `${d.weekday} ${d.focus}`).join(", ")}.` : "Gym plan cleared.");
    },
  );
}
