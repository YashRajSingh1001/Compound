import type { Item, Pace } from "@/lib/v2/plan";
import { Badge, Meter, type Tone } from "@/components/k";

const TONE: Record<Pace, Tone> = { done: "good", ahead: "good", on_pace: "neutral", behind: "warn", upcoming: "neutral" };
const LABEL: Record<Pace, string> = { done: "done", ahead: "ahead", on_pace: "on pace", behind: "a bit behind", upcoming: "later" };

export function ItemRow({ item }: { item: Item }) {
  const showBar = item.need != null && item.need > 0 && item.cadence !== "once";
  return (
    <div className="flex flex-col gap-2 rounded-[16px] border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{item.title}</span>
            {item.must_hit && <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold tracking-wide text-background uppercase">must</span>}
          </div>
          <div className="mt-0.5 text-sm text-muted">{item.line}</div>
        </div>
        <Badge tone={TONE[item.pace]}>{LABEL[item.pace]}</Badge>
      </div>
      {showBar && <Meter value={item.have} max={item.need ?? 1} tone={item.pace === "done" ? "good" : "accent"} />}
    </div>
  );
}
