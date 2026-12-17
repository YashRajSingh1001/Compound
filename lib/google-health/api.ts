import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "../supabase/admin";

const SCOPE_BASE = "https://www.googleapis.com/auth/googlehealth";
const SCOPES = ["activity_and_fitness.readonly", "health_metrics_and_measurements.readonly", "sleep.readonly", "profile.readonly"].map((s) => `${SCOPE_BASE}.${s}`);
const API = "https://health.googleapis.com/v4";
const STATE_TTL_MS = 10 * 60 * 1000;

export function clientCredentials() {
  const id = process.env.GOOGLE_HEALTH_CLIENT_ID?.trim();
  const secret = process.env.GOOGLE_HEALTH_CLIENT_SECRET?.trim();
  if (!id || !secret) throw new Error("GOOGLE_HEALTH_CLIENT_ID and GOOGLE_HEALTH_CLIENT_SECRET must be set in Vercel");
  return { id, secret };
}

function stateKey(): string {
  const key = process.env.MCP_OAUTH_SECRET;
  if (!key || key.length < 32) throw new Error("MCP_OAUTH_SECRET is not set");
  return key;
}

const sign = (body: string) => createHmac("sha256", stateKey()).update(body).digest("base64url");

export function makeState(userId: string, purpose = "health"): string {
  const body = Buffer.from(JSON.stringify({ u: userId, p: purpose, exp: Date.now() + STATE_TTL_MS })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readState(state: string | null): string | null {
  if (!state) return null;
  const [body, signature] = state.split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { u?: string; exp?: number };
    return claims.u && claims.exp && claims.exp > Date.now() ? claims.u : null;
  } catch {
    return null;
  }
}

export function statePurpose(state: string | null): string | null {
  if (!readState(state) || !state) return null;
  try {
    const claims = JSON.parse(Buffer.from(state.split(".")[0], "base64url").toString("utf8")) as { p?: string };
    return claims.p ?? "health";
  } catch {
    return null;
  }
}

export const callbackUrl = (origin: string) => `${origin}/api/google-health/callback`;

export function authUrl(origin: string, userId: string): string {
  const { id } = clientCredentials();
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: SCOPES.join(" "),
    state: makeState(userId),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenReply = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };

export async function tokenRequest(form: Record<string, string>): Promise<TokenReply> {
  const { id, secret } = clientCredentials();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, ...form }),
  });
  const data = (await response.json().catch(() => ({}))) as TokenReply;
  if (!response.ok || data.error) throw new Error(`Google sign-in said: ${data.error_description ?? data.error ?? response.status}`);
  return data;
}

export async function connectWithCode(code: string, origin: string, userId: string): Promise<void> {
  const data = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: callbackUrl(origin) });
  if (!data.refresh_token) throw new Error("Google didn't send a refresh token. Remove Loop at myaccount.google.com/permissions and connect again.");
  const { error } = await createAdminClient()
    .from("google_health_tokens")
    .upsert({
      user_id: userId,
      refresh_token: data.refresh_token,
      access_token: data.access_token ?? null,
      expires_at: new Date(Date.now() + (data.expires_in ?? 3600) * 1000).toISOString(),
      scope: data.scope ?? null,
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  if (error) throw new Error(error.message);
}

export async function accessToken(userId: string): Promise<string> {
  const db = createAdminClient();
  const { data, error } = await db.from("google_health_tokens").select("refresh_token, access_token, expires_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Google Health isn't connected yet. Open /api/google-health/connect while signed in to Loop.");
  if (data.access_token && data.expires_at && new Date(data.expires_at).getTime() - Date.now() > 60_000) return data.access_token;
  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: data.refresh_token });
  if (!fresh.access_token) throw new Error("Google didn't return an access token");
  await db
    .from("google_health_tokens")
    .update({ access_token: fresh.access_token, expires_at: new Date(Date.now() + (fresh.expires_in ?? 3600) * 1000).toISOString(), updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  return fresh.access_token;
}

export async function healthFetch<T>(userId: string, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const token = await accessToken(userId);
  const response = await fetch(`${API}/${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Google Health ${response.status} on ${path.split("?")[0]}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}
