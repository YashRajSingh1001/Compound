import { Suspense } from "react";
import { Badge, Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { loadPlanData, monthReport, stakeFor } from "@/lib/v2/plan";
import { webCtx } from "@/lib/v2/web";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function MonthPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Month searchParams={searchParams} />
    </Suspense>
  );
}

async function Month({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const ctx = await webCtx();
  const rows = (await ctx.db.from("plan_month").select("year, month, theme, review_date, notes").eq("user_id", ctx.userId).order("year").order("month")).data as {
    year: number;
    month: number;
    theme: string | null;
    review_date: string | null;
    notes: string | null;
  }[];
  const todayKey = ctx.today.slice(0, 7);
  const keyOf = (r: { year: number; month: number }) => `${r.year}-${String(r.month).padStart(2, "0")}`;
  const upcoming = rows.find((r) => keyOf(r) >= todayKey);
  const key = m && /^\d{4}-\d{2}$/.test(m) ? m : upcoming ? keyOf(upcoming) : todayKey;
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  const meta = rows.find((r) => r.year === year && r.month === month);
  const d = await loadPlanData(ctx);
  const r = monthReport(d, year, month);
  const stake = await stakeFor(ctx, year, month);
  const next = r.lines.find((l) => l.hit === false && l.must_hit) ?? r.lines.find((l) => l.hit === false);
  const step = next ? `Next: ${next.title}. ${next.detail}.` : r.lines.length ? "Everything judged so far is on track. Keep the weekly rhythm." : "Nothing to judge yet. The first full week sets the score.";
  const prev = month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  const nxt = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;

  return (
    <Page title={`${MONTHS[month - 1]} ${year}`} sub={meta?.theme ?? "No theme set"}>
      <PlanTabs />
      <div className="flex gap-2 text-sm">
        <a href={`/plan/month?m=${prev}`} className="rounded-full border border-line bg-card px-3 py-1.5 font-semibold text-muted">
          ← {MONTHS[(month + 10) % 12]}
        </a>
        <a href={`/plan/month?m=${nxt}`} className="rounded-full border border-line bg-card px-3 py-1.5 font-semibold text-muted">
          {MONTHS[month % 12]} →
        </a>
      </div>

      <section className="rounded-[22px] bg-accent p-6 text-on-accent">
        <div className="text-xs font-semibold tracking-[0.1em] uppercase opacity-70">Month score so far</div>
        <div className="mt-1 flex items-baseline gap-3">
          <span className="text-6xl font-extrabold tabular-nums">{r.score ?? "–"}</span>
          {r.rating && <span className="text-xl font-bold opacity-80">{r.rating}</span>}
        </div>
        <div className="mt-2 text-sm opacity-85">{step}</div>
        {meta?.review_date && <div className="mt-3 text-xs opacity-70">Review on {meta.review_date}</div>}
      </section>

      <div className={`rounded-[18px] border p-4 text-sm ${stake.active ? "border-pop bg-pop-soft" : "border-line bg-card"}`}>
        <span className="font-bold">{stake.active ? "Stake is on. " : "Stake. "}</span>
        {stake.reason}
        <div className="mt-1 text-muted">The reward is your quarterly trip. Nothing else.</div>
      </div>

      <Panel title="What counts this month" aside={<Badge>{`${r.tolerance}% rule`}</Badge>}>
        <div className="mb-3 text-sm text-muted">
          Score is 60% non-negotiables ({r.nonNegotiable ?? "n/a"}) and 40% everything else ({r.targets ?? "n/a"}). Hit is 80 or more, Partly 60 to 79, Missed under 60. A weekly or daily item counts as met at {r.tolerance}% or better.
        </div>
        {r.lines.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {r.lines.map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="font-semibold">
                    {l.title} {l.must_hit && <span className="ml-1 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-background uppercase">must</span>}
                  </div>
                  <div className="text-muted">{l.detail}</div>
                </div>
                <Badge tone={l.hit == null ? "neutral" : l.hit ? "good" : "warn"}>{l.hit == null ? "open" : l.hit ? "met" : "not met"}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No items to judge yet for this month.</Empty>
        )}
      </Panel>

      {meta?.notes && (
        <Panel title="Sprint">
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {meta.notes.split("\n").map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  );
}
