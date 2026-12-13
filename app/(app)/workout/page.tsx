import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Line, Meter, Note, Page, Panel, Stat, dayName, hm, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { addDays } from "@/lib/dates";
import { check, type Session, type WorkoutSet } from "@/lib/v2/load";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { paceText } from "@/lib/v2/summary";
import { webCtx } from "@/lib/v2/web";

export default function WorkoutPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Workout />
    </Suspense>
  );
}

async function Workout() {
  const ctx = await webCtx();
  const [d, sessionsRes, waitingRes] = await Promise.all([
    dashboardData(ctx),
    ctx.db.from("workout_sessions").select("*").eq("user_id", ctx.userId).gte("date", addDays(ctx.today, -60)).order("date", { ascending: false }),
    ctx.db.from("watch_workouts").select("id, date, kind, name, duration_min").eq("user_id", ctx.userId).eq("state", "pending").gte("duration_min", 15).order("date", { ascending: false }),
  ]);
  const sessions = check(sessionsRes) as Session[];
  const counted = sessions.filter((s) => s.status === "done");
  const waiting = waitingRes.error ? [] : ((waitingRes.data ?? []) as { id: string; date: string; kind: string; name: string | null; duration_min: number | null }[]);
  const gym = counted.filter((s) => s.kind !== "run");
  const runs = counted.filter((s) => s.kind === "run");
  const ids = gym.map((s) => s.id);
  const sets = ids.length ? (check(await ctx.db.from("workout_sets").select("*").eq("user_id", ctx.userId).in("session_id", ids).order("set_n")) as WorkoutSet[]) : [];
  const dateOf = new Map(gym.map((g) => [g.id, g.date]));
  const byExercise = new Map<string, Map<string, number>>();
  for (const st of sets) {
    const dt = dateOf.get(st.session_id);
    const kg = Number(st.actual_weight_kg ?? 0);
    if (!dt || !kg) continue;
    const m = byExercise.get(st.exercise) ?? new Map<string, number>();
    m.set(dt, Math.max(m.get(dt) ?? 0, kg));
    byExercise.set(st.exercise, m);
  }
  const progress = [...byExercise].map(([name, m]) => ({ name, points: [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([x, y]) => ({ x: shortDay(x), y })) }));
  const w = d.summary.weekly;
  const wkGym = w.find((x) => x.key === "gym");
  const wkRun = w.find((x) => x.key === "runs");
  const paceSeries = [...d.runs].filter((r) => r.paceSec).map((r) => ({ x: shortDay(r.date), y: r.paceSec as number }));
  const monthKm = runs.filter((r) => r.date >= addDays(ctx.today, -30)).reduce((s, r) => s + Number(r.distance_km ?? 0), 0);

  return (
    <Page image="gym3" title="Workout" sub="Gym, runs and what the watch recorded">
      {waiting.length > 0 && (
        <Note tone="accent" title={`${waiting.length} watch workout${waiting.length === 1 ? "" : "s"} waiting for your yes or no`}>
          They count only after you confirm each one in the Claude chat. Latest: {waiting.slice(0, 3).map((x) => `${shortDay(x.date)} (${x.kind}, ${hm(x.duration_min)})`).join(", ")}.
        </Note>
      )}
      <Grid>
        <Stat label="Gym this week" value={`${wkGym?.actual ?? 0}/${wkGym?.target ?? 4}`} badge={wkGym?.status} tone={wkGym?.status === "behind" ? "bad" : "good"} />
        <Stat label="Runs this week" value={`${wkRun?.actual ?? 0}/${wkRun?.target ?? 2}`} badge={wkRun?.status} tone={wkRun?.status === "behind" ? "bad" : "good"} />
        <Stat label="Run km, 30 days" value={monthKm.toFixed(1)} />
        <Stat label="Last run" value={d.summary.lastRun ? paceText(Number(d.summary.lastRun.duration_min), Number(d.summary.lastRun.distance_km)) : "—"} sub={d.summary.lastRun ? `${d.summary.lastRun.distance_km} km on ${shortDay(d.summary.lastRun.date)}` : "No run logged"} />
      </Grid>
      <Cols>
        <Panel title="Gym sessions">
          {gym.length === 0 ? (
            <Empty>No confirmed gym sessions yet. Tell Claude when you train.</Empty>
          ) : (
            <div className="flex flex-col gap-4">
              {gym.slice(0, 6).map((s) => {
                const mine = sets.filter((x) => x.session_id === s.id);
                const planned = mine.filter((x) => x.planned_reps != null).length;
                const hit = mine.filter((x) => x.actual_reps != null && x.planned_reps != null && x.actual_reps >= x.planned_reps).length;
                return (
                  <div key={s.id}>
                    <div className="mb-1 flex items-center justify-between">
                      <div className="text-sm font-semibold">{s.focus ?? s.kind}</div>
                      <span className="text-xs text-muted">{dayName(s.date)}</span>
                    </div>
                    {planned > 0 ? (
                      <>
                        <Meter value={hit} max={Math.max(planned, 1)} tone="good" />
                        <div className="mt-1 text-xs text-muted">
                          {hit} of {planned} sets reached the plan · {mine.length} sets logged
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-muted">
                        {mine.length > 0 ? `${mine.length} sets logged` : s.duration_min ? `${s.duration_min} min` : "Logged without sets"}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel title="Run pace" aside={<Badge tone="neutral">seconds per km, lower is faster</Badge>}>
          {paceSeries.length >= 2 ? <Line points={paceSeries} /> : <Empty>Log two or more runs to see the trend.</Empty>}
          <div className="mt-4 flex flex-col gap-2">
            {runs.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <span>{dayName(r.date)}</span>
                <span className="text-muted">
                  {Number(r.distance_km ?? 0).toFixed(1)} km · {paceText(Number(r.duration_min), Number(r.distance_km))}
                  {r.avg_hr ? ` · ${r.avg_hr} bpm` : ""}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </Cols>
      <Panel title="Strength progress" aside={<Badge tone="neutral">heaviest set per session, kg</Badge>}>
        {progress.length === 0 ? (
          <Empty>Log sets with weights and each exercise gets a line here.</Empty>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {progress.map((e) => {
              const first = e.points[0].y;
              const last = e.points[e.points.length - 1].y;
              return (
                <div key={e.name}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-semibold">{e.name}</span>
                    <span className="text-muted">
                      {last} kg{e.points.length > 1 ? ` (${last - first >= 0 ? "+" : ""}${last - first})` : ""}
                    </span>
                  </div>
                  {e.points.length > 1 ? <Line points={e.points} height={90} /> : <div className="text-xs text-muted">One session so far. A line appears after the next one.</div>}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
      <Panel title="Sessions per week">
        <Bars data={d.weeks.slice(-12).map((x) => ({ label: shortDay(x.week), value: x.gym + x.runs }))} />
      </Panel>
    </Page>
  );
}
