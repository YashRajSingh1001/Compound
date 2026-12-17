import "server-only";

import { createAdminClient } from "../supabase/admin";
import { callbackUrl, clientCredentials, makeState, tokenRequest } from "../google-health/api";

const DOCS_SCOPE = "https://www.googleapis.com/auth/documents";
const DOCS_API = "https://docs.googleapis.com/v1/documents";

export function docsAuthUrl(origin: string, userId: string): string {
  const { id } = clientCredentials();
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: DOCS_SCOPE,
    state: makeState(userId, "docs"),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function connectDocsWithCode(code: string, origin: string, userId: string): Promise<void> {
  const data = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: callbackUrl(origin) });
  if (!data.refresh_token) throw new Error("Google didn't send a refresh token. Remove Loop at myaccount.google.com/permissions and connect again.");
  const { error } = await createAdminClient()
    .from("google_docs_tokens")
    .upsert({
      user_id: userId,
      refresh_token: data.refresh_token,
      access_token: data.access_token ?? null,
      expires_at: new Date(Date.now() + (data.expires_in ?? 3600) * 1000).toISOString(),
      connected_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  if (error) throw new Error(error.message);
}

async function row(userId: string) {
  const { data, error } = await createAdminClient().from("google_docs_tokens").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data as { refresh_token: string; access_token: string | null; expires_at: string | null; doc_id: string | null; doc_title: string | null } | null;
}

async function docsToken(userId: string): Promise<string> {
  const data = await row(userId);
  if (!data) throw new Error("Google Docs isn't connected yet. Open /api/google-docs/connect while signed in to Loop.");
  if (data.access_token && data.expires_at && new Date(data.expires_at).getTime() - Date.now() > 60_000) return data.access_token;
  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: data.refresh_token });
  if (!fresh.access_token) throw new Error("Google didn't return an access token");
  await createAdminClient()
    .from("google_docs_tokens")
    .update({ access_token: fresh.access_token, expires_at: new Date(Date.now() + (fresh.expires_in ?? 3600) * 1000).toISOString(), updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  return fresh.access_token;
}

async function docsFetch<T>(userId: string, path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const token = await docsToken(userId);
  const response = await fetch(`${DOCS_API}${path}`, {
    method: init?.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Google Docs ${response.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export const docUrl = (id: string) => `https://docs.google.com/document/d/${id}/edit`;

export function parseDocId(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (fromUrl) return fromUrl[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(trimmed) ? trimmed : null;
}

export async function journalDoc(userId: string): Promise<{ connected: boolean; docId: string | null; title: string | null }> {
  const data = await row(userId).catch(() => null);
  return { connected: Boolean(data), docId: data?.doc_id ?? null, title: data?.doc_title ?? null };
}

export async function useDoc(userId: string, input: string): Promise<{ id: string; title: string }> {
  const id = parseDocId(input);
  if (!id) throw new Error("That doesn't look like a Google Doc link.");
  const doc = await docsFetch<{ title?: string }>(userId, `/${id}?fields=title`);
  const title = doc.title ?? "Journal";
  const { error } = await createAdminClient().from("google_docs_tokens").update({ doc_id: id, doc_title: title, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { id, title };
}

export async function createJournalDoc(userId: string, title = "Loop journal"): Promise<{ id: string; title: string }> {
  const doc = await docsFetch<{ documentId: string; title: string }>(userId, "", { method: "POST", body: { title } });
  const { error } = await createAdminClient().from("google_docs_tokens").update({ doc_id: doc.documentId, doc_title: doc.title, updated_at: new Date().toISOString() }).eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { id: doc.documentId, title: doc.title };
}

const heading = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export async function appendJournal(userId: string, date: string, entry: string, continued: boolean): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  try {
    const info = await journalDoc(userId);
    if (!info.connected) return { ok: false, reason: "Google Docs isn't connected." };
    if (!info.docId) return { ok: false, reason: "No journal doc chosen yet." };
    const doc = await docsFetch<{ body?: { content?: { endIndex?: number }[] } }>(userId, `/${info.docId}?fields=body(content(endIndex))`);
    const content = doc.body?.content ?? [];
    const end = content.length ? Number(content[content.length - 1].endIndex ?? 2) : 2;
    const start = Math.max(end - 1, 1);
    const head = continued ? `${heading(date)} (continued)` : heading(date);
    const body = entry.trim();
    const text = `${head}\n${body}\n\n`;
    const headEnd = start + head.length + 1;
    const bodyEnd = headEnd + body.length + 1;
    await docsFetch(userId, `/${info.docId}:batchUpdate`, {
      method: "POST",
      body: {
        requests: [
          { insertText: { location: { index: start }, text } },
          { updateParagraphStyle: { range: { startIndex: start, endIndex: headEnd }, paragraphStyle: { namedStyleType: "HEADING_2" }, fields: "namedStyleType" } },
          { updateParagraphStyle: { range: { startIndex: headEnd, endIndex: bodyEnd }, paragraphStyle: { namedStyleType: "NORMAL_TEXT" }, fields: "namedStyleType" } },
        ],
      },
    });
    return { ok: true, url: docUrl(info.docId) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
