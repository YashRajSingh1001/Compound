import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const userId = process.env.COMPOUND_USER_ID;
const file = process.argv[2];
const apply = process.argv.includes("--apply");
const overwrite = process.argv.includes("--overwrite");

if (!url || !serviceKey || !userId) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or COMPOUND_USER_ID in .env.local");
  process.exit(1);
}
if (!file) {
  console.error("Usage: npm run import:journal -- path/to/journal.txt [--apply] [--overwrite]");
  process.exit(1);
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");

function parseDate(line: string): string | null {
  const t = line.trim().replace(/^[#*\-\s]+|[*\s:]+$/g, "");
  if (!t || t.length > 40) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  m = t.match(/^(?:[A-Za-z]+,?\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9}),?\s+(\d{4})$/);
  if (m) {
    const mo = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
    return mo >= 0 ? `${m[3]}-${pad(mo + 1)}-${pad(+m[1])}` : null;
  }
  m = t.match(/^(?:[A-Za-z]+,?\s+)?([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (m) {
    const mo = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
    return mo >= 0 ? `${m[3]}-${pad(mo + 1)}-${pad(+m[2])}` : null;
  }
  return null;
}

const entries = new Map<string, string[]>();
let current: string | null = null;
for (const line of readFileSync(file as string, "utf8").split(/\r?\n/)) {
  const date = parseDate(line);
  if (date) {
    current = date;
    if (!entries.has(date)) entries.set(date, []);
    continue;
  }
  if (current) entries.get(current)!.push(line);
}

const rows = [...entries]
  .map(([entry_date, lines]) => ({ entry_date, text: lines.join("\n").trim() }))
  .filter((r) => r.text.length > 0)
  .sort((a, b) => a.entry_date.localeCompare(b.entry_date));

console.log(`Found ${rows.length} dated entries${rows.length ? `, ${rows[0].entry_date} to ${rows[rows.length - 1].entry_date}` : ""}.`);
if (!apply) {
  console.log("Dry run. Nothing was saved. Add --apply to save. Existing days are skipped unless you add --overwrite.");
  process.exit(0);
}

async function save() {
  const base = url as string;
  const key = serviceKey as string;
  const owner = userId as string;
  const db = createClient(base, key, { auth: { persistSession: false } });
  const existing = await db.from("journal_entries").select("entry_date").eq("user_id", owner);
  if (existing.error) throw new Error(existing.error.message);
  const have = new Set((existing.data ?? []).map((r) => r.entry_date as string));
  const todo = rows.filter((r) => overwrite || !have.has(r.entry_date));
  for (let i = 0; i < todo.length; i += 200) {
    const chunk = todo.slice(i, i + 200).map((r) => ({ user_id: owner, entry_date: r.entry_date, text: r.text, source: "import" }));
    const { error } = await db.from("journal_entries").upsert(chunk, { onConflict: "user_id,entry_date" });
    if (error) throw new Error(error.message);
  }
  console.log(`Saved ${todo.length} entries, skipped ${rows.length - todo.length} days that already had one.`);
}

save().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
