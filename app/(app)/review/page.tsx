import { Suspense } from "react";
import { Badge, Cols, Empty, Grid, Note, Page, Panel, Stat, hm, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { addDays, weekStart } from "@/lib/dates";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { webCtx } from "@/lib/v2/web";

export default function ReviewPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Review />
    </Suspense>
  );
}

type Row = { label: string; last: number; prev: number; target: number; unit: "min" | "count" };

async function Review() {
  const ctx = await webCtx();
  const d = await dashboardData(ctx);
  const thisWeek = weekStart(ctx.today);
  const lastKey = addDays(thisWeek, -7);
  const prevKey = addDays(thisWeek, -14);
  const last = d.weeks.find((w) => w.week === lastKey);
  const prev = d.weeks.find((w) => w.week === prevKey);
  const t = (key: string) => d.summary.weekly.find((w) => w.key === key)?.target ?? 0;
  const rows: Row[] = last
    ? [
        { label: "Study", last: last.study, prev: prev?.study ?? 0, target: t("study"), unit: "min" },
        { label: "Gym sessions", last: last.gym, prev: prev?.gym ?? 0, target: t("gym"), unit: "count" },
        { label: "Runs", last: last.runs, prev: prev?.runs ?? 0, target: t("runs"), unit: "count" },
        { label: "Reels posted", last: last.posted, prev: prev?.posted ?? 0, target: d.summary.weekly.find((w) => /reel|post/i.test(w.label))?.target ?? 3, unit: "count" },
      ]
    : [];
  const fmt = (v: number, u: Row["unit"]) => (u === "min" ? hm(v) : String(v));
  const wins = rows.filter((r) => r.target > 0 && r.last >= r.target);
  const misses = rows.filter((r) => r.target > 0 && r.last < r.target * 0.8);
  const checkins = d.days.filter((x) => x.date >= lastKey && x.date < thisWeek && x.rating).length;
  const best = d.days.filter((x) => x.date >= lastKey && x.date < thisWeek).sort((a, b) => b.study - a.study)[0];

  return (
    <Page image="trail" title="Weekly review" sub={`Last week: ${shortDay(lastKey)} to ${shortDay(addDays(thisWeek, -1))}`}>
      {rows.length === 0 ? (
        <Empty>Not enough history for a weekly review yet.</Empty>
      ) : (
        <>
          <Grid>
            <Stat label="Targets hit" value={`${wins.length}/${rows.length}`} badge={wins.length === rows.length ? "clean week" : undefined} tone="good" />
            <Stat label="Check-ins" value={`${checkins}/7`} tone={checkins >= 5 ? "good" : "warn"} badge={checkins >= 5 ? "solid" : "patchy"} />
            <Stat label="Study" value={hm(last?.study)} sub={`Target ${hm(t("study"))}`} />
            <Stat label="Best study day" value={best && best.study ? shortDay(best.date) : "—"} sub={best && best.study ? hm(best.study) : undefined} />
          </Grid>
          <Cols>
            <Panel title="Wins">
              {wins.length === 0 ? (
                <Empty>No target fully hit last week. Next week is a fresh start.</Empty>
              ) : (
                <div className="flex flex-col gap-3">
                  {wins.map((r) => (
                    <Note key={r.label} tone="good" title={r.label}>
                      {fmt(r.last, r.unit)} against a target of {fmt(r.target, r.unit)}.
                    </Note>
                  ))}
                </div>
              )}
            </Panel>
            <Panel title="Misses">
              {misses.length === 0 ? (
                <Empty>Nothing badly behind.</Empty>
              ) : (
                <div className="flex flex-col gap-3">
                  {misses.map((r) => (
                    <Note key={r.label} tone="warn" title={r.label}>
                      {fmt(r.last, r.unit)} against a target of {fmt(r.target, r.unit)}. That is {Math.round((r.last / r.target) * 100)}% of it.
                    </Note>
                  ))}
                </div>
              )}
            </Panel>
          </Cols>
          <Panel title="Last week against the week before">
            <div className="flex flex-col">
              {rows.map((r) => {
                const diff = r.last - r.prev;
                return (
                  <div key={r.label} className="flex items-center justify-between gap-3 border-t border-line py-3 text-sm first:border-t-0">
                    <span className="font-semibold">{r.label}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-muted">
                        {fmt(r.prev, r.unit)} → {fmt(r.last, r.unit)}
                      </span>
                      <Badge tone={diff > 0 ? "good" : diff < 0 ? "bad" : "neutral"}>
                        {diff > 0 ? "up" : diff < 0 ? "down" : "same"}
                      </Badge>
                    </span>
                  </div>
                );
              })}
            </div>
          </Panel>
          <Panel title="Next week">
            <ul className="flex flex-col gap-2 text-sm">
              {misses.map((r) => (
                <li key={r.label}>
                  Aim for <b>{fmt(r.target, r.unit)}</b> of {r.label.toLowerCase()}. Last week fell short by {fmt(r.target - r.last, r.unit)}.
                </li>
              ))}
              {d.summary.loops.filter((l) => l.age >= 7).length > 0 && <li>Clear or drop the {d.summary.loops.filter((l) => l.age >= 7).length} things untouched for a week or more.</li>}
              {misses.length === 0 && d.summary.loops.filter((l) => l.age >= 7).length === 0 && <li>Keep the same pace.</li>}
            </ul>
          </Panel>
        </>
      )}
    </Page>
  );
}
