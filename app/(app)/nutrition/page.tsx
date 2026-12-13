import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Line, Meter, Page, Panel, Stat, dayName, num, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { nutritionData } from "@/lib/v2/nutrition";
import { webCtx } from "@/lib/v2/web";

export default function NutritionPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Nutrition />
    </Suspense>
  );
}

async function Nutrition() {
  const ctx = await webCtx();
  let d: Awaited<ReturnType<typeof nutritionData>>;
  try {
    d = await nutritionData(ctx, 14);
  } catch {
    return (
      <Page image="food" title="Nutrition" sub="Meals, macros and water">
        <Empty>The nutrition tables are not set up yet. Run migration 0011_nutrition_money.sql in Supabase.</Empty>
      </Page>
    );
  }
  const t = d.targets;
  const today = d.series[d.series.length - 1];
  const todays = d.food.filter((f) => f.date === ctx.today);
  const logged = d.series.filter((s) => s.meals > 0);
  const avgK = logged.length ? logged.reduce((s, x) => s + x.kcal, 0) / logged.length : 0;
  const avgP = logged.length ? logged.reduce((s, x) => s + x.protein, 0) / logged.length : 0;
  const weights = d.scans.filter((s) => s.weight_kg != null).slice(0, 20).reverse();
  const meals = ["breakfast", "lunch", "dinner", "snack"];

  return (
    <Page image="food" title="Nutrition" sub="Say what you ate to Claude and it lands here">
      <Grid>
        <Stat label="Calories today" value={num(today.kcal)} badge={`of ${num(t.kcal)}`} tone={today.kcal > t.kcal ? "warn" : "accent"} />
        <Stat label="Protein today" value={`${num(today.protein)} g`} badge={`of ${t.protein_g}`} tone={today.protein >= t.protein_g ? "good" : "accent"} />
        <Stat label="Water today" value={`${(today.water / 1000).toFixed(1)} L`} badge={`of ${(t.water_ml / 1000).toFixed(1)}`} tone={today.water >= t.water_ml ? "good" : "accent"} />
        <Stat label="Weight" value={weights.length ? `${weights[weights.length - 1].weight_kg} kg` : "—"} sub={weights.length ? shortDay(weights[weights.length - 1].date) : "Tell Claude your weight"} />
      </Grid>
      <Cols ratio="1.3fr 1fr">
        <Panel title="Today's meals">
          {todays.length === 0 ? (
            <Empty>Nothing logged today.</Empty>
          ) : (
            <div className="flex flex-col gap-4">
              {meals.map((m) => {
                const items = todays.filter((f) => f.meal === m);
                if (!items.length) return null;
                return (
                  <div key={m}>
                    <div className="mb-1.5 flex items-center justify-between">
                      <div className="text-xs font-bold tracking-wide text-muted uppercase">{m}</div>
                      <Badge tone="neutral">{num(items.reduce((s, x) => s + Number(x.kcal), 0))} kcal</Badge>
                    </div>
                    {items.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-3 border-t border-line py-2 text-sm first:border-t-0">
                        <span>{f.name}</span>
                        <span className="text-xs whitespace-nowrap text-muted">
                          {num(Number(f.kcal))} kcal · P {num(Number(f.protein_g))}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
            {[
              ["Protein", today.protein, t.protein_g],
              ["Carbs", today.carbs, t.carbs_g ?? 0],
              ["Fat", today.fat, t.fat_g ?? 0],
            ]
              .filter((x) => Number(x[2]) > 0)
              .map(([n, v, max]) => (
                <div key={String(n)}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold">{n}</span>
                    <span className="text-muted">
                      {num(Number(v))} / {max} g
                    </span>
                  </div>
                  <Meter value={Number(v)} max={Number(max)} />
                </div>
              ))}
          </div>
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="Calories, 14 days" aside={<Badge tone="neutral">{num(avgK)} avg</Badge>}>
            <Bars data={d.series.map((s) => ({ label: String(Number(s.date.slice(8))), value: Math.round(s.kcal) }))} />
          </Panel>
          <Panel title="Protein, 14 days" aside={<Badge tone="neutral">{num(avgP)} g avg</Badge>}>
            <Bars data={d.series.map((s) => ({ label: String(Number(s.date.slice(8))), value: Math.round(s.protein) }))} />
          </Panel>
        </div>
      </Cols>
      <Panel title="This week against targets">
        {logged.length === 0 ? (
          <Empty>Log a few days to see weekly averages.</Empty>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {[
              ["Calories a day", avgK, t.kcal, "kcal"],
              ["Protein a day", avgP, t.protein_g, "g"],
              ["Water a day", logged.reduce((s, x) => s + x.water, 0) / logged.length / 1000, t.water_ml / 1000, "L"],
            ].map(([n, v, max, u]) => (
              <div key={String(n)}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{n}</span>
                  <span className="text-muted">
                    {Number(v).toFixed(u === "L" ? 1 : 0)} of {Number(max).toFixed(u === "L" ? 1 : 0)} {u}
                  </span>
                </div>
                <Meter value={Number(v)} max={Number(max)} tone={Number(v) >= Number(max) * 0.9 ? "good" : "accent"} />
              </div>
            ))}
          </div>
        )}
        {t.weight_goal_kg && weights.length > 0 && (
          <div className="mt-4 border-t border-line pt-3 text-sm">
            Weight goal {t.weight_goal_kg} kg · now {weights[weights.length - 1].weight_kg} kg · {Math.abs(Number(weights[weights.length - 1].weight_kg) - t.weight_goal_kg).toFixed(1)} kg {Number(weights[weights.length - 1].weight_kg) > t.weight_goal_kg ? "to lose" : "to gain"}
          </div>
        )}
      </Panel>
      <Cols>
        <Panel title="Water, 14 days">
          <Bars data={d.series.map((s) => ({ label: String(Number(s.date.slice(8))), value: Math.round(s.water / 100) / 10 }))} unit=" L" />
        </Panel>
        <Panel title="Weight">
          {weights.length >= 2 ? <Line points={weights.map((w) => ({ x: shortDay(w.date), y: Number(w.weight_kg) }))} /> : <Empty>Log your weight on two different days to see a line.</Empty>}
          {d.scans[0] && (
            <div className="mt-3 text-xs text-muted">
              Latest: {dayName(d.scans[0].date)}
              {d.scans[0].body_fat_pct ? ` · ${d.scans[0].body_fat_pct}% body fat` : ""}
              {d.scans[0].waist_cm ? ` · waist ${d.scans[0].waist_cm} cm` : ""}
            </div>
          )}
        </Panel>
      </Cols>
    </Page>
  );
}
