import { Bars, Cols, Grid, Meter, Page, Panel, Stat } from "@/components/k";

export const metadata = { title: "Loop · demo money" };

const CATS: [string, number][] = [
  ["Eating out", 7400],
  ["Rent", 18000],
  ["Transport", 3100],
  ["Subscriptions", 1900],
  ["Shopping", 4200],
];

export default function DemoMoney() {
  return (
    <Page image="money" title="Money" sub="Sample data">
      <Grid>
        <Stat label="Spent, 30 days" value="₹34,600" />
        <Stat label="Earned, 30 days" value="₹95,000" />
        <Stat label="Invested" value="₹2,40,000" sub="Your own accounts" />
        <Stat label="Worth now" value="₹2,71,500" badge="+₹31,500" tone="good" />
      </Grid>
      <Cols ratio="1.3fr 1fr">
        <Panel title="Where it went, 30 days">
          <div className="flex flex-col gap-4">
            {CATS.map(([n, v]) => (
              <div key={n}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{n}</span>
                  <span className="text-muted">₹{v.toLocaleString("en-IN")}</span>
                </div>
                <Meter value={v} max={18000} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Month by month">
          <Bars data={[31200, 36800, 34600].map((v, i) => ({ label: ["Oct", "Nov", "Dec"][i], value: v }))} />
        </Panel>
      </Cols>
    </Page>
  );
}
