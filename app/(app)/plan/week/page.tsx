import { Suspense } from "react";
import { Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { ItemRow } from "@/components/PlanRows";
import { addDays, formatDay, weekStart } from "@/lib/dates";
import { catchUp, loadPlanData, weekItems } from "@/lib/v2/plan";
import { webCtx } from "@/lib/v2/web";

export default function WeekPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Week />
    </Suspense>
  );
}

async function Week() {
  const ctx = await webCtx();
  const d = await loadPlanData(ctx);
  const items = weekItems(d, ctx.today);
  const cu = catchUp(d, ctx.today).filter((c) => c.behind > 0);
  const ws = weekStart(ctx.today);
  const must = items.filter((i) => i.must_hit && i.cadence !== "once");
  const rest = items.filter((i) => !i.must_hit && i.cadence !== "once");
  const soon = items.filter((i) => i.cadence === "once").sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const done = items.filter((i) => i.cadence !== "once" && i.pace === "done").length;
  const total = items.filter((i) => i.cadence !== "once").length;

  return (
    <Page title="This week" sub={`${formatDay(ws)} to ${formatDay(addDays(ws, 6))}`}>
      <PlanTabs />
      <section className="rounded-[22px] bg-accent p-6 text-on-accent">
        <div className="text-xs font-semibold tracking-[0.1em] uppercase opacity-70">Done so far</div>
        <div className="mt-1 text-5xl font-extrabold">
          {done} <span className="text-2xl font-bold opacity-70">of {total}</span>
        </div>
        <div className="mt-2 text-sm opacity-80">{total - done === 0 ? "Everything for this week is done." : `${total - done} still open this week. One at a time.`}</div>
      </section>

      {cu.length > 0 && (
        <Panel title="Catching up">
          <ul className="flex flex-col gap-2 text-sm">
            {cu.map((c) => (
              <li key={c.commitmentId}>{c.line}</li>
            ))}
          </ul>
        </Panel>
      )}

      <div>
        <div className="label mb-2">Non-negotiables</div>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">{must.length ? must.map((i) => <ItemRow key={i.id} item={i} />) : <Empty>Nothing active yet.</Empty>}</div>
      </div>
      {rest.length > 0 && (
        <div>
          <div className="label mb-2">Also this week</div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {rest.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </div>
        </div>
      )}
      {soon.length > 0 && (
        <div>
          <div className="label mb-2">Coming up in the next 4 weeks</div>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {soon.map((i) => (
              <ItemRow key={i.id} item={i} />
            ))}
          </div>
        </div>
      )}
    </Page>
  );
}
