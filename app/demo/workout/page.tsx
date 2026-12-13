import { Badge, Bars, Cols, Grid, Line, Meter, Page, Panel, Stat } from "@/components/k";

export const metadata = { title: "Loop · demo workout" };

export default function DemoWorkout() {
  return (
    <Page image="gym3" title="Workout" sub="Sample data">
      <Grid>
        <Stat label="Gym this week" value="3/4" badge="on pace" tone="good" />
        <Stat label="Runs this week" value="1/2" badge="on pace" tone="good" />
        <Stat label="Run km, 30 days" value="31.4" />
        <Stat label="Last run" value="6:12/km" sub="8.0 km" />
      </Grid>
      <Cols>
        <Panel title="Gym sessions">
          {[
            ["Chest and triceps", 9, 11],
            ["Back and biceps", 10, 10],
            ["Shoulders and legs", 8, 12],
          ].map(([n, hit, total]) => (
            <div key={String(n)} className="mb-4 last:mb-0">
              <div className="mb-1 text-sm font-semibold">{n}</div>
              <Meter value={Number(hit)} max={Number(total)} tone="good" />
              <div className="mt-1 text-xs text-muted">
                {hit} of {total} sets reached the plan
              </div>
            </div>
          ))}
        </Panel>
        <Panel title="Run pace" aside={<Badge tone="neutral">seconds per km</Badge>}>
          <Line
            points={[
              { x: "1 Nov", y: 432 },
              { x: "9 Nov", y: 418 },
              { x: "16 Nov", y: 405 },
              { x: "24 Nov", y: 396 },
              { x: "2 Dec", y: 384 },
              { x: "9 Dec", y: 372 },
            ]}
          />
        </Panel>
      </Cols>
      <Panel title="Strength progress" aside={<Badge tone="neutral">heaviest set per session, kg</Badge>}>
        <Line
          height={90}
          points={[
            { x: "5 Nov", y: 20 },
            { x: "12 Nov", y: 22.5 },
            { x: "19 Nov", y: 25 },
            { x: "26 Nov", y: 25 },
            { x: "3 Dec", y: 27.5 },
            { x: "10 Dec", y: 30 },
          ]}
        />
      </Panel>
      <Panel title="Sessions per week">
        <Bars data={[3, 4, 3, 5, 4, 4, 3, 5, 4, 4].map((v, i) => ({ label: `W${i + 1}`, value: v }))} />
      </Panel>
    </Page>
  );
}
