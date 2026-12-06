import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { todayIST } from "@/lib/dates";
import { sendPush } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Ctx } from "@/lib/v2/load";
import { buildNightly } from "@/lib/v2/nightly";

function authorise(request: Request): string | null {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return "CRON_SECRET is not set on the server";
  if (expected.length < 16) return "CRON_SECRET on the server is shorter than 16 characters";
  const given = (request.headers.get("x-cron-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "").trim();
  if (!given) return "no x-cron-secret header was sent";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return `the secret sent is ${a.length} characters, the server's is ${b.length}`;
  return timingSafeEqual(a, b) ? null : "the secret sent doesn't match the server's";
}

async function handle(request: Request) {
  await connection();
  const problem = authorise(request);
  if (problem) return Response.json({ error: "unauthorised", reason: problem }, { status: 401 });
  const userId = process.env.COMPOUND_USER_ID;
  if (!userId) return Response.json({ error: "COMPOUND_USER_ID is not set" }, { status: 500 });
  const ctx: Ctx = { db: createAdminClient(), userId, today: todayIST() };
  const nightly = await buildNightly(ctx);
  const dry = new URL(request.url).searchParams.has("dry");
  if (!nightly.shouldSend || dry) return Response.json({ ...nightly, sent: false, dry, date: ctx.today });
  try {
    await sendPush({ title: nightly.title, message: nightly.message, tags: ["memo"] });
  } catch (error) {
    return Response.json({ ...nightly, sent: false, error: error instanceof Error ? error.message : String(error) }, { status: 502 });
  }
  return Response.json({ ...nightly, sent: true, date: ctx.today });
}

export { handle as GET, handle as POST };
