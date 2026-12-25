import Link from "next/link";
import { Suspense } from "react";
import { Badge, Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { webCtx } from "@/lib/v2/web";

type Item = { year: number; area: string; text: string; figure: string | null; confirmed: boolean; position: number };

export default function YearsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Years />
    </Suspense>
  );
}

async function Years() {
  const ctx = await webCtx();
  const [s, i, p] = await Promise.all([
    ctx.db.from("year_summary").select("year, headline").eq("user_id", ctx.userId).order("year", { ascending: false }),
    ctx.db.from("year_summary_item").select("*").eq("user_id", ctx.userId).order("position"),
    ctx.db.from("plan_year").select("year").eq("user_id", ctx.userId),
  ]);
  const summaries = (s.data ?? []) as { year: number; headline: string | null }[];
  const items = (i.data ?? []) as Item[];
  const planned = new Set(((p.data ?? []) as { year: number }[]).map((x) => x.year));
  const all = [...new Set([...summaries.map((x) => x.year), ...planned])].sort((a, b) => b - a);

  return (
    <Page title="Years" sub="Every year, what was achieved">
      <PlanTabs />
      {all.length === 0 && <Empty>No years yet.</Empty>}
      {all.map((y) => {
        const sum = summaries.find((x) => x.year === y);
        const mine = items.filter((x) => x.year === y);
        const unconfirmed = mine.filter((x) => !x.confirmed).length;
        return (
          <Panel key={y} title={String(y)} aside={planned.has(y) ? <Link href={`/plan?year=${y}`} className="text-sm font-semibold text-accent">Open the plan →</Link> : undefined}>
            {sum?.headline && <p className="mb-3 font-semibold">{sum.headline}</p>}
            {mine.length ? (
              <>
                <ul className="flex flex-col divide-y divide-line">
                  {mine.map((x, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <span className="mr-2 text-xs font-bold tracking-wide text-muted uppercase">{x.area}</span>
                        {x.text}
                        {x.figure && <span className="ml-2 font-bold tabular-nums">{x.figure}</span>}
                      </div>
                      {!x.confirmed && <Badge tone="warn">to confirm</Badge>}
                    </li>
                  ))}
                </ul>
                {unconfirmed > 0 && <p className="mt-3 text-xs text-muted">{unconfirmed} item(s) wait for you. Tell Claude to confirm or change any of them.</p>}
              </>
            ) : (
              <p className="text-sm text-muted">Nothing written for this year yet.</p>
            )}
          </Panel>
        );
      })}
    </Page>
  );
}
