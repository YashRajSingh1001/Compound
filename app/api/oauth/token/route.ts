import { getPublicOrigin } from "mcp-handler";
import {
  ACCESS_TTL,
  MCP_PATH,
  REFRESH_TTL,
  clientHash,
  newId,
  pkceMatches,
  readToken,
  signToken,
  type CodeClaims,
  type RefreshClaims,
} from "@/lib/oauth/tokens";
import { createAdminClient } from "@/lib/supabase/admin";

const RETRY_GRACE_MS = 60_000;
const headers = { "Cache-Control": "no-store", Pragma: "no-cache" };

const oauthError = (error: string, description: string, status = 400) =>
  Response.json({ error, error_description: description }, { status, headers });

type Grant = { id: string; user: string; client: string; scope: string; refresh: string };

function issue(origin: string, grant: Grant) {
  const base = { sub: grant.user, gid: grant.id, cid: grant.client, scope: grant.scope };
  return Response.json(
    {
      access_token: signToken({ typ: "access", ...base, aud: `${origin}${MCP_PATH}` }, ACCESS_TTL),
      token_type: "Bearer",
      expires_in: ACCESS_TTL,
      refresh_token: signToken({ typ: "refresh", ...base, rid: grant.refresh }, REFRESH_TTL),
      scope: grant.scope,
    },
    { headers },
  );
}

async function exchangeCode(form: FormData, origin: string) {
  const field = (name: string) => String(form.get(name) ?? "");
  const code = readToken<CodeClaims>(field("code"), "code");
  if (!code) return oauthError("invalid_grant", "The code is invalid or has expired");
  if (code.cid !== clientHash(field("client_id"))) return oauthError("invalid_grant", "The code was issued to a different client");
  if (code.redirect_uri !== field("redirect_uri")) return oauthError("invalid_grant", "redirect_uri doesn't match the sign-in request");
  if (!pkceMatches(field("code_verifier"), code.challenge)) return oauthError("invalid_grant", "PKCE verification failed");
  if (code.sub !== process.env.COMPOUND_USER_ID) return oauthError("invalid_grant", "Unknown account");

  const db = createAdminClient();
  const refresh = newId();
  const { data, error } = await db
    .from("oauth_grants")
    .insert({ user_id: code.sub, client_hash: code.cid, client_name: code.client_name, scope: code.scope, code_id: code.jti, refresh_id: refresh })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      await db.from("oauth_grants").update({ revoked_at: new Date().toISOString() }).eq("code_id", code.jti);
      return oauthError("invalid_grant", "The code was already used");
    }
    console.error("oauth grant insert failed:", error.message);
    return oauthError("server_error", "Couldn't save the sign-in", 500);
  }
  return issue(origin, { id: data.id, user: code.sub, client: code.cid, scope: code.scope, refresh });
}

async function refreshTokens(form: FormData, origin: string) {
  const token = readToken<RefreshClaims>(String(form.get("refresh_token") ?? ""), "refresh");
  if (!token) return oauthError("invalid_grant", "The refresh token is invalid or has expired");
  const clientId = String(form.get("client_id") ?? "");
  if (clientId && clientHash(clientId) !== token.cid) return oauthError("invalid_grant", "The refresh token belongs to a different client");

  const db = createAdminClient();
  const { data: grant, error } = await db
    .from("oauth_grants")
    .select("id, refresh_id, previous_refresh_id, refreshed_at, revoked_at")
    .eq("id", token.gid)
    .maybeSingle();
  if (error) {
    console.error("oauth grant lookup failed:", error.message);
    return oauthError("server_error", "Couldn't check the sign-in", 500);
  }
  if (!grant || grant.revoked_at) return oauthError("invalid_grant", "Access was revoked. Reconnect Compound in Claude.");

  const now = new Date();
  const current = grant.refresh_id === token.rid;
  const retry =
    grant.previous_refresh_id === token.rid &&
    grant.refreshed_at !== null &&
    now.getTime() - new Date(grant.refreshed_at).getTime() < RETRY_GRACE_MS;
  if (!current && !retry) {
    await db.from("oauth_grants").update({ revoked_at: now.toISOString() }).eq("id", grant.id);
    return oauthError("invalid_grant", "This refresh token was already used. Reconnect Compound in Claude.");
  }

  const refresh = newId();
  const { data: rotated } = await db
    .from("oauth_grants")
    .update({ refresh_id: refresh, previous_refresh_id: current ? token.rid : grant.previous_refresh_id, refreshed_at: now.toISOString() })
    .eq("id", grant.id)
    .eq("refresh_id", grant.refresh_id)
    .select("id");
  if (!rotated?.length) return oauthError("invalid_grant", "This refresh token was already used");
  return issue(origin, { id: grant.id, user: token.sub, client: token.cid, scope: token.scope, refresh });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return oauthError("invalid_request", "Send the request as application/x-www-form-urlencoded");
  }
  const origin = getPublicOrigin(request);
  const grantType = form.get("grant_type");
  if (grantType === "authorization_code") return exchangeCode(form, origin);
  if (grantType === "refresh_token") return refreshTokens(form, origin);
  return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token");
}
