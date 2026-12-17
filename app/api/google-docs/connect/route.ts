import { NextResponse } from "next/server";
import { getPublicOrigin } from "mcp-handler";
import { docsAuthUrl } from "@/lib/google-docs/api";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const origin = getPublicOrigin(request);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== process.env.COMPOUND_USER_ID) {
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/api/google-docs/connect")}`);
  }
  try {
    return NextResponse.redirect(docsAuthUrl(origin, user.id));
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Couldn't start the Google Docs sign-in", { status: 500 });
  }
}
