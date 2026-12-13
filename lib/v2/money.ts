import "server-only";

import { addDays } from "../dates";
import { check, type Ctx } from "./load";

export type Account = { id: string; name: string; kind: string; managed_by: string | null; opening: number };
export type Category = { id: string; name: string; parent_id: string | null; kind: string };
export type Tx = { id: string; date: string; amount: number; direction: "out" | "in"; account_id: string | null; category_id: string | null; merchant: string | null; note: string | null };
export type Holding = { id: string; account_id: string; name: string; kind: string; units: number | null; invested: number; current_value: number; as_of: string };

export async function moneyBudgets({ db, userId }: Ctx): Promise<{ category: string; monthly_amount: number }[]> {
  const res = await db.from("money_budgets").select("category, monthly_amount").eq("user_id", userId);
  return res.error ? [] : ((res.data ?? []) as { category: string; monthly_amount: number }[]).map((b) => ({ ...b, monthly_amount: Number(b.monthly_amount) }));
}

export async function moneyData(ctx: Ctx, days = 90) {
  const from = addDays(ctx.today, -(days - 1));
  const [accounts, categories, txs, holdings] = await Promise.all([
    ctx.db.from("money_accounts").select("*").eq("user_id", ctx.userId),
    ctx.db.from("money_categories").select("*").eq("user_id", ctx.userId),
    ctx.db.from("money_transactions").select("*").eq("user_id", ctx.userId).gte("date", from).lte("date", ctx.today).order("date", { ascending: false }),
    ctx.db.from("money_holdings").select("*").eq("user_id", ctx.userId),
  ]);
  const cats = check(categories) as Category[];
  const byId = new Map(cats.map((c) => [c.id, c]));
  const pathOf = (id: string | null) => {
    if (!id) return "Uncategorised";
    const c = byId.get(id);
    if (!c) return "Uncategorised";
    const p = c.parent_id ? byId.get(c.parent_id) : null;
    return p ? `${p.name} → ${c.name}` : c.name;
  };
  const topOf = (id: string | null) => {
    if (!id) return "Uncategorised";
    const c = byId.get(id);
    if (!c) return "Uncategorised";
    return c.parent_id ? (byId.get(c.parent_id)?.name ?? c.name) : c.name;
  };
  return {
    accounts: check(accounts) as Account[],
    categories: cats,
    txs: (check(txs) as Tx[]).map((t) => ({ ...t, amount: Number(t.amount) })),
    holdings: (check(holdings) as Holding[]).map((h) => ({ ...h, invested: Number(h.invested), current_value: Number(h.current_value) })),
    pathOf,
    topOf,
  };
}

export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
