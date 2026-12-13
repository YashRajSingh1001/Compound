import "server-only";

import { z } from "zod";
import { addDays, formatDay, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

const TOKENS_PER_CHAR = 0.25;

export function registerUsageTools(server: McpServer) {
  server.registerTool(
    "get_usage_report",
    {
      title: "Get Compound usage report",
      description:
        "How much Compound itself costs Yash in Claude tokens: for each recent day, the number of Compound tool calls and the approximate tokens their results added to the chat (about 4 characters per token), the heaviest tools, and the Claude usage percentages he has recorded with record_metric (metric claude.usage_pct). Call this on Sundays and when he asks about usage. Also ask him each night what Settings > Usage shows and save it with record_metric, metric claude.usage_pct.",
      inputSchema: z.object({ days: z.number().int().min(1).max(60).optional().describe("Default 14") }),
      annotations: { readOnlyHint: true },
    },
    async (args: { days?: number }) => {
      const userId = process.env.COMPOUND_USER_ID;
      if (!userId) throw new Error("COMPOUND_USER_ID is not set");
      const db = createAdminClient();
      const today = todayIST();
      const from = addDays(today, -((args.days ?? 14) - 1));
      const [calls, pct] = await Promise.all([
        db.from("tool_calls").select("called_on, tool, out_chars").eq("user_id", userId).gte("called_on", from).lte("called_on", today).limit(20000),
        db.from("metric_snapshots").select("date, value").eq("user_id", userId).eq("metric", "claude.usage_pct").gte("date", from).order("date"),
      ]);
      if (calls.error) throw new Error(calls.error.message);
      if (pct.error) throw new Error(pct.error.message);
      const rows = (calls.data ?? []) as { called_on: string; tool: string; out_chars: number }[];
      const recorded = new Map(((pct.data ?? []) as { date: string; value: number }[]).map((p) => [p.date, Number(p.value)]));
      const days: string[] = [];
      for (let d = from; d <= today; d = addDays(d, 1)) days.push(d);
      const lines = days.map((d) => {
        const mine = rows.filter((r) => r.called_on === d);
        const tokens = Math.round(mine.reduce((s, r) => s + r.out_chars, 0) * TOKENS_PER_CHAR);
        const usage = recorded.has(d) ? ` · Claude usage you noted: ${recorded.get(d)}%` : "";
        return `${formatDay(d)}: ${mine.length} calls · ~${tokens.toLocaleString("en-IN")} tokens from results${usage}`;
      });
      const byTool = new Map<string, number>();
      for (const r of rows) byTool.set(r.tool, (byTool.get(r.tool) ?? 0) + r.out_chars);
      const top = [...byTool].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, c]) => `${t} ~${Math.round(c * TOKENS_PER_CHAR).toLocaleString("en-IN")}`);
      const total = Math.round(rows.reduce((s, r) => s + r.out_chars, 0) * TOKENS_PER_CHAR);
      return {
        content: [
          {
            type: "text" as const,
            text: [
              ...lines,
              "",
              `Total: ${rows.length} calls, ~${total.toLocaleString("en-IN")} tokens from tool results over ${days.length} days.`,
              `Heaviest tools: ${top.join(", ") || "none yet"}.`,
              "This counts only what Compound's tools returned. The chat's own replies and its re-reading of the conversation are not included, so the usage percentage he notes from Settings > Usage is the real total.",
            ].join("\n"),
          },
        ],
      };
    },
  );
}
