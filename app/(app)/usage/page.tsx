import { Suspense } from "react";
import { Badge, Bars, Cols, Empty, Grid, Meter, Page, Panel, Stat, num, shortDay } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { addDays } from "@/lib/dates";
import { webCtx } from "@/lib/v2/web";

export default function UsagePage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Usage />
    </Suspense>
  );
}

const PER_CHAR = 0.25;

async function Usage() {
  const ctx = await webCtx();
  const from = addDays(ctx.today, -13);
  const [calls, pct] = await Promise.all([
    ctx.db.from("tool_calls").select("called_on, tool, out_chars").eq("user_id", ctx.userId).gte("called_on", from).limit(20000),
    ctx.db.from("metric_snapshots").select("date, value").eq("user_id", ctx.userId).eq("metric", "claude.usage_pct").gte("date", from).order("date"),
  ]);
  if (calls.error) {
    return (
      <Page image="data" title="Usage" sub="What Loop costs in Claude tokens">
        <Empty>Usage tracking is not set up yet. Run migration 0008_tool_calls.sql.</Empty>
      </Page>
    );
  }
  const rows = (calls.data ?? []) as { called_on: string; tool: string; out_chars: number }[];
  const noted = ((pct.data ?? []) as { date: string; value: number }[]).map((p) => ({ date: p.date, value: Number(p.value) }));
  const days: { date: string; tokens: number; calls: number }[] = [];
  for (let d = from; d <= ctx.today; d = addDays(d, 1)) {
    const mine = rows.filter((r) => r.called_on === d);
    days.push({ date: d, calls: mine.length, tokens: Math.round(mine.reduce((s, r) => s + r.out_chars, 0) * PER_CHAR) });
  }
  const total = days.reduce((s, d) => s + d.tokens, 0);
  const byTool = new Map<string, number>();
  for (const r of rows) byTool.set(r.tool, (byTool.get(r.tool) ?? 0) + r.out_chars * PER_CHAR);
  const top = [...byTool].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const latest = noted[noted.length - 1];
  const avgPct = noted.length ? noted.reduce((s, n) => s + n.value, 0) / noted.length : null;

  return (
    <Page image="data" title="Usage" sub="What Loop costs in Claude tokens. Target: under 3% of the day">
      <Grid>
        <Stat label="Tool results, 14 days" value={`${num(total / 1000)}k`} sub="Approximate tokens" />
        <Stat label="Tool calls, 14 days" value={num(days.reduce((s, d) => s + d.calls, 0))} />
        <Stat label="Latest usage you noted" value={latest ? `${latest.value}%` : "—"} badge={latest ? shortDay(latest.date) : undefined} />
        <Stat label="Average noted" value={avgPct != null ? `${avgPct.toFixed(1)}%` : "—"} badge="target under 3%" tone={avgPct != null && avgPct <= 3 ? "good" : "warn"} />
      </Grid>
      <Cols>
        <Panel title="Tokens from Loop per day" aside={<Badge tone="neutral">approx</Badge>}>
          <Bars data={days.map((d) => ({ label: String(Number(d.date.slice(8))), value: d.tokens }))} />
        </Panel>
        <Panel title="Usage you noted each night" aside={<Badge tone="neutral">% of daily Claude use</Badge>}>
          {noted.length === 0 ? <Empty>Claude asks each night. Answer with the percentage from Settings → Usage.</Empty> : <Bars data={noted.map((n) => ({ label: String(Number(n.date.slice(8))), value: n.value }))} unit="%" />}
        </Panel>
      </Cols>
      <Panel title="Heaviest tools">
        {top.length === 0 ? (
          <Empty>No calls recorded yet.</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {top.map(([tool, tokens]) => (
              <div key={tool}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{tool}</span>
                  <span className="text-muted">~{num(tokens)} tokens</span>
                </div>
                <Meter value={tokens} max={top[0][1]} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </Page>
  );
}
