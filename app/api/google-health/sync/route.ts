import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { todayIST } from "@/lib/dates";
import { syncHealth } from "@/lib/google-health/sync";

function allowed(request: Request): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return false;
  const given = (request.headers.get("x-cron-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "").trim();
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  await connection();
  if (!allowed(request)) return Response.json({ error: "unauthorised" }, { status: 401 });
  const userId = process.env.COMPOUND_USER_ID;
  if (!userId) return Response.json({ error: "COMPOUND_USER_ID is not set" }, { status: 500 });
  try {
    return Response.json(await syncHealth(userId, todayIST(), 3));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 502 });
  }
}
