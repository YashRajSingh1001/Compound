import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Meter, Page, Panel, Stat, dayName } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { inr, moneyBudgets, moneyData } from "@/lib/v2/money";
import { addDays } from "@/lib/dates";
import { webCtx } from "@/lib/v2/web";

export default function MoneyPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Money />
    </Suspense>
  );
}

async function Money() {
  const ctx = await webCtx();
  let d: Awaited<ReturnType<typeof moneyData>>;
  try {
    d = await moneyData(ctx, 90);
  } catch {
    return (
      <Page image="money" title="Money" sub="Spending, income and investments">
        <Empty>The money tables are not set up yet. Run migration 0011_nutrition_money.sql in Supabase.</Empty>
      </Page>
    );
  }
  const budgets = await moneyBudgets(ctx);
  const monthStart = ctx.today.slice(0, 7) + "-01";
  const since = addDays(ctx.today, -29);
  const month = d.txs.filter((t) => t.date >= since);
  const spent = month.filter((t) => t.direction === "out").reduce((s, t) => s + t.amount, 0);
  const earned = month.filter((t) => t.direction === "in").reduce((s, t) => s + t.amount, 0);
  const managed = (id: string) => !!d.accounts.find((a) => a.id === id)?.managed_by;
  const own = d.holdings.filter((h) => !managed(h.account_id));
  const theirs = d.holdings.filter((h) => managed(h.account_id));
  const sum = (list: typeof own, k: "invested" | "current_value") => list.reduce((s, h) => s + h[k], 0);
  const invested = sum(own, "invested");
  const worth = sum(own, "current_value");
  const gain = worth - invested;

  const byTop = new Map<string, number>();
  const bySub = new Map<string, Map<string, number>>();
  for (const t of month.filter((x) => x.direction === "out")) {
    const top = d.topOf(t.category_id);
    byTop.set(top, (byTop.get(top) ?? 0) + t.amount);
    const full = d.pathOf(t.category_id);
    const m = bySub.get(top) ?? new Map<string, number>();
    m.set(full, (m.get(full) ?? 0) + t.amount);
    bySub.set(top, m);
  }
  const cats = [...byTop.entries()].sort((a, b) => b[1] - a[1]);
  const thisMonth = new Map<string, number>();
  for (const t of d.txs.filter((x) => x.direction === "out" && x.date >= monthStart)) thisMonth.set(d.topOf(t.category_id), (thisMonth.get(d.topOf(t.category_id)) ?? 0) + t.amount);
  const months: { label: string; value: number }[] = [];
  for (let i = 2; i >= 0; i--) {
    const ref = new Date(Date.UTC(Number(ctx.today.slice(0, 4)), Number(ctx.today.slice(5, 7)) - 1 - i, 1));
    const key = ref.toISOString().slice(0, 7);
    months.push({ label: ref.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }), value: Math.round(d.txs.filter((t) => t.direction === "out" && t.date.startsWith(key)).reduce((s, t) => s + t.amount, 0)) });
  }
  const weekly = [];
  for (let i = 7; i >= 0; i--) {
    const to = addDays(ctx.today, -i * 7);
    const from = addDays(to, -6);
    weekly.push({ label: `${Number(from.slice(8))}/${Number(from.slice(5, 7))}`, value: Math.round(d.txs.filter((t) => t.direction === "out" && t.date >= from && t.date <= to).reduce((s, t) => s + t.amount, 0)) });
  }
  const holdingRow = (h: (typeof own)[number]) => {
    const g = h.current_value - h.invested;
    return (
      <div key={h.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
        <div className="min-w-0">
          <div className="truncate font-semibold">{h.name}</div>
          <div className="text-xs text-muted">{h.kind.replace("_", " ")} · invested {inr(h.invested)}</div>
        </div>
        <div className="text-right">
          <div className="font-semibold">{inr(h.current_value)}</div>
          <div className={`text-xs ${g >= 0 ? "text-good" : "text-bad"}`}>
            {g >= 0 ? "+" : ""}
            {inr(g)}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Page image="money" title="Money" sub="Tell Claude what you spent, or send a statement or screenshot">
      <Grid>
        <Stat label="Spent, 30 days" value={inr(spent)} />
        <Stat label="Earned, 30 days" value={inr(earned)} />
        <Stat label="Invested" value={inr(invested)} sub="Your own accounts" />
        <Stat label="Worth now" value={inr(worth)} badge={`${gain >= 0 ? "+" : ""}${inr(gain)}`} tone={gain >= 0 ? "good" : "bad"} />
      </Grid>
      <Cols ratio="1.3fr 1fr">
        <Panel title="Where it went, 30 days">
          {cats.length === 0 ? (
            <Empty>No spending logged yet.</Empty>
          ) : (
            <div className="flex flex-col gap-4">
              {cats.map(([name, v]) => (
                <div key={name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-semibold">{name}</span>
                    <span className="text-muted">{inr(v)}</span>
                  </div>
                  <Meter value={v} max={cats[0][1]} />
                  {(bySub.get(name)?.size ?? 0) > 1 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[...(bySub.get(name) ?? [])].sort((a, b) => b[1] - a[1]).map(([full, sv]) => (
                        <Badge key={full} tone="neutral">
                          {full.split(" → ")[1] ?? full} {inr(sv)}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Spending per week">
          <Bars data={weekly} />
        </Panel>
      </Cols>
      <Cols>
        <Panel title="Budgets this month" aside={<Badge tone="neutral">ask Claude to set one</Badge>}>
          {budgets.length === 0 ? (
            <Empty>No budgets yet. Tell Claude, for example, “budget 6000 a month for eating out”.</Empty>
          ) : (
            <div className="flex flex-col gap-4">
              {budgets.map((b) => {
                const used = thisMonth.get(b.category) ?? 0;
                const over = used > b.monthly_amount;
                return (
                  <div key={b.category}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-semibold">{b.category}</span>
                      <span className={over ? "text-bad" : "text-muted"}>
                        {inr(used)} of {inr(b.monthly_amount)}
                      </span>
                    </div>
                    <Meter value={used} max={b.monthly_amount} tone={over ? "bad" : used > b.monthly_amount * 0.8 ? "warn" : "good"} />
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel title="Month by month">
          <Bars data={months} />
        </Panel>
      </Cols>
      <Cols>
        <Panel title="Investments" aside={own.length ? <Badge tone="neutral">{own.length} holdings</Badge> : undefined}>
          {own.length === 0 ? <Empty>Send Claude a Groww screenshot and it will fill this in.</Empty> : own.map(holdingRow)}
        </Panel>
        <Panel title="Managed by someone else" aside={theirs.length ? <Badge tone="neutral">kept separate</Badge> : undefined}>
          {theirs.length === 0 ? (
            <Empty>Accounts managed by your father show here, outside your totals.</Empty>
          ) : (
            <>
              <div className="mb-2 text-sm text-muted">
                Worth {inr(sum(theirs, "current_value"))} on {inr(sum(theirs, "invested"))} invested
              </div>
              {theirs.map(holdingRow)}
            </>
          )}
        </Panel>
      </Cols>
      <Panel title="Recent transactions">
        {d.txs.length === 0 ? (
          <Empty>Nothing yet.</Empty>
        ) : (
          d.txs.slice(0, 15).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
              <div className="min-w-0">
                <div className="truncate font-semibold">{t.merchant ?? d.pathOf(t.category_id)}</div>
                <div className="text-xs text-muted">
                  {dayName(t.date)} · {d.pathOf(t.category_id)}
                </div>
              </div>
              <div className={`font-semibold whitespace-nowrap ${t.direction === "in" ? "text-good" : ""}`}>
                {t.direction === "in" ? "+" : "−"}
                {inr(t.amount)}
              </div>
            </div>
          ))
        )}
      </Panel>
    </Page>
  );
}
