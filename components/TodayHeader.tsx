import Link from "next/link";
import type { WeekDay } from "@/lib/data";
import { formatDay, formatMinutes } from "@/lib/dates";
import { HEAT_KEY, HEAT_LEVELS } from "@/lib/heat";
import { checkInHref } from "@/lib/nav";
import type { WeeklyProgress } from "@/lib/progress";
import { HeatGrid } from "./HeatGrid";
import { ThemeToggle } from "./ThemeToggle";
import { PaceBadge, ProgressRing } from "./ui";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

const card = "rounded-[22px] border border-line bg-card p-5";

function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d))
    .toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .replace(",", " ·");
}

export function TodayHeader({ date, showToggle = true }: { date: string; showToggle?: boolean }) {
  return (
    <header className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="label truncate">{longDate(date)}</span>
        <h1 className="font-bold text-3xl tracking-tight lg:text-4xl">Today</h1>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <Link
          href="/check-in"
          className="pop-btn flex h-11 items-center rounded-full bg-pop px-4 text-sm font-bold whitespace-nowrap text-white sm:px-5"
        >
          <span className="hidden sm:inline">Evening&nbsp;</span>
          <span className="sm:hidden">Check-in</span>
          <span className="hidden sm:inline">check-in</span>
        </Link>
        {showToggle && (
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        )}
      </div>
    </header>
  );
}

export function HeroCard({ done, total, left, quote }: { done: number; total: number; left: string[]; quote: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const all = total > 0 && done === total;
  return (
    <section className="sticker flex items-center gap-5 rounded-[26px] bg-accent p-5 text-on-accent lg:gap-6 lg:px-6">
      <ProgressRing value={done} max={total} size={124} stroke={10} color="var(--sun)" track="rgba(255,255,255,0.28)">
        <span className="flex flex-col items-center leading-none">
          <span className="font-bold text-4xl">{pct}%</span>
          <span className="mt-1 text-[10px] font-extrabold tracking-widest uppercase opacity-80">done</span>
        </span>
      </ProgressRing>
      <div className="flex min-w-0 flex-col gap-2.5">
        <span className="text-sm font-semibold opacity-90">
          {all
            ? "Every non-negotiable done. Green day."
            : done === 0
              ? `0 of ${total} non-negotiables · nothing ticked yet`
              : `${done} of ${total} non-negotiables · ${new Intl.ListFormat("en-GB").format(left)} left`}
        </span>
        <p className="font-bold font-medium text-xl leading-snug lg:text-2xl">
          <span className="text-sun">&ldquo;</span>
          {quote}
        </p>
        <span className="text-[10px] font-extrabold tracking-widest uppercase opacity-70">Line of the day</span>
      </div>
    </section>
  );
}

export function StreakCard({
  streak,
  best,
  week,
  today,
  linkable = false,
}: {
  streak: number;
  best: number;
  week: WeekDay[];
  today: string;
  linkable?: boolean;
}) {
  const toBeat = best - streak;
  return (
    <section className={`${card} flex flex-col gap-2`}>
      <span className="label">Streak</span>
      <div className="flex items-baseline gap-2.5">
        <svg viewBox="0 0 24 24" className="size-7 self-center text-warn" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
          <path d="M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 0-3 0-5 1-8Z" />
        </svg>
        <span className="font-bold text-6xl leading-[0.9]">{streak}</span>
        <span className="text-muted">green {streak === 1 ? "day" : "days"}</span>
      </div>
      <span className="text-sm text-muted">
        {best === 0 ? "A green day today starts one." : toBeat > 0 ? `Best: ${best} · ${toBeat} more to beat it` : `Best: ${best} · this is your record`}
      </span>
      <div className="mt-auto grid grid-cols-7 gap-1 pt-2">
        {week.map((day, i) => {
          const isToday = day.date === today;
          const future = day.date > today;
          const full = day.total > 0 && day.done === day.total;
          const dot = (
            <>
              <span className="font-mono text-[11px] text-muted">{LETTERS[i]}</span>
              <span
                className={`size-3 rounded-full ${
                  future ? "bg-chip" : full ? "bg-good" : day.score > 0 ? "bg-warn" : "bg-line"
                } ${isToday ? "outline-2 outline-offset-2 outline-accent" : ""}`}
              />
            </>
          );
          return linkable && !future ? (
            <Link
              key={day.date}
              href={checkInHref(day.date, today)}
              title={`Check in for ${formatDay(day.date)}`}
              className="flex flex-col items-center gap-1.5 rounded-lg py-1 transition hover:bg-chip"
            >
              {dot}
            </Link>
          ) : (
            <div key={day.date} className="flex flex-col items-center gap-1.5 py-1" title={formatDay(day.date)}>
              {dot}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function PaceCard({ main, parts }: { main: WeeklyProgress; parts: WeeklyProgress[] }) {
  const gap = main.actual - main.expected;
  const pct = main.goal ? Math.min((main.actual / main.goal) * 100, 100) : 0;
  const marker = main.goal ? Math.min((main.expected / main.goal) * 100, 100) : 0;
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <div className="flex items-center justify-between">
        <span className="label">{main.target.name} this week</span>
        <PaceBadge status={main.status} />
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-bold text-5xl leading-none">{formatMinutes(main.actual)}</span>
        <span className="text-muted">of {formatMinutes(main.goal)}</span>
      </div>
      <div className="relative h-2.5 rounded-full bg-chip">
        <div className="h-full rounded-full bg-accent transition-all duration-700" style={{ width: `${pct}%` }} />
        <div className="absolute -top-1 h-[18px] w-0.5 rounded bg-foreground" style={{ left: `${marker}%` }} title="Where you should be by tonight" />
      </div>
      <span className="text-sm text-muted">
        Should be {formatMinutes(main.expected)} by tonight ·{" "}
        {Math.abs(gap) < 1 ? "right on it" : gap > 0 ? `${formatMinutes(gap)} ahead` : `${formatMinutes(-gap)} short`}
      </span>
      {parts.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {parts.map((p) => (
            <span key={p.target.id}>
              <span className="text-muted">{p.target.name}</span> {formatMinutes(p.actual)} / {formatMinutes(p.goal)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function Heatmap({
  heat,
  today,
  linkable = false,
  since,
}: {
  heat: WeekDay[];
  today: string;
  linkable?: boolean;
  since?: string;
}) {
  const start = since ?? heat.find((d) => d.score > 0)?.date ?? today;
  const past = heat.filter((d) => d.date >= start && d.date <= today && d.total > 0);
  const full = past.filter((d) => d.done === d.total).length;
  const partial = past.filter((d) => d.done < d.total && d.score > 0).length;
  const missed = past.filter((d) => d.score <= 0).length;
  const avg = past.length ? Math.round((past.reduce((a, d) => a + d.score, 0) / past.length) * 100) : 0;
  return (
    <section className={`${card} flex flex-col gap-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="label">Last {heat.length / 7} weeks</span>
        <span className="text-sm text-muted">{avg}% of each day done, on average</span>
      </div>
      <HeatGrid heat={heat} today={today} linkable={linkable} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          Less
          {HEAT_LEVELS.map((bg, i) => (
            <span key={bg} title={HEAT_KEY[i]} className="size-3 rounded-[3px]" style={{ background: bg }} />
          ))}
          More
        </span>
        <span>
          <span className="font-semibold text-foreground">{full}</span> full · <span className="font-semibold text-foreground">{partial}</span> partial ·{" "}
          <span className="font-semibold text-foreground">{missed}</span> missed
        </span>
      </div>
    </section>
  );
}

export function WeekStrip({ week, today, linkable = false }: { week: { date: string; level: number }[]; today: string; linkable?: boolean }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-label="This week">
      {week.map((day, i) => {
        const isToday = day.date === today;
        const future = day.date > today;
        const inner = (
          <>
            <span className={`text-[11px] font-bold tracking-wider ${isToday ? "opacity-80" : "text-muted"}`}>{LETTERS[i]}</span>
            <span className="text-lg font-bold">{Number(day.date.slice(8))}</span>
            <span className={`size-1.5 rounded-full ${isToday ? "bg-sun" : future ? "bg-transparent" : day.level === 2 ? "bg-good" : day.level === 1 ? "bg-warn" : "bg-line"}`} />
          </>
        );
        const cls = `flex flex-col items-center gap-0.5 rounded-2xl py-2.5 ${isToday ? "bg-accent text-on-accent" : "border border-line bg-card"} ${future ? "opacity-60" : ""}`;
        return linkable && !future ? (
          <Link key={day.date} href={checkInHref(day.date, today)} className={cls}>
            {inner}
          </Link>
        ) : (
          <div key={day.date} className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function CountdownHero({
  headline,
  sub,
  done,
  total,
  left,
}: {
  headline: string;
  sub: string;
  done: number;
  total: number;
  left: string[];
}) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <section className="photo flex min-h-[260px] flex-col justify-end gap-4 p-6 lg:min-h-[300px] lg:p-8" style={{ backgroundImage: "url(/img/sunrise.jpg)" }}>
      <div className="flex items-end justify-between gap-5">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-[11px] font-bold tracking-[0.14em] uppercase opacity-80">{sub}</span>
          <h2 className="text-3xl leading-tight font-bold tracking-tight lg:text-5xl">{headline}</h2>
          <p className="text-sm opacity-90">
            {done === total && total > 0
              ? "Every non-negotiable done. Green day."
              : left.length
                ? `${done} of ${total} done today. Left: ${new Intl.ListFormat("en-GB").format(left)}.`
                : "Nothing set for today."}
          </p>
        </div>
        <ProgressRing value={done} max={total} size={88} stroke={8} color="var(--sun)" track="rgba(255,255,255,0.3)">
          <span className="text-xl font-bold">{pct}%</span>
        </ProgressRing>
      </div>
      <Link href="/check-in" className="pop-btn self-start rounded-full bg-pop px-6 py-3 text-sm font-bold text-white">
        Log your day
      </Link>
    </section>
  );
}
