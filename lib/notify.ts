import "server-only";

export type Push = { title: string; message: string; click?: string; tags?: string[]; priority?: 1 | 2 | 3 | 4 | 5 };

export async function sendPush(push: Push): Promise<void> {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) throw new Error("NTFY_TOPIC is not set");
  const server = process.env.NTFY_SERVER ?? "https://ntfy.sh";
  const response = await fetch(server, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      topic,
      title: push.title,
      message: push.message,
      tags: push.tags ?? [],
      priority: push.priority ?? 4,
      click: push.click ?? process.env.NTFY_CLICK_URL ?? "https://claude.ai",
    }),
  });
  if (!response.ok) throw new Error(`ntfy answered ${response.status}`);
}
