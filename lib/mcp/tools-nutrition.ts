import "server-only";

import { z } from "zod";
import { addDays, formatDay, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { nutritionData } from "../v2/nutrition";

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
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, defaults to today in India time");

export function registerNutritionTools(server: McpServer) {
  server.registerTool(
    "log_meal",
    {
      title: "Log a meal",
      description:
        "Save one or more foods Yash ate. Estimate calories and macros yourself from what he says (Indian portions are fine to estimate) and say the numbers are estimates. One item per food. meal is breakfast, lunch, dinner or snack.",
      inputSchema: z.object({
        date,
        meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
        items: z.array(z.object({ name: z.string(), kcal: z.number().min(0).max(5000), protein_g: z.number().min(0).optional(), carbs_g: z.number().min(0).optional(), fat_g: z.number().min(0).optional(), fiber_g: z.number().min(0).optional(), notes: z.string().optional() })).min(1).max(20),
      }),
    },
    async (args: { date?: string; meal: string; items: { name: string; kcal: number; protein_g?: number; carbs_g?: number; fat_g?: number; fiber_g?: number; notes?: string }[] }) => {
      const day = args.date ?? todayIST();
      const rows = args.items.map((i) => ({ user_id: uid(), date: day, meal: args.meal, name: i.name, kcal: i.kcal, protein_g: i.protein_g ?? 0, carbs_g: i.carbs_g ?? 0, fat_g: i.fat_g ?? 0, fiber_g: i.fiber_g ?? 0, notes: i.notes ?? null }));
      const db = createAdminClient();
      const res = await db.from("food_entries").insert(rows);
      if (res.error) return text(res.error.message, true);
      const all = await db.from("food_entries").select("kcal, protein_g").eq("user_id", uid()).eq("date", day);
      const kcal = (all.data ?? []).reduce((s, r) => s + Number(r.kcal), 0);
      const protein = (all.data ?? []).reduce((s, r) => s + Number(r.protein_g), 0);
      return text(`Saved ${rows.length} item(s) for ${args.meal} on ${formatDay(day)}. Day so far: ${Math.round(kcal)} kcal, ${Math.round(protein)} g protein.`);
    },
  );

  server.registerTool(
    "log_water",
    {
      title: "Log water",
      description: "Add water in millilitres (a glass is about 250, a bottle 500 to 1000). Use a negative number to undo.",
      inputSchema: z.object({ date, ml: z.number().int().min(-5000).max(5000) }),
    },
    async (args: { date?: string; ml: number }) => {
      const day = args.date ?? todayIST();
      const db = createAdminClient();
      const res = await db.from("water_entries").insert({ user_id: uid(), date: day, ml: args.ml });
      if (res.error) return text(res.error.message, true);
      const all = await db.from("water_entries").select("ml").eq("user_id", uid()).eq("date", day);
      const total = (all.data ?? []).reduce((s, r) => s + Number(r.ml), 0);
      return text(`Water on ${formatDay(day)}: ${total} ml.`);
    },
  );

  server.registerTool(
    "log_body_scan",
    {
      title: "Log body measurements",
      description: "Save weight and optional body fat, muscle mass or waist for a day. One row per day; a repeat updates it.",
      inputSchema: z.object({ date, weight_kg: z.number().min(20).max(400).optional(), body_fat_pct: z.number().min(1).max(70).optional(), muscle_kg: z.number().min(5).max(200).optional(), waist_cm: z.number().min(30).max(250).optional(), notes: z.string().optional() }),
    },
    async (args: { date?: string; weight_kg?: number; body_fat_pct?: number; muscle_kg?: number; waist_cm?: number; notes?: string }) => {
      const day = args.date ?? todayIST();
      const { date: _d, ...rest } = args;
      void _d;
      const res = await createAdminClient().from("body_scans").upsert({ user_id: uid(), date: day, ...rest }, { onConflict: "user_id,date" });
      if (res.error) return text(res.error.message, true);
      return text(`Saved body measurements for ${formatDay(day)}.`);
    },
  );

  server.registerTool(
    "set_nutrition_targets",
    {
      title: "Set nutrition targets",
      description: "Set his daily calories, protein, carbs, fat and water goals, and a goal weight in kg. Only the fields you pass change.",
      inputSchema: z.object({ kcal: z.number().int().min(800).max(6000).optional(), protein_g: z.number().int().min(20).max(400).optional(), carbs_g: z.number().int().min(0).max(800).optional(), fat_g: z.number().int().min(0).max(300).optional(), water_ml: z.number().int().min(500).max(8000).optional(), weight_goal_kg: z.number().min(30).max(250).optional() }),
    },
    async (args: Record<string, number | undefined>) => {
      const res = await createAdminClient().from("nutrition_targets").upsert({ user_id: uid(), ...args, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
      if (res.error) return text(res.error.message, true);
      return text("Nutrition targets updated.");
    },
  );

  server.registerTool(
    "get_nutrition",
    {
      title: "Get nutrition summary",
      description: "Calories, protein, carbs, fat and water for the last N days (default 7), his targets, today's meals and recent weight. Use it before giving food feedback.",
      inputSchema: z.object({ days: z.number().int().min(1).max(60).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { days?: number }) => {
      const today = todayIST();
      const ctx = { db: createAdminClient(), userId: uid(), today };
      const d = await nutritionData(ctx, Math.max(args.days ?? 7, 1));
      const lines = d.series.slice().reverse().map((s) => `${formatDay(s.date)}: ${Math.round(s.kcal)} kcal · P ${Math.round(s.protein)} · C ${Math.round(s.carbs)} · F ${Math.round(s.fat)} · water ${s.water} ml`);
      const todays = d.food.filter((f) => f.date === today).map((f) => `  ${f.meal}: ${f.name} (${Math.round(Number(f.kcal))} kcal)`);
      const w = d.scans.find((s) => s.weight_kg != null);
      return text([`Targets: ${d.targets.kcal} kcal, ${d.targets.protein_g} g protein, ${d.targets.water_ml} ml water.`, "", ...lines, "", "Today's meals:", ...(todays.length ? todays : ["  none yet"]), w ? `\nLatest weight: ${w.weight_kg} kg (${formatDay(w.date)})` : "", `Window: ${addDays(today, -((args.days ?? 7) - 1))} to ${today}`].join("\n"));
    },
  );
}
