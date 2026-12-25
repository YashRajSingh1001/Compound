import { formatMinutes } from "@/lib/dates";
import { TIER_THREE } from "@/lib/tiers";
import type { TodayV2 } from "@/lib/v2/streaks";
import { Meter } from "@/components/k";

export function TierCards({ v2, dueTomorrow }: { v2: TodayV2; dueTomorrow: string[] }) {
  const study = v2.habits.find((h) => h.key === "study");
  const maintain = v2.habits.filter((h) => ["gym", "runs", "journal", "checkin"].includes(h.key));
  const next = v2.nextDeadline;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[18px] bg-[#1B1530] p-4 text-[#F5F1FF]">
        <div className="text-[11px] font-semibold tracking-[0.08em] text-white/60 uppercase">Tier 1: protect</div>
        {study && (
          <>
            <div className="mt-2 flex justify-between text-base font-semibold">
              <span>Study</span>
              <span className="whitespace-nowrap">
                {formatMinutes(study.have)} / {formatMinutes(study.need)}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-white/15">
              <div className="h-2 rounded-full bg-sun" style={{ width: `${Math.min(100, Math.max(study.have > 0 ? 3 : 0, (study.have / Math.max(1, study.need)) * 100))}%` }} />
            </div>
          </>
        )}
        {next && (
          <div className="mt-3 flex justify-between text-base font-semibold">
            <span className="min-w-0 truncate pr-3">{next.title}</span>
            <span className="shrink-0">{next.daysLeft === 0 ? "today" : `${next.daysLeft} d`}</span>
          </div>
        )}
      </div>

      <div className="rounded-[18px] border border-line bg-card p-4">
        <div className="label">Tier 2: maintain</div>
        <div className="mt-2 flex flex-col gap-2.5">
          {maintain.map((h) => (
            <div key={h.key} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[15px] font-semibold">
                <span>{h.label}</span>
                <span className="font-medium text-muted">{h.cadence === "weekly" ? `${h.have} / ${h.need}` : h.met ? "done" : "to do"}</span>
              </div>
              {h.cadence === "weekly" && <Meter value={h.have} max={h.need} tone={h.met ? "good" : "accent"} />}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-[18px] border border-dashed border-line bg-chip p-4">
        <div className="label">{TIER_THREE.title}</div>
        <div className="mt-1.5 text-sm leading-relaxed">{TIER_THREE.items.join(", ")}</div>
      </div>

      <div className="flex items-center justify-between rounded-[18px] border border-line bg-card p-4">
        <div className="min-w-0">
          <div className="text-[15px] font-bold">Due tomorrow</div>
          <div className="truncate text-sm text-muted">{dueTomorrow.length ? dueTomorrow.slice(0, 2).join(", ") : "Nothing yet"}</div>
        </div>
        <span className="text-[26px] font-extrabold">{dueTomorrow.length}</span>
      </div>
    </div>
  );
}
