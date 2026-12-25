import Link from "next/link";
import { webCtx } from "@/lib/v2/web";

type Goal = { title: string; deadline: string; status: string | null; current: number | null; target: number | null; kind: string };

async function load(): Promise<{ title: string; days: number; pct: number | null } | null> {
  try {
    const ctx = await webCtx();
    const { data } = await ctx.db
      .from("goals")
      .select("title, deadline, status, current, target, kind")
      .eq("user_id", ctx.userId)
      .not("deadline", "is", null)
      .gte("deadline", ctx.today)
      .order("deadline")
      .limit(8);
    const goal = ((data ?? []) as Goal[]).find((g) => g.status !== "done");
    if (!goal) return null;
    const days = Math.round((Date.parse(goal.deadline) - Date.parse(ctx.today)) / 86400000);
    const pct = goal.kind === "number" && goal.target ? Math.min(100, Math.round(((goal.current ?? 0) / goal.target) * 100)) : null;
    return { title: goal.title, days, pct };
  } catch {
    return null;
  }
}

export async function SideCountdown() {
  const goal = await load();
  return goal ? <Card title={goal.title} days={goal.days} pct={goal.pct} /> : <Check />;
}

function Card({ title, days, pct }: { title: string; days: number; pct: number | null }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-[14px] bg-white/[0.07] p-3.5">
        <div className="truncate text-[11px] font-semibold tracking-[0.08em] text-white/60 uppercase">{title}</div>
        <div className="mt-1 text-[26px] leading-tight font-extrabold text-white">{days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`}</div>
        {pct !== null && (
          <div className="mt-2 h-1.5 rounded-full bg-white/15">
            <div className="h-1.5 rounded-full bg-sun" style={{ width: `${Math.max(pct, 3)}%` }} />
          </div>
        )}
      </div>
      <Check />
    </div>
  );
}

function Check() {
  return (
    <Link href="/check-in" className="block rounded-[12px] bg-sun py-3 text-center text-[15px] font-bold text-[#1B1530] transition hover:brightness-95">
      Night check-in
    </Link>
  );
}
