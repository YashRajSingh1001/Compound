import { Suspense } from "react";
import { AddVision, VisionCard } from "@/components/Vision";
import { getToday } from "@/lib/data";
import { loadVision } from "@/lib/vision-data";

export default function VisionPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-chip" aria-label="Loading vision board" />}>
      <Vision />
    </Suspense>
  );
}

async function Vision() {
  const today = await getToday();
  const { items, targets } = await loadVision(today);
  const open = items.filter((i) => !i.achieved_at).length;

  return (
    <>
      <header className="photo flex flex-col gap-1 min-h-[150px] justify-end p-6 lg:min-h-[190px] lg:p-8" style={{ backgroundImage: "url(/img/sunrise.jpg)" }}>
        <span className="text-[11px] font-bold tracking-[0.14em] uppercase opacity-80">
          {open} {open === 1 ? "goal" : "goals"} in sight · {items.length - open} achieved
        </span>
        <h1 className="font-bold text-3xl tracking-tight lg:text-4xl">Vision</h1>
        <p className="font-bold text-xl opacity-90">See it every day. Then go do the work.</p>
      </header>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <VisionCard key={item.id} item={item} today={today} targets={targets} />
        ))}
        <AddVision targets={targets} />
      </div>
    </>
  );
}
