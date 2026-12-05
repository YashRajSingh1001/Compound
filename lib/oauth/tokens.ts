import "server-only";

import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const SCOPE = "compound";
export const MCP_PATH = "/api/mcp";
export const ACCESS_TTL = 60 * 60;
export const REFRESH_TTL = 90 * 24 * 60 * 60;
export const CODE_TTL = 120;
export const CLIENT_TTL = 10 * 365 * 24 * 60 * 60;

const HOSTED_CALLBACKS = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];

export type ClientClaims = { typ: "client"; redirect_uris: string[]; name: string };
export type CodeClaims = {
  typ: "code";
  jti: string;
  sub: string;
  cid: string;
  redirect_uri: string;
  challenge: string;
  scope: string;
  client_name: string;
};
export type AccessClaims = { typ: "access"; sub: string; gid: string; cid: string; scope: string; aud: string };
export type RefreshClaims = { typ: "refresh"; sub: string; gid: string; rid: string; cid: string; scope: string };

type Claims = ClientClaims | CodeClaims | AccessClaims | RefreshClaims;
type Signed<T> = T & { iat: number; exp: number };

function key(): Buffer {
  const secret = process.env.MCP_OAUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("MCP_OAUTH_SECRET must be set to at least 32 characters");
  return Buffer.from(secret);
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const HEADER = encode({ alg: "HS256", typ: "JWT" });

export function signToken(claims: Claims, ttlSeconds: number): string {
  const now = Math.floor(Date.now() / 1000);
  const body = encode({ ...claims, iat: now, exp: now + ttlSeconds });
  const signature = createHmac("sha256", key()).update(`${HEADER}.${body}`).digest("base64url");
  return `${HEADER}.${body}.${signature}`;
}

export function readToken<T extends Claims>(token: string | null | undefined, typ: T["typ"]): Signed<T> | null {
  if (!token) return null;
  const [header, body, signature, extra] = token.split(".");
  if (header !== HEADER || !body || !signature || extra !== undefined) return null;
  const expected = createHmac("sha256", key()).update(`${header}.${body}`).digest();
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (claims?.typ !== typ || typeof claims.exp !== "number" || claims.exp <= Date.now() / 1000) return null;
    return claims as Signed<T>;
  } catch {
    return null;
  }
}

export const clientHash = (clientId: string) => createHash("sha256").update(clientId).digest("base64url");

export const newId = () => randomUUID();

export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const computed = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const given = Buffer.from(challenge);
  return computed.length === given.length && timingSafeEqual(computed, given);
}

function loopback(uri: string): URL | null {
  try {
    const url = new URL(uri);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return url.protocol === "http:" && local && url.pathname === "/callback" && !url.search && !url.hash ? url : null;
  } catch {
    return null;
  }
}

export const allowedRedirect = (uri: string) => HOSTED_CALLBACKS.includes(uri) || loopback(uri) !== null;

export function redirectMatches(registered: string[], requested: string): boolean {
  if (registered.includes(requested)) return true;
  const want = loopback(requested);
  return want !== null && registered.some((uri) => loopback(uri)?.hostname === want.hostname);
}
