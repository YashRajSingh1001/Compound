import { Suspense } from "react";
import { Bars, Cols, Grid, Line, Meter, Page, Panel, Stat, num, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { webCtx } from "@/lib/v2/web";

export default function InstagramPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Instagram />
    </Suspense>
  );
}

async function Instagram() {
  const ctx = await webCtx();
  const d = await dashboardData(ctx);
  const s = d.summary;
  const goal = s.goals.find((g) => g.metric === "followers.yashraj.decodes");
  const posted = s.weekly.find((w) => w.key === "posts" || w.key === "reels" || /reel|post/i.test(w.label));
  const pts = d.followers.map((f) => ({ x: shortDay(f.date), y: f.value }));
  const first = d.followers[0];
  const last = d.followers[d.followers.length - 1];
  const gained = first && last ? last.value - first.value : 0;

  return (
    <Page image="calm" title="Instagram" sub="@yashraj.decodes">
      <Grid>
        <Stat label="Followers" value={num(s.followers?.value)} sub={s.followers ? `As of ${shortDay(s.followers.date)}` : "Tell Claude your count"} />
        <Stat label="Goal" value={goal ? num(Number(goal.target)) : "—"} badge={goal?.daysLeft != null ? `${goal.daysLeft} days` : undefined} tone="accent" />
        <Stat label="Needed per week" value={goal?.perWeekNeeded != null ? num(goal.perWeekNeeded) : "—"} sub="New followers" />
        <Stat label="Gained so far" value={gained >= 0 ? `+${gained}` : String(gained)} sub={first ? `Since ${shortDay(first.date)}` : undefined} />
      </Grid>
      {goal && goal.pct != null && (
        <Panel title={goal.title}>
          <Meter value={Number(goal.current ?? 0)} max={Number(goal.target)} />
          <div className="mt-2 text-xs text-muted">
            {num(Number(goal.current ?? 0))} of {num(Number(goal.target))}
          </div>
        </Panel>
      )}
      <Cols>
        <Panel title="Follower count">
          <Line points={pts} />
        </Panel>
        <Panel title="Reels posted per week">
          <Bars data={d.weeks.slice(-12).map((w) => ({ label: shortDay(w.week), value: w.posted }))} />
          {posted && (
            <div className="mt-3 text-sm text-muted">
              This week: {posted.actual} of {posted.target}
            </div>
          )}
        </Panel>
      </Cols>
    </Page>
  );
}
