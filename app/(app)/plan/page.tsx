import Link from "next/link";
import { Suspense } from "react";
import { Badge, Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { PlanTabs } from "@/components/PlanTabs";
import { webCtx } from "@/lib/v2/web";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STATUS: Record<string, { label: string; tone: "good" | "warn" | "accent" | "neutral" }> = {
  not_started: { label: "not started", tone: "neutral" },
  on_track: { label: "on track", tone: "accent" },
  done: { label: "done", tone: "good" },
  dropped: { label: "dropped", tone: "warn" },
};

type Pillar = { id: string; position: number; name: string };
type Action = { id: string; pillar_id: string; text: string; due_date: string | null; recurrence: string | null; status: string; position: number };

export default function PlanPage({ searchParams }: { searchParams: Promise<{ year?: string; pillar?: string }> }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Plan searchParams={searchParams} />
    </Suspense>
  );
}

async function Plan({ searchParams }: { searchParams: Promise<{ year?: string; pillar?: string }> }) {
  const sp = await searchParams;
  const ctx = await webCtx();
  const years = ((await ctx.db.from("plan_year").select("year").eq("user_id", ctx.userId).order("year")).data ?? []) as { year: number }[];
  const current = Number(ctx.today.slice(0, 4));
  const year = Number(sp.year) || (years.find((y) => y.year >= current)?.year ?? years[years.length - 1]?.year ?? current);
  const [py, pillars, actions, months] = await Promise.all([
    ctx.db.from("plan_year").select("*").eq("user_id", ctx.userId).eq("year", year).maybeSingle(),
    ctx.db.from("plan_pillar").select("*").eq("user_id", ctx.userId).eq("year", year).order("position"),
    ctx.db.from("plan_action").select("*").eq("user_id", ctx.userId).order("position"),
    ctx.db.from("plan_month").select("*").eq("user_id", ctx.userId).eq("year", year).order("month"),
  ]);
  const plan = py.data as { centre_goal: string } | null;
  const ps = (pillars.data ?? []) as Pillar[];
  const as = (actions.data ?? []) as Action[];
  const ms = (months.data ?? []) as { month: number; theme: string | null; review_date: string | null; notes: string | null }[];
  const sel = ps.find((p) => String(p.position) === sp.pillar) ?? ps[0];
  const grid = [1, 2, 3, 4, 0, 5, 6, 7, 8];

  return (
    <Page title={`${year} plan`} sub="One goal in the centre, eight pillars around it">
      <PlanTabs />
      {years.length > 1 && (
        <div className="flex gap-2">
          {years.map((y) => (
            <Link key={y.year} href={`/plan?year=${y.year}`} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${y.year === year ? "border-foreground bg-foreground text-background" : "border-line bg-card text-muted"}`}>
              {y.year}
            </Link>
          ))}
        </div>
      )}
      {!plan ? (
        <Empty>No plan for {year} yet. Tell Claude to start one.</Empty>
      ) : (
        <>
          <section className="rounded-[22px] bg-accent p-6 text-on-accent">
            <div className="text-xs font-semibold tracking-[0.1em] uppercase opacity-70">Centre goal</div>
            <p className="mt-2 text-xl leading-snug font-bold lg:text-2xl">{plan.centre_goal}</p>
          </section>

          <div className="grid grid-cols-3 gap-3">
            {grid.map((pos, i) => {
              if (pos === 0) return <div key={i} className="flex min-h-[96px] items-center justify-center rounded-[18px] bg-foreground p-3 text-center text-sm font-bold text-background lg:min-h-[120px] lg:text-base">The goal</div>;
              const p = ps.find((x) => x.position === pos);
              if (!p) return <div key={i} />;
              const mine = as.filter((a) => a.pillar_id === p.id);
              const done = mine.filter((a) => a.status === "done").length;
              const active = sel?.id === p.id;
              return (
                <Link
                  key={p.id}
                  href={`/plan?year=${year}&pillar=${p.position}#actions`}
                  className={`flex min-h-[96px] flex-col justify-between rounded-[18px] border p-3 lg:min-h-[120px] lg:p-4 ${active ? "border-foreground bg-sun" : "border-line bg-card"}`}
                >
                  <span className="text-xs text-muted">Pillar {p.position}</span>
                  <span>
                    <span className="block text-sm leading-tight font-bold lg:text-base">{p.name}</span>
                    <span className="text-xs text-muted">
                      {done} of {mine.length} done
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>

          {sel && (
            <Panel title={sel.name} aside={<span className="text-xs text-muted">{as.filter((a) => a.pillar_id === sel.id).length} actions</span>}>
              <div id="actions" />
              <ul className="flex flex-col divide-y divide-line">
                {as
                  .filter((a) => a.pillar_id === sel.id)
                  .map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                      <div className="min-w-0">
                        <div className={a.status === "done" || a.status === "dropped" ? "text-muted line-through" : "font-medium"}>{a.text}</div>
                        <div className="mt-0.5 text-xs text-muted">{[a.due_date ? `by ${a.due_date}` : null, a.recurrence].filter(Boolean).join(" · ")}</div>
                      </div>
                      <Badge tone={STATUS[a.status]?.tone ?? "neutral"}>{STATUS[a.status]?.label ?? a.status}</Badge>
                    </li>
                  ))}
              </ul>
            </Panel>
          )}

          <div>
            <div className="label mb-2">Monthly sprints</div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {ms.map((m) => (
                <Link key={m.month} href={`/plan/month?m=${year}-${String(m.month).padStart(2, "0")}`} className="flex flex-col gap-2 rounded-[18px] border border-line bg-card p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-bold">{MONTHS[m.month - 1]}</span>
                    {m.review_date && <span className="text-xs text-muted">review {m.review_date.slice(5)}</span>}
                  </div>
                  <div className="text-sm font-semibold">{m.theme}</div>
                  <ul className="flex list-disc flex-col gap-0.5 pl-4 text-xs text-muted">
                    {(m.notes ?? "")
                      .split("\n")
                      .slice(0, 4)
                      .map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                  </ul>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
