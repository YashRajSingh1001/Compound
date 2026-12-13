import "server-only";

import { todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };
type Handler = (args: never) => Promise<Result>;

async function record(tool: string, result: Result) {
  try {
    const userId = process.env.COMPOUND_USER_ID;
    if (!userId) return;
    const chars = result.content.reduce((sum, c) => sum + c.text.length, 0);
    await createAdminClient().from("tool_calls").insert({ user_id: userId, called_on: todayIST(), tool, out_chars: chars, is_error: Boolean(result.isError) });
  } catch {
    return;
  }
}

export function trackUsage<S extends { registerTool: (...args: never[]) => void }>(server: S): S {
  const original = server.registerTool as unknown as (name: string, config: unknown, handler: Handler) => void;
  const tracked = {
    registerTool(name: string, config: unknown, handler: Handler) {
      original.call(server, name, config, async (args: never) => {
        const result = await handler(args);
        await record(name, result);
        return result;
      });
    },
  };
  return tracked as unknown as S;
}
