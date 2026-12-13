import type { TodayV2 } from "@/lib/v2/streaks";

const DAY = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });

export function GymPlan({ plan, gymDone, gymNeed }: { plan: TodayV2["plan"]; gymDone: number; gymNeed: number }) {
  if (!plan.length) return null;
  const today = plan.find((p) => p.isToday);
  const next = plan.find((p) => !p.past && !p.isToday && !p.done);
  const line = today && !today.done ? `Today: ${today.focus}` : today?.done ? "Today's session is done" : next ? `Next: ${DAY(next.date)}, ${next.focus}` : "That's the plan for this week";
  return (
    <section className="rounded-[20px] border border-line bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="label">Gym plan</span>
        <span className="text-xs text-muted">
          {gymDone} of {gymNeed} done this week
        </span>
      </div>
      <p className="mt-2 text-xl font-bold">{line}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {plan.map((p) => (
          <div key={p.date} className={`rounded-2xl px-3 py-2.5 text-sm ${p.done ? "bg-good-soft text-good" : p.isToday ? "bg-accent text-on-accent" : "bg-chip text-muted"}`}>
            <div className="text-[11px] font-bold tracking-wider uppercase">{DAY(p.date)}{p.done ? " ✓" : ""}</div>
            <div className="font-semibold first-letter:uppercase">{p.focus}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Days can move. Any three gym days in the week keep the streak.</p>
    </section>
  );
}
