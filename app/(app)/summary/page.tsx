import { Suspense } from "react";
import { Badge, Cols, Empty, Meter, Page, Panel, dayName, hm } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { dashboardData } from "@/lib/v2/dashboard-data";
import { webCtx } from "@/lib/v2/web";

export default function SummaryPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Summary />
    </Suspense>
  );
}

type Card = { id: string; tag: string; title: string; meta: string };

async function Summary() {
  const ctx = await webCtx();
  const d = await dashboardData(ctx);
  const s = d.summary;
  const todo: Card[] = s.loops
    .slice()
    .sort((a, b) => b.age - a.age)
    .slice(0, 10)
    .map((l) => ({ id: l.id, tag: l.kind, title: l.title, meta: `Waiting ${l.age} days${l.next ? ` · next: ${l.next}` : ""}` }));
  const doing: Card[] = [
    ...s.courses.filter((c) => c.pct > 0 && c.pct < 1).map((c) => ({ id: c.id, tag: "course", title: c.title, meta: `${Math.round(c.pct * 100)}% done${c.current ? ` · next: ${c.current}` : ""}` })),
    ...s.goals
      .filter((g) => /study|train|prepar/i.test(g.status ?? ""))
      .map((g) => ({ id: g.id, tag: "goal", title: g.title, meta: `${g.status}${g.daysLeft !== null ? ` · ${g.daysLeft} days left` : ""}` })),
  ];
  const done: Card[] = d.log
    .flatMap((day) => day.entries.filter((e) => ["milestone", "posted", "recorded", "run", "workout"].includes(e.kind)).map((e) => ({ id: day.date + e.text, tag: e.area, title: e.text, meta: dayName(day.date) })))
    .slice(0, 8);
  const focus = s.courses.find((c) => /databricks/i.test(c.title)) ?? s.courses.find((c) => c.pct < 1);
  const focusGoal = focus ? s.goals.find((g) => /databricks/i.test(g.title)) : null;

  const col = (name: string, cards: Card[], tone: "warn" | "accent" | "good") => (
    <div className="flex flex-col gap-2.5 rounded-[20px] bg-chip/60 p-3">
      <div className="flex items-center justify-between px-1 text-sm font-bold">
        {name}
        <Badge tone={tone}>{cards.length}</Badge>
      </div>
      {cards.length === 0 && <div className="px-1 py-3 text-sm text-muted">Nothing here yet.</div>}
      {cards.map((c) => (
        <div key={c.id} className="rounded-[14px] border border-line bg-card p-3 shadow-[0_1px_2px_rgba(13,14,16,0.05)]">
          <div className="mb-1.5">
            <Badge tone="neutral">{c.tag}</Badge>
          </div>
          <div className="text-sm leading-snug font-semibold">{c.title}</div>
          <div className="mt-1 text-xs text-muted">{c.meta}</div>
        </div>
      ))}
    </div>
  );

  return (
    <Page image="desk" title="Summary" sub="Everything you said you would do, in one place">
      <Cols ratio="3fr 1.2fr">
        <div className="grid gap-3 lg:grid-cols-3 lg:items-start">
          {col("To do", todo, "warn")}
          {col("In progress", doing, "accent")}
          {col("Done recently", done, "good")}
        </div>
        <Panel title="Course in focus" className="lg:sticky lg:top-6 lg:self-start">
          {!focus ? (
            <Empty>No course in progress.</Empty>
          ) : (
            <div className="flex flex-col gap-3">
              <div>
                <div className="font-bold">{focus.title}</div>
                <div className="text-xs text-muted">
                  {focusGoal?.daysLeft != null ? `${focusGoal.daysLeft} days left · ` : ""}
                  {Math.round(focus.pct * 100)}% done · {hm(focus.minutesLeft)} left
                </div>
              </div>
              <Meter value={focus.pct} max={1} />
              <ul className="flex flex-col gap-2">
                {focus.sections.map((x) => (
                  <li key={x.n} className="flex items-start gap-2.5 text-sm">
                    <span className={`mt-0.5 size-[18px] shrink-0 rounded-[5px] border-2 ${x.status === "done" ? "border-good bg-good" : "border-line"}`} />
                    <span className={x.status === "done" ? "text-muted line-through" : ""}>
                      {x.n}. {x.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </Cols>
    </Page>
  );
}
