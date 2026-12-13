import "server-only";

import { addDays } from "../dates";
import { check, type Ctx } from "./load";

export type Food = { id: string; date: string; meal: string; name: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number; fiber_g: number; notes: string | null; eaten_at: string };
export type Targets = { kcal: number; protein_g: number; carbs_g: number | null; fat_g: number | null; water_ml: number; weight_goal_kg?: number | null };
export const DEFAULT_TARGETS: Targets = { kcal: 2200, protein_g: 130, carbs_g: null, fat_g: null, water_ml: 3000, weight_goal_kg: null };

export async function nutritionTargets({ db, userId }: Ctx): Promise<Targets> {
  const full = await db.from("nutrition_targets").select("kcal, protein_g, carbs_g, fat_g, water_ml, weight_goal_kg").eq("user_id", userId).maybeSingle();
  if (!full.error) return full.data ? (full.data as Targets) : DEFAULT_TARGETS;
  const base = await db.from("nutrition_targets").select("kcal, protein_g, carbs_g, fat_g, water_ml").eq("user_id", userId).maybeSingle();
  return base.error || !base.data ? DEFAULT_TARGETS : (base.data as Targets);
}

export async function nutritionData(ctx: Ctx, days = 14) {
  const from = addDays(ctx.today, -(days - 1));
  const [foods, water, scans, targets] = await Promise.all([
    ctx.db.from("food_entries").select("*").eq("user_id", ctx.userId).gte("date", from).lte("date", ctx.today).order("eaten_at"),
    ctx.db.from("water_entries").select("date, ml").eq("user_id", ctx.userId).gte("date", from).lte("date", ctx.today),
    ctx.db.from("body_scans").select("*").eq("user_id", ctx.userId).order("date", { ascending: false }).limit(60),
    nutritionTargets(ctx),
  ]);
  const food = check(foods) as Food[];
  const waterRows = check(water) as { date: string; ml: number }[];
  const series = [];
  for (let d = from; d <= ctx.today; d = addDays(d, 1)) {
    const f = food.filter((x) => x.date === d);
    series.push({
      date: d,
      kcal: f.reduce((s, x) => s + Number(x.kcal), 0),
      protein: f.reduce((s, x) => s + Number(x.protein_g), 0),
      carbs: f.reduce((s, x) => s + Number(x.carbs_g), 0),
      fat: f.reduce((s, x) => s + Number(x.fat_g), 0),
      water: waterRows.filter((x) => x.date === d).reduce((s, x) => s + x.ml, 0),
      meals: f.length,
    });
  }
  return { targets, food, series, scans: check(scans) as { date: string; weight_kg: number | null; body_fat_pct: number | null; muscle_kg: number | null; waist_cm: number | null }[] };
}
