import "server-only";

import { weekdayIndex } from "../dates";
import { todayV2 } from "./streaks";
import { check, loopItems, vocabStats, type Ctx } from "./load";
import { openLoops, remindToday, vocabDone } from "./summary";

export async function buildNightly(ctx: Ctx) {
  const [checkin, vocab, items, watch, meals] = await Promise.all([
    ctx.db.from("day_checkins").select("date").eq("user_id", ctx.userId).eq("date", ctx.today).maybeSingle(),
    vocabStats(ctx, ctx.today),
    loopItems(ctx),
    ctx.db.from("watch_workouts").select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).eq("state", "pending").gte("duration_min", 15),
    ctx.db.from("food_entries").select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).eq("date", ctx.today),
  ]);
  const waiting = watch.error ? 0 : (watch.count ?? 0);
  const noMeals = !meals.error && (meals.count ?? 0) === 0;
  const checkedIn = Boolean(check(checkin));
  const vocabFinished = vocabDone(vocab);
  const due = openLoops(items, ctx.today).filter((l) => remindToday(l.age));
  const lines: string[] = [];
  const sunday = weekdayIndex(ctx.today) === 6;
  if (sunday) {
    const week = await todayV2(ctx).catch(() => null);
    if (week?.wins.length) lines.push(`Your week: ${week.wins.slice(0, 4).join(", ")}.`);
    lines.push("Open Weekly review in Loop to plan next week.");
  }
  if (!checkedIn) lines.push("Tell Claude how the day went.");
  if (!vocabFinished) lines.push(`Vocab: ${vocab.today}/${vocab.perDay} new words, ${vocab.reviewedToday ? "quiz done" : "no quiz yet"}.`);
  if (waiting) lines.push(`${waiting} watch workout${waiting === 1 ? "" : "s"} waiting for your yes or no.`);
  if (noMeals) lines.push("No meals logged today. Tell Claude what you ate.");
  if (due.length) lines.push(`Waiting on you: ${due.slice(0, 3).map((l) => `${l.title} (${l.age} days)`).join("; ")}${due.length > 3 ? ` and ${due.length - 3} more` : ""}.`);
  const title = sunday ? "Your week in Loop" : !checkedIn ? "No check-in today" : !vocabFinished ? "Vocab not done today" : waiting ? "Workouts waiting" : "Loops waiting";
  const shouldSend = sunday || !checkedIn || !vocabFinished || waiting > 0;
  return { shouldSend, title, message: lines.join("\n"), checkedIn, vocabFinished, loopsDue: due.length };
}
