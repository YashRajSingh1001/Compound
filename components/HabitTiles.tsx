import type { Habit } from "@/lib/v2/streaks";
import { formatMinutes } from "@/lib/dates";
import { Meter } from "@/components/k";

export function HabitTiles({ habits }: { habits: Habit[] }) {
  return (
    <section aria-label="Streaks" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {habits.map((h) => {
        const have = h.valueUnit === "min" ? formatMinutes(h.have) : String(h.have);
        const need = h.valueUnit === "min" ? formatMinutes(h.need) : String(h.need);
        const line = h.cadence === "weekly" ? `${h.have} of ${h.need} this week` : h.valueUnit === "min" ? `${have} of ${need} today` : h.met ? "Done today" : "Not yet today";
        return (
          <div key={h.key} className="flex flex-col gap-2 rounded-[18px] border border-line bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-[0.1em] text-muted uppercase">{h.label}</span>
              {h.met && <span className="rounded-full bg-good-soft px-2 py-0.5 text-[11px] font-bold text-good">{h.cadence === "weekly" ? "week done" : "done"}</span>}
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl leading-none font-bold">{h.current}</span>
              <span className="text-sm text-muted">
                {h.unit}
                {h.current === 1 ? "" : "s"} in a row
              </span>
            </div>
            <Meter value={h.have} max={h.need} tone={h.met ? "good" : "accent"} />
            <div className="flex justify-between text-xs text-muted">
              <span>{line}</span>
              <span>Best {h.best}</span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
