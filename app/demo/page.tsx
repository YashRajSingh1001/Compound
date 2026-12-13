import { Suspense } from "react";
import { TodayView } from "@/components/TodayView";
import { getToday } from "@/lib/data";
import { demoInput } from "@/lib/demo";
import { addDays, weekStart } from "@/lib/dates";
import { buildDay } from "@/lib/snapshot";
import type { TodayV2 } from "@/lib/v2/streaks";

export const metadata = { title: "Loop · demo" };

export default function DemoTodayPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-chip" />}>
      <DemoToday />
    </Suspense>
  );
}

async function DemoToday() {
  const today = await getToday();
  const day = buildDay(demoInput(today));
  const mon = weekStart(today);
  const v2: TodayV2 = {
    wins: ["2 gym days this week", "2 runs this week", "3h 40m of study", "Vocab on 5 days", "Vocab: 7 days in a row", "Runs target hit for the week"],
    plan: [
      { date: addDays(mon, 1), focus: "chest and back", done: true, isToday: false, past: true },
      { date: addDays(mon, 3), focus: "legs", done: false, isToday: false, past: false },
      { date: addDays(mon, 6), focus: "shoulders and arms", done: false, isToday: false, past: false },
    ],
    nextDeadline: { title: "Cloud ML certification", daysLeft: 21 },
    week: Array.from({ length: 7 }, (_, i) => ({ date: addDays(mon, i), level: addDays(mon, i) > today ? 0 : i % 3 === 2 ? 1 : 2 })),
    habits: [
      { key: "gym", label: "Gym", cadence: "weekly", current: 4, best: 6, unit: "week", have: 2, need: 3, valueUnit: "count", doneToday: false, met: false },
      { key: "runs", label: "Runs", cadence: "weekly", current: 2, best: 5, unit: "week", have: 2, need: 2, valueUnit: "count", doneToday: false, met: true },
      { key: "study", label: "Study", cadence: "daily", current: 6, best: 11, unit: "day", have: 60, need: 150, valueUnit: "min", doneToday: false, met: false },
      { key: "vocab", label: "Vocab", cadence: "daily", current: 9, best: 14, unit: "day", have: 1, need: 1, valueUnit: "count", doneToday: true, met: true },
      { key: "journal", label: "Journal", cadence: "daily", current: 3, best: 8, unit: "day", have: 0, need: 1, valueUnit: "count", doneToday: false, met: false },
      { key: "checkin", label: "Evening check-in", cadence: "daily", current: 5, best: 12, unit: "day", have: 0, need: 1, valueUnit: "count", doneToday: false, met: false },
    ],
  };
  return <TodayView day={day} v2={v2} demo />;
}
