import Link from "next/link";
import { signOut } from "@/app/login/actions";
import type { DaySnapshot } from "@/lib/snapshot";
import type { VisionCardData } from "@/lib/vision";
import { lineOfTheDay } from "@/lib/quotes";
import type { TodayV2 } from "@/lib/v2/streaks";
import { GymPlan } from "./GymPlan";
import { HabitTiles } from "./HabitTiles";
import { TaskList } from "./TaskList";
import { Wins } from "./Wins";
import { CountdownHero, TodayHeader, WeekStrip } from "./TodayHeader";
import { VisionBanner } from "./VisionBanner";

const card = "rounded-[20px] border border-line bg-card p-5";

export function TodayView({
  day,
  v2,
  demo = false,
  vision = null,
}: {
  day: DaySnapshot;
  v2: TodayV2;
  demo?: boolean;
  vision?: VisionCardData | null;
}) {
  const daily = v2.habits.filter((h) => h.cadence === "daily");
  const doneNow = v2.habits.filter((h) => h.doneToday || (h.cadence === "weekly" && h.met));
  const left = v2.habits.filter((h) => !(h.doneToday || (h.cadence === "weekly" && h.met))).map((h) => h.label);
  const next = v2.nextDeadline;
  const headline = next ? `${next.title} ${next.daysLeft === 0 ? "is today" : `in ${next.daysLeft} ${next.daysLeft === 1 ? "day" : "days"}`}` : "Small days, stacked up";
  const heroSub = next ? "Next deadline" : lineOfTheDay(day.date);
  const openTasks = day.tasks.filter((t) => t.status !== "done").length;
  const best = Math.max(0, ...daily.map((h) => h.current));

  return (
    <>
      <TodayHeader date={day.date} showToggle={!demo} />
      <WeekStrip week={v2.week} today={day.date} linkable={!demo} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-12">
          <CountdownHero headline={headline} sub={heroSub} done={doneNow.length} total={v2.habits.length} left={left} />
        </div>

        <div className="lg:col-span-12">
          <Wins wins={v2.wins} />
        </div>

        <div className="lg:col-span-12">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="label">Your streaks</span>
            {best > 0 && <span className="text-xs text-muted">Longest daily run right now: {best}</span>}
          </div>
          <HabitTiles habits={v2.habits} />
        </div>

        {v2.plan.length > 0 && (
          <div className="lg:col-span-12">
            <GymPlan plan={v2.plan} gymDone={v2.habits.find((h) => h.key === "gym")?.have ?? 0} gymNeed={v2.habits.find((h) => h.key === "gym")?.need ?? 3} />
          </div>
        )}

        {vision && (
          <div className="lg:col-span-12">
            <VisionBanner item={vision} today={day.date} />
          </div>
        )}

        <section className={`${card} flex flex-col gap-2 lg:col-span-12`}>
          <div className="flex items-baseline justify-between">
            <span className="label">To-do</span>
            <Link href="/todo" className="text-sm font-medium text-accent">
              {openTasks} open →
            </Link>
          </div>
          <TaskList tasks={day.tasks} date={day.date} areas={day.areas} flat />
        </section>
      </div>

      {!demo && (
        <div className="flex justify-center gap-6 text-xs text-muted">
          <Link href="/export" className="hover:text-foreground">
            Export data
          </Link>
          <form action={signOut}>
            <button className="hover:text-foreground">Sign out</button>
          </form>
        </div>
      )}
    </>
  );
}
