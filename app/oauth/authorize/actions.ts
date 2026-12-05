"use server";

import { redirect } from "next/navigation";
import { checkAuthorize, grantedScope, readParams, withQuery } from "@/lib/oauth/authorize";
import { CODE_TTL, clientHash, newId, signToken } from "@/lib/oauth/tokens";
import { createClient } from "@/lib/supabase/server";

export async function approve(form: FormData) {
  const params = readParams(form);
  const check = checkAuthorize(params);
  if (!check.ok) redirect(check.fatal ? "/" : check.redirect);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== process.env.COMPOUND_USER_ID) redirect("/login");

  const code = signToken(
    {
      typ: "code",
      jti: newId(),
      sub: user.id,
      cid: clientHash(params.client_id),
      redirect_uri: params.redirect_uri,
      challenge: params.code_challenge,
      scope: grantedScope(),
      client_name: check.client.name,
    },
    CODE_TTL,
  );
  redirect(withQuery(params.redirect_uri, { code, state: params.state }));
}

export async function deny(form: FormData) {
  const params = readParams(form);
  const check = checkAuthorize(params);
  if (!check.ok) redirect(check.fatal ? "/" : check.redirect);
  redirect(withQuery(params.redirect_uri, { error: "access_denied", state: params.state }));
}
