import { Suspense } from "react";
import { Empty, Line, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { webCtx } from "@/lib/v2/web";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Metric = { key: string; year: number; month: number; value_number: number | null; measured_on: string | null };

const SERIES: { title: string; keys: string[]; unit?: string }[] = [
  { title: "Followers on @yashraj.decodes", keys: ["followers_yashraj"] },
  { title: "Followers on almost.adults", keys: ["followers_almost_adults"] },
  { title: "Net worth (all parts added)", keys: ["mf_value", "stocks_value", "dad_managed_value", "bank_balance"], unit: "₹" },
  { title: "Accessible fund", keys: ["fund_balance"], unit: "₹" },
  { title: "Applications sent (total)", keys: ["applications_total"] },
  { title: "Applications abroad", keys: ["applications_abroad"] },
  { title: "Books read", keys: ["books_read"] },
  { title: "Substack articles", keys: ["substack_articles"] },
  { title: "Bench (kg)", keys: ["lift_bench"] },
  { title: "Squat (kg)", keys: ["lift_squat"] },
  { title: "Deadlift (kg)", keys: ["lift_deadlift"] },
  { title: "Bicep curl (kg)", keys: ["lift_bicep_curl"] },
  { title: "Freelance income received", keys: ["freelance_received"], unit: "₹" },
];

export default function NumbersPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Numbers />
    </Suspense>
  );
}

async function Numbers() {
  const ctx = await webCtx();
  const rows = ((await ctx.db.from("review_metric").select("key, year, month, value_number, measured_on").eq("user_id", ctx.userId)).data ?? []) as Metric[];
  const months = [...new Set(rows.map((r) => r.year * 12 + r.month))].sort((a, b) => a - b);
  const cards = SERIES.map((s) => {
    const pts = months
      .map((mk) => {
        const here = rows.filter((r) => r.year * 12 + r.month === mk && s.keys.includes(r.key) && r.value_number != null);
        if (!here.length) return null;
        const present = new Set(here.map((r) => r.key));
        if (s.keys.length > 1 && present.size < s.keys.length) return null;
        const y = Math.floor((mk - 1) / 12);
        const m = ((mk - 1) % 12) + 1;
        return { x: `${MONTHS[m - 1]} ${String(y).slice(2)}`, y: here.reduce((sum, r) => sum + (r.value_number as number), 0) };
      })
      .filter((p): p is { x: string; y: number } => p !== null);
    return { ...s, pts };
  }).filter((c) => c.pts.length > 0);

  return (
    <Page title="Numbers" sub="What you reported at each month end">
      <PlanTabs />
      {cards.length === 0 ? (
        <Empty>No numbers yet.</Empty>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {cards.map((c) => {
            const last = c.pts[c.pts.length - 1];
            return (
              <Panel key={c.title} title={c.title} aside={<span className="text-xl font-extrabold tabular-nums">{c.unit ?? ""}{last.y.toLocaleString("en-IN")}</span>}>
                {c.pts.length > 1 ? <Line points={c.pts} /> : <div className="text-sm text-muted">First reading, {last.x}. The line starts with the next review.</div>}
              </Panel>
            );
          })}
        </div>
      )}
    </Page>
  );
}
