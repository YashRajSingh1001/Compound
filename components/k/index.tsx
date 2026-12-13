import type { ReactNode } from "react";

export function Page({ title, sub, aside, image, children }: { title: string; sub?: string; aside?: ReactNode; image?: string; children: ReactNode }) {
  if (image) {
    return (
      <>
        <header className="photo flex min-h-[150px] items-end justify-between gap-4 p-6 lg:min-h-[190px] lg:p-8" style={{ backgroundImage: `url(/img/${image}.jpg)` }}>
          <div>
            <h1 className="text-3xl font-bold tracking-tight lg:text-4xl">{title}</h1>
            {sub && <p className="mt-1 text-sm opacity-90">{sub}</p>}
          </div>
          {aside}
        </header>
        {children}
      </>
    );
  }
  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight lg:text-4xl">{title}</h1>
          {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
        </div>
        {aside}
      </header>
      {children}
    </>
  );
}

export function Panel({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[20px] border border-line bg-card p-5 ${className}`}>
      {title && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-base font-bold">{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = "good" | "warn" | "bad" | "accent" | "neutral";
const TONE: Record<Tone, string> = {
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  accent: "bg-accent-soft text-accent",
  neutral: "bg-chip text-muted",
};
const CARD_TONE: Record<Tone, string> = {
  good: "bg-good-soft",
  warn: "bg-warn-soft",
  bad: "bg-bad-soft",
  accent: "bg-accent-soft",
  neutral: "bg-card",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${TONE[tone]}`}>{children}</span>;
}

export function Stat({ label, value, badge, tone, sub }: { label: string; value: ReactNode; badge?: string; tone?: Tone; sub?: string }) {
  return (
    <div className={`sticker rounded-[18px] p-4 ${CARD_TONE[tone ?? "neutral"]}`}>
      <div className="text-[11px] font-bold tracking-[0.1em] text-muted uppercase">{label}</div>
      <div className="mt-1.5 flex items-end justify-between gap-2">
        <div className="text-[30px] leading-none font-bold tracking-tight">{value}</div>
        {badge && <Badge tone={tone}>{badge}</Badge>}
      </div>
      {sub && <div className="mt-2 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Note({ tone, title, children }: { tone: "warn" | "good" | "accent"; title: string; children: ReactNode }) {
  const bg = tone === "warn" ? "bg-warn-soft" : tone === "good" ? "bg-good-soft" : "bg-accent-soft";
  return (
    <div className={`sticker rounded-[18px] p-4 text-sm leading-relaxed ${bg}`}>
      <div className="font-bold">{title}</div>
      <div className="text-foreground/85">{children}</div>
    </div>
  );
}

export function Meter({ value, max, tone = "accent" }: { value: number; max: number; tone?: Tone }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const color = tone === "good" ? "bg-good" : tone === "warn" ? "bg-sun" : tone === "bad" ? "bg-pop" : "bg-accent";
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-chip" role="meter" aria-valuenow={value} aria-valuemax={max}>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, value > 0 ? 3 : 0)}%` }} />
    </div>
  );
}

export function Bars({ data, height = 120, unit = "", highlightLast = true }: { data: { label: string; value: number }[]; height?: number; unit?: string; highlightLast?: boolean }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label="Bar chart">
      {data.map((d, i) => (
        <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${d.value}${unit}`}>
          <div
            className={`w-full rounded-md ${highlightLast && i === data.length - 1 ? "bg-pop" : "bg-accent"}`}
            style={{ height: `${Math.max((d.value / max) * 100, d.value > 0 ? 3 : 0)}%` }}
          />
          <div className="w-full truncate text-center text-[10px] text-muted">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Line({ points, height = 120, color = "var(--accent)" }: { points: { x: string; y: number }[]; height?: number; color?: string }) {
  if (points.length < 2) return <div className="py-6 text-sm text-muted">Needs at least two readings.</div>;
  const w = 600;
  const ys = points.map((p) => p.y);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const span = hi - lo || 1;
  const xy = points.map((p, i) => [(i / (points.length - 1)) * (w - 20) + 10, height - 18 - ((p.y - lo) / span) * (height - 36)] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" preserveAspectRatio="none" role="img" aria-label="Trend line">
        <path d={`${d} L${xy[xy.length - 1][0]},${height} L${xy[0][0]},${height} Z`} fill={color} opacity="0.1" />
        <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.5" fill={color} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{points[0].x}</span>
        <span>
          {lo.toLocaleString("en-IN")} – {hi.toLocaleString("en-IN")}
        </span>
        <span>{points[points.length - 1].x}</span>
      </div>
    </div>
  );
}

export function Heat({ days }: { days: { date: string; level: number; title: string }[] }) {
  const shade = ["bg-chip", "bg-accent/30", "bg-accent/55", "bg-pop/80", "bg-pop"];
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
      {days.map((d) => (
        <div key={d.date} title={d.title} className={`size-3.5 rounded-[4px] ${shade[Math.min(d.level, 4)]}`} />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{children}</div>;
}

export function Grid({ cols = 4, children }: { cols?: 2 | 3 | 4; children: ReactNode }) {
  const c = cols === 2 ? "lg:grid-cols-2" : cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return <div className={`grid grid-cols-2 gap-3 ${c}`}>{children}</div>;
}

export function Cols({ children, ratio = "1fr 1fr" }: { children: ReactNode; ratio?: string }) {
  return (
    <div className="grid gap-4 lg:[grid-template-columns:var(--cols)]" style={{ ["--cols" as string]: ratio }}>
      {children}
    </div>
  );
}

export const dayName = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const shortDay = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const hm = (min: number | null | undefined) => (min == null ? "—" : `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`);
export const num = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("en-IN"));
