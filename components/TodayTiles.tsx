import type { Habit } from "@/lib/v2/streaks";
import { formatMinutes } from "@/lib/dates";

const STYLE: Record<string, string> = {
  study: "bg-[#2B6CB0] text-white",
  gym: "bg-good text-white",
  runs: "bg-[#0E6B6B] text-white",
  vocab: "bg-[#6B46C1] text-white",
  journal: "border border-line bg-card text-foreground",
  checkin: "border border-line bg-card text-foreground",
};

export function TodayTiles({ habits }: { habits: Habit[] }) {
  return (
    <section aria-label="Today" className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
      {habits.map((h) => {
        const mins = h.valueUnit === "min";
        const big = h.cadence === "weekly" ? `${h.have} / ${h.need}` : mins ? formatMinutes(h.have) : h.met ? "Done" : "Not yet";
        const small =
          h.cadence === "weekly"
            ? `days this week · ${h.current} ${h.current === 1 ? "week" : "weeks"} in a row`
            : mins
              ? `of ${formatMinutes(h.need)} · ${h.current} ${h.current === 1 ? "day" : "days"} in a row`
              : `${h.current} ${h.current === 1 ? "day" : "days"} in a row`;
        return (
          <div key={h.key} className={`flex min-h-[112px] flex-col justify-between rounded-[18px] p-4 ${STYLE[h.key] ?? "border border-line bg-card"}`}>
            <span className="text-sm font-semibold">{h.label}</span>
            <div>
              <div className="text-[28px] leading-tight font-extrabold">{big}</div>
              <div className="text-[13px] opacity-80">{small}</div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
