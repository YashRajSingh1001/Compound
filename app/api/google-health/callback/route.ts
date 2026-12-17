import { getPublicOrigin } from "mcp-handler";
import { connectWithCode, healthFetch, readState, statePurpose } from "@/lib/google-health/api";
import { connectDocsWithCode, createJournalDoc, docUrl, journalDoc } from "@/lib/google-docs/api";
import { todayIST } from "@/lib/dates";
import { syncHealth } from "@/lib/google-health/sync";

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px;line-height:1.5"><h1>${title}</h1>${body}`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = getPublicOrigin(request);
  const userId = readState(url.searchParams.get("state"));
  const denied = url.searchParams.get("error");
  if (denied) return page("Not connected", `<p>Google said: ${escape(denied)}. Open <a href="${origin}/api/google-health/connect">the connect link</a> to try again.</p>`, 400);
  const code = url.searchParams.get("code");
  if (!userId || !code || userId !== process.env.COMPOUND_USER_ID) return page("Link expired", `<p>Open <a href="${origin}/api/google-health/connect">the connect link</a> again.</p>`, 400);
  if (statePurpose(url.searchParams.get("state")) === "docs") {
    try {
      await connectDocsWithCode(code, origin, userId);
      const existing = await journalDoc(userId);
      const doc = existing.docId ? { id: existing.docId, title: existing.title ?? "your doc" } : await createJournalDoc(userId);
      return page(
        "Connected to Google Docs",
        `<p>Loop will now add each day's journal entry to <a href="${docUrl(doc.id)}">${escape(doc.title)}</a>.</p><p>To use a different doc, tell Claude: "use this doc for my journal" and paste its link.</p>`,
      );
    } catch (error) {
      return page("Couldn't connect Google Docs", `<p>${escape(error instanceof Error ? error.message : String(error))}</p>`, 500);
    }
  }
  try {
    await connectWithCode(code, origin, userId);
    try {
      await healthFetch(userId, "users/me/identity");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/ACCOUNT_NOT_LINKED/.test(message)) {
        return page("One more step", "<p>Google connected, but this account isn't linked to the Google Health app yet. Open the Google Health app, sign in with this Google account, then open the connect link again.</p>", 400);
      }
      throw error;
    }
    const result = await syncHealth(userId, todayIST(), 14);
    return page(
      "Connected to Google Health",
      `<p>Loop can now read your steps, sleep, heart rate, weight and workouts.</p><p>First sync (last 14 days): ${result.ok.length} kinds of data saved, ${result.failed.length} failed, ${result.workouts} workouts, ${result.runs} runs.</p>${result.failed.length ? `<pre style="white-space:pre-wrap;font-size:13px">${escape(result.failed.join("\n"))}</pre><p>Copy this and send it to Claude Code if anything failed.</p>` : ""}`,
    );
  } catch (error) {
    return page("Couldn't connect", `<p>${escape(error instanceof Error ? error.message : String(error))}</p>`, 500);
  }
}
