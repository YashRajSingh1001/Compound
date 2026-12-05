import "server-only";

import { SCOPE, allowedRedirect, readToken, redirectMatches, type ClientClaims } from "./tokens";

const FIELDS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope"] as const;

export type AuthorizeParams = Record<(typeof FIELDS)[number], string>;

export type AuthorizeCheck =
  | { ok: true; params: AuthorizeParams; client: ClientClaims; host: string }
  | { ok: false; fatal: true; message: string }
  | { ok: false; fatal: false; redirect: string };

export function readParams(source: FormData | Record<string, string | string[] | undefined>): AuthorizeParams {
  const get = (name: string) => {
    const value = source instanceof FormData ? source.get(name) : source[name];
    const first = Array.isArray(value) ? value[0] : value;
    return typeof first === "string" ? first : "";
  };
  return Object.fromEntries(FIELDS.map((name) => [name, get(name)])) as AuthorizeParams;
}

export function withQuery(base: string, query: Record<string, string | undefined>): string {
  const url = new URL(base);
  for (const [name, value] of Object.entries(query)) if (value) url.searchParams.set(name, value);
  return url.toString();
}

export function checkAuthorize(params: AuthorizeParams): AuthorizeCheck {
  const client = readToken<ClientClaims>(params.client_id, "client");
  if (!client) return { ok: false, fatal: true, message: "Claude's sign-in details didn't check out. Remove the Compound connector in Claude and add it again." };
  if (!allowedRedirect(params.redirect_uri) || !redirectMatches(client.redirect_uris, params.redirect_uri)) {
    return { ok: false, fatal: true, message: "This sign-in link points back to an address Compound doesn't trust, so it was stopped." };
  }
  const back = (error: string) => ({ ok: false as const, fatal: false as const, redirect: withQuery(params.redirect_uri, { error, state: params.state }) });
  if (params.response_type !== "code") return back("unsupported_response_type");
  if (!params.code_challenge || params.code_challenge_method !== "S256") return back("invalid_request");
  return { ok: true, params, client, host: new URL(params.redirect_uri).host };
}

export const grantedScope = () => SCOPE;
