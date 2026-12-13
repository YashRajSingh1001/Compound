import { NextResponse } from "next/server";
import { getPublicOrigin } from "mcp-handler";
import { authUrl } from "@/lib/google-health/api";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== process.env.COMPOUND_USER_ID) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/api/google-health/connect")}`);
  }
  try {
    return NextResponse.redirect(authUrl(origin, user.id));
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Couldn't start the Google Health sign-in", { status: 500 });
  }
}
