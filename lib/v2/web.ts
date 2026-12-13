import "server-only";

import { redirect } from "next/navigation";
import { createAdminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";
import { getToday } from "../data";
import type { Ctx } from "./load";

export async function webCtx(): Promise<Ctx> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  const userId = process.env.COMPOUND_USER_ID ?? String(data.claims.sub);
  return { db: createAdminClient(), userId, today: await getToday() };
}
