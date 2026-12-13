import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Heat, Line, Meter, Note, Page, Panel, Stat, dayName, hm, num, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { HabitTiles } from "@/components/HabitTiles";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { todayV2 } from "@/lib/v2/streaks";
import { webCtx } from "@/lib/v2/web";

export default function InsightsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Insights />
    </Suspense>
  );
}

const tone = (s: string) => (s === "behind" ? "bad" : s === "ahead" ? "good" : "accent");

async function Insights() {
  const ctx = await webCtx();
  const [d, habits] = await Promise.all([dashboardData(ctx), todayV2(ctx)]);
  const s = d.summary;
  const soon = s.goals.filter((g) => g.daysLeft !== null && g.daysLeft >= 0 && g.daysLeft <= 14).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))[0];
  const health = d.health as { date: string; steps: number | null; sleep_min: number | null; hr_avg: number | null; weight_kg: number | null }[];
  const avg = (k: "steps" | "sleep_min" | "hr_avg") => {
    const v = health.slice(-7).map((r) => r[k]).filter((x): x is number => x != null);
    return v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : null;
  };
  const heat = d.days.map((x) => ({
    date: x.date,
    level: (x.study >= 90 ? 1 : 0) + (x.workout || x.run ? 1 : 0) + (x.posted ? 1 : 0) + (x.rating ? 1 : 0),
    title: `${dayName(x.date)} · study ${x.study} min${x.workout ? " · gym" : ""}${x.run ? " · run" : ""}`,
  }));
  const wk = d.weeks.slice(-12);
  const followers = d.followers.map((f) => ({ x: shortDay(f.date), y: f.value }));
  const bestStudy = d.patterns;

  return (
    <Page image="sunrise" title="Insights" sub={`${dayName(s.date)} · what the numbers say`}>
      <div className="grid gap-3 lg:grid-cols-3">
        {soon && (
          <Note tone="warn" title="Needs attention">
            {soon.title} is {soon.daysLeft} day{soon.daysLeft === 1 ? "" : "s"} away{soon.status ? ` (${soon.status.toLowerCase()})` : ""}.
          </Note>
        )}
        {d.pendingWorkouts > 0 && (
          <Note tone="accent" title="Waiting for your yes or no">
            {d.pendingWorkouts} watch workout{d.pendingWorkouts === 1 ? "" : "s"} need confirming before they count. Ask Claude.
          </Note>
        )}
        {s.vocab.due > 0 && (
          <Note tone="good" title="Easy win">
            {s.vocab.due} vocab words are ready for a quiz.
          </Note>
        )}
      </div>

      <Panel title="Streaks">
        <HabitTiles habits={habits.habits} />
      </Panel>

      <Grid>
        <Stat label="Check-in streak" value={`${s.streak.current} d`} badge={`Best ${s.streak.best}`} tone={s.streak.checkedInToday ? "good" : "warn"} sub={s.streak.checkedInToday ? "Checked in today" : "Not checked in today"} />
        <Stat label="Vocab today" value={`${s.vocab.reviewedToday}/${s.vocab.perDay}`} badge={`${s.vocab.due} due`} tone={s.vocab.due ? "warn" : "good"} />
        <Stat label="Followers" value={num(s.followers?.value)} badge={s.followers ? shortDay(s.followers.date) : undefined} />
        <Stat label="Open loops" value={s.loops.length} badge={`${s.loops.filter((l) => l.age >= 7).length} stale 7d+`} tone="warn" />
      </Grid>

      <Cols ratio="1.4fr 1fr">
        <Panel title="This week against targets" aside={<span className="text-xs text-muted">{shortDay(s.week.from)} – {shortDay(s.week.to)}</span>}>
          <div className="flex flex-col gap-4">
            {s.weekly.map((w) => (
              <div key={w.key}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-semibold">{w.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-muted">
                      {w.measure === "minutes" ? `${hm(w.actual)} of ${hm(w.target)}` : `${w.actual} of ${w.target}`}
                    </span>
                    <Badge tone={tone(w.status)}>{w.status}</Badge>
                  </span>
                </div>
                <Meter value={w.actual} max={w.target} tone={tone(w.status)} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Deadlines">
          <div className="flex flex-col gap-3">
            {s.goals
              .filter((g) => g.daysLeft !== null)
              .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))
              .slice(0, 5)
              .map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{g.title}</div>
                    <div className="text-xs text-muted">{g.status ?? "In progress"}</div>
                  </div>
                  <div className={`text-lg font-bold ${(g.daysLeft ?? 99) <= 14 ? "text-warn" : ""}`}>{(g.daysLeft ?? 0) < 0 ? "Past" : `${g.daysLeft}d`}</div>
                </div>
              ))}
          </div>
        </Panel>
      </Cols>

      <Cols>
        <Panel title="Steps, last 14 days" aside={<Badge tone="neutral">{num(avg("steps"))} avg</Badge>}>
          {health.some((h) => h.steps) ? <Bars data={health.map((h) => ({ label: String(Number(h.date.slice(8))), value: Number(h.steps ?? 0) }))} /> : <Empty>No watch data yet.</Empty>}
        </Panel>
        <Panel title="Sleep, last 14 days" aside={<Badge tone="neutral">{avg("sleep_min") ? hm(avg("sleep_min")) : "—"} avg</Badge>}>
          {health.some((h) => h.sleep_min) ? <Bars data={health.map((h) => ({ label: String(Number(h.date.slice(8))), value: Math.round(Number(h.sleep_min ?? 0) / 6) / 10 }))} unit=" h" /> : <Empty>No sleep data yet.</Empty>}
        </Panel>
      </Cols>

      <Panel title="Consistency, last 18 weeks" aside={<span className="text-xs text-muted">study 90+ min · gym or run · reel · check-in</span>}>
        <Heat days={heat} />
      </Panel>

      <Cols>
        <Panel title="Study per week" aside={<Badge tone="neutral">minutes</Badge>}>
          <Bars data={wk.map((w) => ({ label: shortDay(w.week), value: w.study }))} />
        </Panel>
        <Panel title="Followers">
          <Line points={followers} />
        </Panel>
      </Cols>

      <Panel title="What your data suggests">
        <ul className="flex flex-col gap-2 text-sm">
          <li>
            On days you work out you study about <b>{bestStudy.studyOnWorkoutDays} min</b>; on other days about <b>{bestStudy.studyOnOtherDays} min</b>.
          </li>
          <li>
            You have {s.loops.filter((l) => l.age >= 7).length} things untouched for a week or more. Clear or drop the oldest on Summary.
          </li>
        </ul>
      </Panel>
    </Page>
  );
}
