import { connection } from "next/server";
import { Suspense } from "react";
import { BottomNav, SideRail } from "@/components/BottomNav";
import { SideCountdown } from "@/components/SideCountdown";
import { TimeZoneSync } from "@/components/TimeZoneSync";
import { formatDay, todayIST } from "@/lib/dates";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1">
      <TimeZoneSync />
      <Suspense fallback={<SideRail />}>
        <Rail />
      </Suspense>
      <main className="mx-auto flex w-full max-w-lg min-w-0 flex-1 flex-col gap-5 px-4 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-32 lg:max-w-[1180px] lg:px-8 lg:pt-8 lg:pb-12">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}

async function Rail() {
  await connection();
  return (
    <SideRail
      date={formatDay(todayIST())}
      footer={
        <Suspense fallback={null}>
          <SideCountdown />
        </Suspense>
      }
    />
  );
}
