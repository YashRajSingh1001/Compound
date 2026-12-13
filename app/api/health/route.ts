import { connection } from "next/server";
import { version } from "@/package.json";
import { createAdminClient } from "@/lib/supabase/admin";

async function checkDatabase(): Promise<{ db: "ok" | "error"; detail?: string }> {
  try {
    const { error } = await createAdminClient().from("areas").select("id", { head: true, count: "exact" }).limit(1);
    return error ? { db: "error", detail: error.message } : { db: "ok" };
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : "";
    return { db: "error", detail: `${error instanceof Error ? error.message : String(error)}${cause}` };
  }
}

export async function GET() {
  await connection();
  const started = Date.now();
  const database = await checkDatabase();
  return Response.json(
    {
      ok: database.db === "ok",
      ...database,
      db_ms: Date.now() - started,
      region: process.env.VERCEL_REGION ?? null,
      version,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      checked_at: new Date().toISOString(),
    },
    { status: database.db === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
