import { Suspense } from "react";
import { TodayView } from "@/components/TodayView";
import { getToday, loadDay } from "@/lib/data";
import { todayV2 } from "@/lib/v2/streaks";
import { webCtx } from "@/lib/v2/web";
import { visionOfTheDay } from "@/lib/vision";
import { loadVision } from "@/lib/vision-data";

export const maxDuration = 60;

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <Today />
    </Suspense>
  );
}

function TodaySkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-1 gap-4 lg:grid-cols-12" aria-label="Loading your day">
      <div className="h-20 rounded-[20px] bg-chip lg:col-span-12" />
      <div className="h-48 rounded-[20px] bg-chip lg:col-span-5" />
      <div className="h-48 rounded-[20px] bg-chip lg:col-span-3" />
      <div className="h-48 rounded-[20px] bg-chip lg:col-span-4" />
      <div className="h-24 rounded-[20px] bg-chip lg:col-span-12" />
    </div>
  );
}

async function Today() {
  const today = await getToday();
  const ctx = await webCtx();
  const [day, vision, v2] = await Promise.all([loadDay(today), todaysVision(today), todayV2(ctx)]);
  return <TodayView day={day} v2={v2} vision={vision} />;
}

async function todaysVision(today: string) {
  try {
    return visionOfTheDay((await loadVision(today)).items, today);
  } catch {
    return null;
  }
}
