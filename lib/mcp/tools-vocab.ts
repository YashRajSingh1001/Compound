import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import { addDays, formatDay, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { check, vocabStats, type Ctx } from "../v2/load";
import { vocabDone } from "../v2/summary";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

const LEITNER_DAYS = [1, 3, 7, 14, 30];

type Word = {
  id: string;
  word: string;
  meaning: string;
  example: string | null;
  part_of_speech: string | null;
  category: string | null;
  learned_on: string;
  box: number;
  next_review: string;
  times_tested: number;
  times_correct: number;
};

type Group = { name: string; count: number; brief: string };

function context(): Ctx {
  const userId = process.env.COMPOUND_USER_ID;
  if (!userId) throw new Error("COMPOUND_USER_ID is not set");
  return { db: createAdminClient(), userId, today: todayIST() };
}

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ content: [{ type: "text" as const, text: t }], isError: true });

const stableId = (seed: string) => {
  const h = createHash("sha1").update(seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const WORD_COLUMNS = "id, word, meaning, example, part_of_speech, category, learned_on, box, next_review, times_tested, times_correct";

async function groups({ db, userId }: Ctx): Promise<Group[]> {
  const rows = check(await db.from("targets").select("rules").eq("user_id", userId).eq("kind", "daily").eq("active", true)) as { rules: { vocab?: { groups?: Group[] } } }[];
  const found = rows.flatMap((r) => r.rules?.vocab?.groups ?? []);
  return found.length
    ? found
    : [
        { name: "Tech & data", count: 5, brief: "AI, machine learning, statistics and data terms a data scientist should explain clearly." },
        { name: "Professional English", count: 5, brief: "Advanced English that makes work writing and speaking sharper." },
      ];
}

async function upsertEntry(ctx: Ctx, key: string, date: string, entryText: string) {
  check(
    await ctx.db
      .from("log_entries")
      .upsert({ id: stableId(`${key}|${ctx.userId}|${date}`), user_id: ctx.userId, date, area: "study", kind: "note", text: entryText, source: "claude" }, { onConflict: "id" }),
  );
}

function wordLine(w: Word, withMeaning: boolean): string {
  return `${w.word}${w.part_of_speech ? ` (${w.part_of_speech})` : ""}${w.category ? ` · ${w.category}` : ""} · learned ${formatDay(w.learned_on)} · box ${w.box}${withMeaning ? `\n   Meaning: ${w.meaning}${w.example ? `\n   Example: ${w.example}` : ""}` : ""}`;
}

export function registerVocabTools(server: McpServer) {
  server.registerTool(
    "get_vocab_session",
    {
      title: "Start today's vocab",
      description:
        "Start Yash's daily vocab. Returns today's words if already saved, how many new words to pick in which groups, every word he already has (never repeat one), how many older words are due for a quiz, and whether today's vocab is done. If today's words aren't saved yet: pick them yourself (a level above everyday use), and for each give a plain-English meaning, an example sentence, and a short real-life story that makes it stick (e.g. gerrymandering explained with a made-up town redrawing its voting districts). Save them with add_vocab_words. Vocab is done for the day once today's words are saved and he has taken a quiz (get_vocab_quiz, then record_vocab_results).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const ctx = context();
      const [mix, stats, todayWords, known] = await Promise.all([
        groups(ctx),
        vocabStats(ctx, ctx.today),
        ctx.db.from("vocab_words").select(WORD_COLUMNS).eq("user_id", ctx.userId).eq("learned_on", ctx.today).order("created_at"),
        ctx.db.from("vocab_words").select("word").eq("user_id", ctx.userId).order("created_at", { ascending: false }).limit(1500),
      ]);
      const today = check(todayWords) as Word[];
      const knownWords = (check(known) as { word: string }[]).map((w) => w.word);
      const done = vocabDone(stats);
      return text(
        [
          `Vocab for ${formatDay(ctx.today)}: ${done ? "DONE for today" : "not done yet"} (${today.length}/${stats.perDay} new words saved, ${stats.reviewedToday ? `quiz taken (${stats.reviewedToday} answers)` : "no quiz yet"}).`,
          "",
          today.length
            ? `Today's words:\n${today.map((w, i) => `${i + 1}. ${wordLine(w, true)}`).join("\n")}`
            : `Pick ${stats.perDay} new words:\n${mix.map((g) => `- ${g.count} × ${g.name}: ${g.brief}`).join("\n")}`,
          "",
          `Due for a quiz: ${stats.due} older words. ${stats.accuracy30 === null ? "No quizzes in the last 30 days." : `${Math.round(stats.accuracy30 * 100)}% right over the last 30 days.`}`,
          "",
          `Already has ${knownWords.length} words (don't repeat any): ${knownWords.join(", ") || "none yet"}`,
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "add_vocab_words",
    {
      title: "Save today's vocab words",
      description:
        "Save the new words you just taught Yash, with meaning and example sentence. Words he already has are skipped and reported, so pick replacements for those. Each word's first quiz is due tomorrow.",
      inputSchema: z.object({
        words: z
          .array(
            z.object({
              word: z.string().min(1).max(60),
              meaning: z.string().min(1).max(600).describe("Plain-English meaning"),
              example: z.string().max(600).optional().describe("An example sentence, ideally from work or daily life"),
              part_of_speech: z.string().max(30).optional(),
              category: z.string().max(40).optional().describe('The group, e.g. "Tech & data" or "Professional English"'),
            }),
          )
          .min(1)
          .max(20),
      }),
    },
    async (args: { words: { word: string; meaning: string; example?: string; part_of_speech?: string; category?: string }[] }) => {
      const ctx = context();
      const existing = new Set(
        (check(await ctx.db.from("vocab_words").select("word").eq("user_id", ctx.userId)) as { word: string }[]).map((w) => w.word.trim().toLowerCase()),
      );
      const seen = new Set<string>();
      const fresh = args.words.filter((w) => {
        const key = w.word.trim().toLowerCase();
        if (existing.has(key) || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const skipped = args.words.filter((w) => !fresh.includes(w)).map((w) => w.word);
      if (fresh.length) {
        check(
          await ctx.db.from("vocab_words").insert(
            fresh.map((w) => ({
              user_id: ctx.userId,
              word: w.word.trim(),
              meaning: w.meaning.trim(),
              example: w.example?.trim() || null,
              part_of_speech: w.part_of_speech?.trim() || null,
              category: w.category?.trim() || null,
              learned_on: ctx.today,
              box: 1,
              next_review: addDays(ctx.today, 1),
            })),
          ),
        );
      }
      const todayWords = (check(await ctx.db.from("vocab_words").select("word").eq("user_id", ctx.userId).eq("learned_on", ctx.today).order("created_at")) as { word: string }[]).map(
        (w) => w.word,
      );
      if (todayWords.length) await upsertEntry(ctx, "vocab-new", ctx.today, `Learned ${todayWords.length} new vocab words: ${todayWords.join(", ")}`);
      const stats = await vocabStats(ctx, ctx.today);
      return text(
        `Saved ${fresh.length} word${fresh.length === 1 ? "" : "s"}${fresh.length ? `: ${fresh.map((w) => w.word).join(", ")}` : ""}.` +
          (skipped.length ? `\nAlready known, pick replacements: ${skipped.join(", ")}.` : "") +
          `\nToday: ${stats.today}/${stats.perDay} new words. ${stats.reviewedToday ? "Quiz done." : "Quiz him with get_vocab_quiz when he's ready."}`,
      );
    },
  );

  server.registerTool(
    "get_vocab_quiz",
    {
      title: "Get vocab quiz words",
      description:
        "Pick words to quiz Yash on from the last 7 or 30 days (or any number of days): words due for review first, then the ones he knows least. Meanings are included so you can grade him; never show a meaning before he answers. Ask one word at a time (or a few), let him explain or use it in a sentence, grade generously on the idea, then save every answer with record_vocab_results.",
      inputSchema: z.object({
        days: z.number().int().min(1).max(365).optional().describe("Look back this many days, e.g. 7 or 30. Default 7."),
        limit: z.number().int().min(1).max(30).optional().describe("How many words, default 10"),
        include_today: z.boolean().optional().describe("Include today's new words. Default: only if there aren't enough older ones."),
      }),
      annotations: { readOnlyHint: true },
    },
    async (args: { days?: number; limit?: number; include_today?: boolean }) => {
      const ctx = context();
      const days = args.days ?? 7;
      const limit = args.limit ?? 10;
      const rows = check(
        await ctx.db
          .from("vocab_words")
          .select(WORD_COLUMNS)
          .eq("user_id", ctx.userId)
          .gte("learned_on", addDays(ctx.today, -days))
          .lte("learned_on", ctx.today),
      ) as Word[];
      const rank = (w: Word) => [w.next_review <= ctx.today ? 0 : 1, w.box, w.learned_on] as const;
      const order = (a: Word, b: Word) => {
        const [x, y] = [rank(a), rank(b)];
        return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]);
      };
      const older = rows.filter((w) => w.learned_on < ctx.today).sort(order);
      const todays = rows.filter((w) => w.learned_on === ctx.today);
      const pick = args.include_today ? [...older, ...todays].sort(order).slice(0, limit) : [...older, ...todays].slice(0, limit);
      if (!pick.length) return text(`No words learned in the last ${days} days yet. Start with get_vocab_session.`);
      return text(
        `Quiz ${pick.length} word${pick.length === 1 ? "" : "s"} from the last ${days} day${days === 1 ? "" : "s"} (${pick.filter((w) => w.next_review <= ctx.today).length} due today). Hide the meanings until he answers:\n` +
          pick.map((w, i) => `${i + 1}. ${wordLine(w, true)}`).join("\n"),
      );
    },
  );

  server.registerTool(
    "record_vocab_results",
    {
      title: "Save vocab quiz results",
      description:
        "Save how Yash did on each quiz word. Right answers move the word to a longer gap before its next quiz (1, 3, 7, 14, then 30 days); misses send it back to tomorrow. Completes today's vocab once today's new words are saved too.",
      inputSchema: z.object({
        results: z
          .array(
            z.object({
              word: z.string().min(1).max(60),
              correct: z.boolean(),
              answer: z.string().max(600).optional().describe("What he said, briefly"),
              feedback: z.string().max(600).optional().describe("Your one-line correction or praise"),
            }),
          )
          .min(1)
          .max(30),
      }),
    },
    async (args: { results: { word: string; correct: boolean; answer?: string; feedback?: string }[] }) => {
      const ctx = context();
      const all = check(await ctx.db.from("vocab_words").select(WORD_COLUMNS).eq("user_id", ctx.userId)) as Word[];
      const byWord = new Map(all.map((w) => [w.word.trim().toLowerCase(), w]));
      const missing: string[] = [];
      let right = 0;
      const reviews: Record<string, unknown>[] = [];
      for (const r of args.results) {
        const word = byWord.get(r.word.trim().toLowerCase());
        if (!word) {
          missing.push(r.word);
          continue;
        }
        const box = r.correct ? Math.min(word.box + 1, 5) : 1;
        if (r.correct) right += 1;
        check(
          await ctx.db
            .from("vocab_words")
            .update({
              box,
              next_review: addDays(ctx.today, LEITNER_DAYS[box - 1]),
              times_tested: word.times_tested + 1,
              times_correct: word.times_correct + (r.correct ? 1 : 0),
            })
            .eq("id", word.id),
        );
        reviews.push({
          user_id: ctx.userId,
          word_id: word.id,
          reviewed_on: ctx.today,
          mode: word.next_review <= ctx.today ? "daily" : "practice",
          answer: r.answer?.trim() || "(answered in chat)",
          correct: r.correct,
          feedback: r.feedback?.trim() || null,
          box_before: word.box,
          box_after: box,
        });
      }
      if (reviews.length) check(await ctx.db.from("vocab_reviews").insert(reviews));
      const stats = await vocabStats(ctx, ctx.today);
      await upsertEntry(ctx, "vocab-quiz", ctx.today, `Vocab quiz: ${stats.reviewedToday} answers today, latest round ${right}/${reviews.length} right`);
      const misses = args.results.filter((r) => !r.correct && !missing.includes(r.word)).map((r) => r.word);
      return text(
        `Saved ${reviews.length} answers: ${right}/${reviews.length} right.${misses.length ? ` Back to tomorrow: ${misses.join(", ")}.` : ""}` +
          (missing.length ? `\nNot found in his words: ${missing.join(", ")}.` : "") +
          `\nToday's vocab: ${vocabDone(stats) ? "DONE" : `not done yet (${stats.today}/${stats.perDay} new words saved)`}.`,
      );
    },
  );
}
