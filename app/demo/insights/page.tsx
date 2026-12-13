import { Badge, Bars, Cols, Grid, Heat, Meter, Note, Page, Panel, Stat } from "@/components/k";

export const metadata = { title: "Loop · demo insights" };

const WEEKLY = [
  { label: "Gym sessions", actual: 3, target: 4, status: "on pace" as const },
  { label: "Runs", actual: 1, target: 2, status: "on pace" as const },
  { label: "Study", actual: 540, target: 750, status: "behind" as const },
  { label: "Reels", actual: 2, target: 3, status: "on pace" as const },
];

export default function DemoInsights() {
  const heat = Array.from({ length: 126 }, (_, i) => ({ date: String(i), level: (i * 7 + (i % 5)) % 5, title: "Sample day" }));
  return (
    <Page image="sunrise" title="Insights" sub="Sample data">
      <div className="grid gap-3 lg:grid-cols-3">
        <Note tone="warn" title="Needs attention">
          Sample certification exam is 12 days away. Decide how to use the time you have.
        </Note>
        <Note tone="accent" title="Waiting for your yes or no">
          2 watch workouts need confirming before they count.
        </Note>
        <Note tone="good" title="Easy win">
          14 vocab words are ready for a quiz.
        </Note>
      </div>
      <Grid>
        <Stat label="Check-in streak" value="9 d" badge="Best 21" tone="good" />
        <Stat label="Vocab today" value="10/10" badge="done" tone="good" />
        <Stat label="Followers" value="1,284" badge="+36 this week" tone="accent" />
        <Stat label="Open loops" value={7} badge="2 stale" tone="warn" />
      </Grid>
      <Cols ratio="1.4fr 1fr">
        <Panel title="This week against targets">
          <div className="flex flex-col gap-4">
            {WEEKLY.map((w) => (
              <div key={w.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-semibold">{w.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-muted">
                      {w.actual} of {w.target}
                    </span>
                    <Badge tone={w.status === "behind" ? "bad" : "accent"}>{w.status}</Badge>
                  </span>
                </div>
                <Meter value={w.actual} max={w.target} tone={w.status === "behind" ? "bad" : "accent"} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Steps, last 14 days">
          <Bars data={[7200, 8400, 5100, 9800, 11200, 6400, 7700, 8100, 9300, 4800, 10100, 12400, 8800, 9100].map((v, i) => ({ label: String(i + 1), value: v }))} />
        </Panel>
      </Cols>
      <Panel title="Consistency, last 18 weeks">
        <Heat days={heat} />
      </Panel>
    </Page>
  );
}
