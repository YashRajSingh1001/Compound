"use server";

import { revalidatePath } from "next/cache";
import { RATINGS, type Rating } from "@/lib/v2/summary";
import { webCtx } from "@/lib/v2/web";

export async function rateDay(formData: FormData) {
  const rating = String(formData.get("rating") ?? "") as Rating;
  if (!(RATINGS as readonly string[]).includes(rating)) return;
  const ctx = await webCtx();
  const { error } = await ctx.db
    .from("day_checkins")
    .upsert({ user_id: ctx.userId, date: ctx.today, rating, verdict: "Rated in the app" }, { onConflict: "user_id,date", ignoreDuplicates: false });
  if (error) throw new Error(error.message);
  revalidatePath("/check-in");
  revalidatePath("/");
}
