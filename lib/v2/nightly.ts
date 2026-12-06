import "server-only";

import { check, loopItems, vocabStats, type Ctx } from "./load";
import { openLoops, remindToday, vocabDone } from "./summary";

export async function buildNightly(ctx: Ctx) {
  const [checkin, vocab, items] = await Promise.all([
    ctx.db.from("day_checkins").select("date").eq("user_id", ctx.userId).eq("date", ctx.today).maybeSingle(),
    vocabStats(ctx, ctx.today),
    loopItems(ctx),
  ]);
  const checkedIn = Boolean(check(checkin));
  const vocabFinished = vocabDone(vocab);
  const due = openLoops(items, ctx.today).filter((l) => remindToday(l.age));
  const lines: string[] = [];
  if (!checkedIn) lines.push("Tell Claude how the day went.");
  if (!vocabFinished) lines.push(`Vocab: ${vocab.today}/${vocab.perDay} new words, ${vocab.reviewedToday ? "quiz done" : "no quiz yet"}.`);
  if (due.length) lines.push(`Waiting on you: ${due.slice(0, 3).map((l) => `${l.title} (${l.age} days)`).join("; ")}${due.length > 3 ? ` and ${due.length - 3} more` : ""}.`);
  const title = !checkedIn ? "No check-in today" : !vocabFinished ? "Vocab not done today" : "Loops waiting";
  const shouldSend = !checkedIn || !vocabFinished;
  return { shouldSend, title, message: lines.join("\n"), checkedIn, vocabFinished, loopsDue: due.length };
}
