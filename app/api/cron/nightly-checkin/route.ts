import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { todayIST } from "@/lib/dates";
import { sendPush } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Ctx } from "@/lib/v2/load";
import { buildNightly } from "@/lib/v2/nightly";

function authorised(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || expected.length < 24) return false;
  const given = request.headers.get("x-cron-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: Request) {
  await connection();
  if (!authorised(request)) return Response.json({ error: "unauthorised" }, { status: 401 });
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
