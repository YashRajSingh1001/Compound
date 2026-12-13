import { Suspense } from "react";
import { HabitTiles } from "@/components/HabitTiles";
import { Empty, Page, Panel } from "@/components/k";
import { Skeleton } from "@/components/k/Skeleton";
import { entriesBetween } from "@/lib/v2/load";
import { todayV2 } from "@/lib/v2/streaks";
import { RATINGS } from "@/lib/v2/summary";
import { webCtx } from "@/lib/v2/web";
import { rateDay } from "./actions";

export const maxDuration = 60;

export default function CheckInPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <CheckIn />
    </Suspense>
  );
}

const FACE: Record<string, string> = { Great: "bg-good-soft text-good", Good: "bg-accent-soft text-accent", Okay: "bg-warn-soft text-warn", Bad: "bg-chip text-muted" };

async function CheckIn() {
  const ctx = await webCtx();
  const [v2, entries, checkin] = await Promise.all([
    todayV2(ctx),
    entriesBetween(ctx, ctx.today, ctx.today),
    ctx.db.from("day_checkins").select("rating").eq("user_id", ctx.userId).eq("date", ctx.today).maybeSingle(),
  ]);
  const rated = (checkin.data as { rating: string } | null)?.rating ?? null;
  const done = v2.habits.filter((h) => h.doneToday || (h.cadence === "weekly" && h.met)).length;

  return (
    <Page image="sunrise" title="Evening check-in" sub={`${done} of ${v2.habits.length} habits done today`}>
      <Panel title="How was the day?">
        <form action={rateDay} className="flex flex-wrap gap-2">
          {RATINGS.map((r) => (
            <button
              key={r}
              name="rating"
              value={r}
              className={`pop-btn rounded-full px-5 py-2.5 text-sm font-bold ${FACE[r]} ${rated === r ? "ring-2 ring-accent" : ""}`}
            >
              {r}
            </button>
          ))}
        </form>
        {rated && <p className="mt-3 text-sm text-muted">Checked in as {rated}. You can change it any time tonight.</p>}
      </Panel>

      <HabitTiles habits={v2.habits} />

      <Panel title="What you logged today">
        {entries.length === 0 ? (
          <Empty>Nothing yet. Tell Claude what you did and it shows up here.</Empty>
        ) : (
          <ul className="flex flex-col">
            {entries.map((e) => (
              <li key={e.id} className="flex items-baseline justify-between gap-3 border-t border-line py-2.5 text-sm first:border-t-0">
                <span>{e.text}</span>
                <span className="text-xs whitespace-nowrap text-muted">
                  {e.kind}
                  {e.minutes ? ` · ${e.minutes} min` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <p className="text-center text-xs text-muted">Journal, vocab, meals and workouts are logged by talking to Claude. This page just shows the result.</p>
    </Page>
  );
}
