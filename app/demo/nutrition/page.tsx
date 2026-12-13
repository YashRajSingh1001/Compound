import { Bars, Cols, Grid, Meter, Page, Panel, Stat } from "@/components/k";

export const metadata = { title: "Loop · demo nutrition" };

const MEALS = [
  ["Breakfast", "Oats with banana and whey", 420, 32],
  ["Lunch", "Dal, rice, paneer sabzi", 640, 28],
  ["Snack", "Curd and almonds", 210, 14],
];

export default function DemoNutrition() {
  return (
    <Page image="food" title="Nutrition" sub="Sample data">
      <Grid>
        <Stat label="Calories today" value="1,270" badge="of 2,200" tone="accent" />
        <Stat label="Protein today" value="74 g" badge="of 130" tone="accent" />
        <Stat label="Water today" value="1.8 L" badge="of 3.0" tone="accent" />
        <Stat label="Weight" value="76.4 kg" sub="Goal 74 kg" />
      </Grid>
      <Cols ratio="1.3fr 1fr">
        <Panel title="Today's meals">
          {MEALS.map(([m, n, k, p]) => (
            <div key={String(n)} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <div>
                <div className="text-xs font-bold tracking-wide text-muted uppercase">{m}</div>
                <div>{n}</div>
              </div>
              <span className="text-xs whitespace-nowrap text-muted">
                {k} kcal · P {p}
              </span>
            </div>
          ))}
          <div className="mt-4 border-t border-line pt-4">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-semibold">Protein</span>
              <span className="text-muted">74 / 130 g</span>
            </div>
            <Meter value={74} max={130} />
          </div>
        </Panel>
        <Panel title="Calories, 14 days">
          <Bars data={[2100, 2250, 1980, 2400, 2150, 1900, 2300, 2050, 2200, 2600, 2000, 2150, 2250, 1270].map((v, i) => ({ label: String(i + 1), value: v }))} />
        </Panel>
      </Cols>
    </Page>
  );
}
