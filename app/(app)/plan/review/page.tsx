import Link from "next/link";
import { Suspense } from "react";
import { Badge, Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { webCtx } from "@/lib/v2/web";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Review = { year: number; month: number; held_on: string | null; rating: string | null; score: number | null; stake_triggered: boolean; reflection: string | null; locked: boolean; details: { title: string; detail: string; hit: boolean | null; must_hit: boolean }[] | null };
type Metric = { year: number; month: number; key: string; value_number: number | null; value_text: string | null; unit: string | null };

export default function ReviewPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Reviews searchParams={searchParams} />
    </Suspense>
  );
}

async function Reviews({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const ctx = await webCtx();
  const [rv, mt, pm] = await Promise.all([
    ctx.db.from("monthly_review").select("*").eq("user_id", ctx.userId).order("year", { ascending: false }).order("month", { ascending: false }),
    ctx.db.from("review_metric").select("*").eq("user_id", ctx.userId),
    ctx.db.from("plan_month").select("year, month, review_date").eq("user_id", ctx.userId).order("year").order("month"),
  ]);
  const reviews = (rv.data ?? []) as Review[];
  const metrics = (mt.data ?? []) as Metric[];
  const upcoming = ((pm.data ?? []) as { year: number; month: number; review_date: string | null }[]).find((r) => (r.review_date ?? "") >= ctx.today);
  const key = m && /^\d{4}-\d{2}$/.test(m) ? m : reviews[0] ? `${reviews[0].year}-${String(reviews[0].month).padStart(2, "0")}` : null;
  const sel = key ? reviews.find((r) => `${r.year}-${String(r.month).padStart(2, "0")}` === key) : null;
  const selMetrics = sel ? metrics.filter((x) => x.year === sel.year && x.month === sel.month) : [];

  return (
    <Page title="Month-end review" sub="Done with Claude on the last day of each month">
      <PlanTabs />
      {upcoming && (
        <div className="rounded-[18px] border border-line bg-card p-4 text-sm">
          Next review: <span className="font-bold">{MONTHS[upcoming.month - 1]}, on {upcoming.review_date}</span>. Open the Loop chat and say: {`"Let's do my ${MONTHS[upcoming.month - 1]} review."`}
        </div>
      )}
      {!sel ? (
        <Empty>No review recorded yet. The first one is at the end of January.</Empty>
      ) : (
        <>
          <section className="rounded-[22px] bg-accent p-6 text-on-accent">
            <div className="text-xs font-semibold tracking-[0.1em] uppercase opacity-70">
              {MONTHS[sel.month - 1]} {sel.year}
              {sel.locked ? " · locked" : ""}
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-6xl font-extrabold tabular-nums">{sel.score ?? "–"}</span>
              <span className="text-xl font-bold opacity-80">{sel.rating}</span>
            </div>
            <div className="mt-2 text-sm opacity-85">{sel.stake_triggered ? "The next month carries the stake: no biryani and no chai." : "No stake for next month."}</div>
          </section>
          {sel.reflection && (
            <Panel title="Reflection">
              <p className="text-sm leading-relaxed whitespace-pre-line">{sel.reflection}</p>
            </Panel>
          )}
          <Panel title="Numbers you reported">
            {selMetrics.length ? (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm lg:grid-cols-3">
                {selMetrics.map((x) => (
                  <div key={x.key} className="flex flex-col">
                    <dt className="text-muted">{x.key.replace(/_/g, " ")}</dt>
                    <dd className="font-bold tabular-nums">
                      {x.value_number != null ? x.value_number.toLocaleString("en-IN") : x.value_text} {x.unit ?? ""}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <Empty>No numbers recorded.</Empty>
            )}
          </Panel>
          <Panel title="What was hit and missed">
            <ul className="flex flex-col divide-y divide-line">
              {(sel.details ?? []).map((l, i) => (
                <li key={i} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <div className="font-semibold">{l.title}</div>
                    <div className="text-muted">{l.detail}</div>
                  </div>
                  <Badge tone={l.hit == null ? "neutral" : l.hit ? "good" : "warn"}>{l.hit == null ? "open" : l.hit ? "met" : "not met"}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
      {reviews.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {reviews.map((r) => (
            <Link key={`${r.year}-${r.month}`} href={`/plan/review?m=${r.year}-${String(r.month).padStart(2, "0")}`} className="rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-muted">
              {MONTHS[r.month - 1].slice(0, 3)} {r.year}: {r.rating}
            </Link>
          ))}
        </div>
      )}
    </Page>
  );
}
