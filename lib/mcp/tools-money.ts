import "server-only";

import { z } from "zod";
import { formatDay, todayIST } from "../dates";
import { createAdminClient } from "../supabase/admin";
import { inr, moneyData } from "../v2/money";

type McpServer = {
  registerTool: (
    name: string,
    config: { title: string; description: string; inputSchema: z.ZodType; annotations?: Record<string, boolean> },
    handler: (args: never) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>,
  ) => void;
};

const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], ...(isError ? { isError: true } : {}) });
const uid = () => {
  const id = process.env.COMPOUND_USER_ID;
  if (!id) throw new Error("COMPOUND_USER_ID is not set");
  return id;
};
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, defaults to today in India time");
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "account";

async function categoryId(name: string, sub: string | undefined, kind: string): Promise<string> {
  const db = createAdminClient();
  const find = async (n: string, parent: string | null) => {
    let q = db.from("money_categories").select("id, name").eq("user_id", uid()).ilike("name", n);
    q = parent ? q.eq("parent_id", parent) : q.is("parent_id", null);
    const res = await q.limit(1);
    if (res.error) throw new Error(res.error.message);
    return res.data?.[0]?.id as string | undefined;
  };
  const make = async (n: string, parent: string | null) => {
    const res = await db.from("money_categories").insert({ user_id: uid(), name: n, parent_id: parent, kind }).select("id").single();
    if (res.error) throw new Error(res.error.message);
    return res.data.id as string;
  };
  const top = (await find(name, null)) ?? (await make(name, null));
  if (!sub) return top;
  return (await find(sub, top)) ?? (await make(sub, top));
}

export function registerMoneyTools(server: McpServer) {
  server.registerTool(
    "log_transaction",
    {
      title: "Log money in or out",
      description:
        "Save one spend or income. Pick a category and optional subcategory yourself (for example category 'Eating out', subcategory 'Swiggy/Zomato'); new ones are created automatically, so keep names consistent with get_money_overview's list. direction 'out' for spending, 'in' for income. account_id comes from get_money_overview; omit if unknown. Use source 'statement' or 'screenshot' when it came from one.",
      inputSchema: z.object({
        date,
        amount: z.number().min(0),
        direction: z.enum(["out", "in"]),
        category: z.string().describe("Top-level category, e.g. Eating out, Transport, Rent, Salary"),
        subcategory: z.string().optional(),
        merchant: z.string().optional(),
        note: z.string().optional(),
        account_id: z.string().optional(),
        source: z.enum(["chat", "statement", "screenshot"]).optional(),
      }),
    },
    async (a: { date?: string; amount: number; direction: "out" | "in"; category: string; subcategory?: string; merchant?: string; note?: string; account_id?: string; source?: string }) => {
      const kind = a.direction === "in" ? "income" : "expense";
      const cat = await categoryId(a.category, a.subcategory, kind);
      const res = await createAdminClient().from("money_transactions").insert({ user_id: uid(), date: a.date ?? todayIST(), amount: a.amount, direction: a.direction, category_id: cat, merchant: a.merchant ?? null, note: a.note ?? null, account_id: a.account_id ?? null, source: a.source ?? "chat" });
      if (res.error) return text(res.error.message, true);
      return text(`Saved ${a.direction === "in" ? "income" : "spend"} ${inr(a.amount)} under ${a.category}${a.subcategory ? " → " + a.subcategory : ""}.`);
    },
  );

  server.registerTool(
    "add_money_account",
    {
      title: "Add or update a money account",
      description: "Create an account such as a bank account, cash, credit card, wallet or an investment account (Groww). Use managed_by for an account run by someone else (for example 'father'); those are kept separate from his own totals. Same name updates it.",
      inputSchema: z.object({ name: z.string(), kind: z.enum(["bank", "cash", "credit", "investment", "wallet"]), managed_by: z.string().optional(), opening: z.number().optional(), note: z.string().optional() }),
    },
    async (a: { name: string; kind: string; managed_by?: string; opening?: number; note?: string }) => {
      const id = slug(a.name);
      const res = await createAdminClient().from("money_accounts").upsert({ user_id: uid(), id, name: a.name, kind: a.kind, managed_by: a.managed_by ?? null, opening: a.opening ?? 0, note: a.note ?? null }, { onConflict: "user_id,id" });
      if (res.error) return text(res.error.message, true);
      return text(`Account '${a.name}' saved with id ${id}.`);
    },
  );

  server.registerTool(
    "set_holding",
    {
      title: "Record an investment holding",
      description: "Save or update one holding (a stock, mutual fund, FD...) inside an investment account, with what he invested and what it is worth now. Same account and name updates the row. Read values from his Groww screenshot or statement.",
      inputSchema: z.object({ account_id: z.string(), name: z.string(), kind: z.enum(["stock", "mutual_fund", "etf", "fd", "gold", "crypto", "other"]).optional(), units: z.number().optional(), invested: z.number().min(0), current_value: z.number().min(0), as_of: date }),
    },
    async (a: { account_id: string; name: string; kind?: string; units?: number; invested: number; current_value: number; as_of?: string }) => {
      const res = await createAdminClient().from("money_holdings").upsert({ user_id: uid(), account_id: a.account_id, name: a.name, kind: a.kind ?? "stock", units: a.units ?? null, invested: a.invested, current_value: a.current_value, as_of: a.as_of ?? todayIST(), updated_at: new Date().toISOString() }, { onConflict: "user_id,account_id,name" });
      if (res.error) return text(res.error.message, true);
      return text(`Holding '${a.name}' saved: invested ${inr(a.invested)}, now ${inr(a.current_value)}.`);
    },
  );

  server.registerTool(
    "get_money_overview",
    {
      title: "Get money overview",
      description: "Accounts (with ids), the category list, spend and income for the last 30 days by category, and investment holdings. Call it before logging so you reuse existing categories.",
      inputSchema: z.object({ days: z.number().int().min(7).max(365).optional() }),
      annotations: { readOnlyHint: true },
    },
    async (args: { days?: number }) => {
      const today = todayIST();
      const d = await moneyData({ db: createAdminClient(), userId: uid(), today }, args.days ?? 30);
      const out = d.txs.filter((t) => t.direction === "out");
      const inn = d.txs.filter((t) => t.direction === "in");
      const by = new Map<string, number>();
      for (const t of out) by.set(d.pathOf(t.category_id), (by.get(d.pathOf(t.category_id)) ?? 0) + t.amount);
      const top = [...by.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${k}: ${inr(v)}`);
      const cats = d.categories.filter((c) => !c.parent_id).map((c) => `${c.name}${d.categories.filter((x) => x.parent_id === c.id).length ? " (" + d.categories.filter((x) => x.parent_id === c.id).map((x) => x.name).join(", ") + ")" : ""}`);
      const own = d.holdings.filter((h) => !d.accounts.find((a) => a.id === h.account_id)?.managed_by);
      const sum = (k: "invested" | "current_value") => own.reduce((s, h) => s + h[k], 0);
      return text(
        [
          `Window: last ${args.days ?? 30} days to ${formatDay(today)}`,
          `Spent ${inr(out.reduce((s, t) => s + t.amount, 0))} · Earned ${inr(inn.reduce((s, t) => s + t.amount, 0))}`,
          "By category:",
          ...(top.length ? top : ["  nothing logged"]),
          "",
          "Accounts: " + (d.accounts.map((a) => `${a.name} [${a.id}${a.managed_by ? `, managed by ${a.managed_by}` : ""}]`).join("; ") || "none yet"),
          "Categories: " + (cats.join("; ") || "none yet"),
          `Own investments: invested ${inr(sum("invested"))}, worth ${inr(sum("current_value"))}`,
        ].join("\n"),
      );
    },
  );

  server.registerTool(
    "set_budget",
    {
      title: "Set a monthly budget",
      description: "Set a monthly spending budget for a top-level category, such as Eating out. Same category updates it. Use amount 0 to remove it.",
      inputSchema: z.object({ category: z.string(), monthly_amount: z.number().min(0) }),
    },
    async (a: { category: string; monthly_amount: number }) => {
      const db = createAdminClient();
      const res = a.monthly_amount === 0
        ? await db.from("money_budgets").delete().eq("user_id", uid()).ilike("category", a.category)
        : await db.from("money_budgets").upsert({ user_id: uid(), category: a.category, monthly_amount: a.monthly_amount, updated_at: new Date().toISOString() }, { onConflict: "user_id,category" });
      if (res.error) return text(res.error.message, true);
      return text(a.monthly_amount === 0 ? `Budget for ${a.category} removed.` : `Budget for ${a.category}: ${inr(a.monthly_amount)} a month.`);
    },
  );
}
