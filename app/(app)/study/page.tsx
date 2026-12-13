import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Meter, Page, Panel, Stat, hm, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { webCtx } from "@/lib/v2/web";

export default function StudyPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Study />
    </Suspense>
  );
}

async function Study() {
  const ctx = await webCtx();
  const d = await dashboardData(ctx);
  const s = d.summary;
  const study = s.weekly.find((w) => w.key === "study");
  const goals = s.goals.filter((g) => g.daysLeft !== null).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const last14 = d.days.slice(-14);

  return (
    <Page image="study" title="Study" sub="Courses, hours and deadlines">
      <Grid>
        <Stat label="This week" value={hm(study?.actual ?? 0)} badge={study?.status} tone={study?.status === "behind" ? "bad" : "good"} sub={`Target ${hm(study?.target ?? 0)}`} />
        <Stat label="Studied today" value={hm(study?.today?.actual ?? 0)} sub={study?.today ? `Need ${hm(study.today.need)} today` : undefined} />
        <Stat label="Courses open" value={s.courses.filter((c) => c.pct < 1).length} />
        <Stat label="Nearest deadline" value={goals[0] ? `${goals[0].daysLeft}d` : "—"} sub={goals[0]?.title} tone="warn" />
      </Grid>
      <Cols ratio="1.4fr 1fr">
        <div className="flex flex-col gap-4">
          {s.courses.map((c) => (
            <Panel key={c.id} title={c.title} aside={<Badge tone={c.pct >= 1 ? "good" : "accent"}>{Math.round(c.pct * 100)}%</Badge>}>
              <div className="mb-3 text-xs text-muted">
                {c.provider ?? ""} · {c.sectionsDone}/{c.sections.length} sections{c.minutesLeft != null ? ` · ${hm(c.minutesLeft)} left` : ""}
              </div>
              <Meter value={c.pct} max={1} tone={c.pct >= 1 ? "good" : "accent"} />
              <ul className="mt-3 flex flex-col gap-1.5">
                {c.sections.map((x) => (
                  <li key={x.n} className="flex items-start gap-2.5 text-sm">
                    <span className={`mt-0.5 size-[18px] shrink-0 rounded-[5px] border-2 ${x.status === "done" ? "border-good bg-good" : x.status === "doing" ? "border-accent" : "border-line"}`} />
                    <span className={x.status === "done" ? "text-muted line-through" : ""}>
                      {x.n}. {x.title}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
          {s.courses.length === 0 && <Empty>No courses yet. Tell Claude what you are studying.</Empty>}
        </div>
        <div className="flex flex-col gap-4">
          <Panel title="Deadlines">
            <div className="flex flex-col gap-3">
              {goals.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{g.title}</div>
                    <div className="text-xs text-muted">{g.deadline ? shortDay(g.deadline) : ""}</div>
                  </div>
                  <div className={`text-lg font-bold ${(g.daysLeft ?? 99) <= 14 ? "text-warn" : ""}`}>{(g.daysLeft ?? 0) < 0 ? "Past" : `${g.daysLeft}d`}</div>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Minutes studied, last 14 days">
            <Bars data={last14.map((x) => ({ label: String(Number(x.date.slice(8))), value: x.study }))} />
          </Panel>
        </div>
      </Cols>
    </Page>
  );
}
