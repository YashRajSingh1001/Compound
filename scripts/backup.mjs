import { mkdirSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.log("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const tables = [
  "areas", "targets", "target_history", "tasks", "daily_logs", "journal_entries", "vocab_words", "watchlist", "verdicts",
  "target_suggestions", "vocab_reviews", "ideas", "vision_items", "goals", "workout_sessions", "workout_sets", "log_entries",
  "day_checkins", "courses", "course_sections", "reading_items", "backlog_items", "metric_snapshots", "weekly_targets",
  "tool_calls", "health_daily", "food_entries", "water_entries", "body_scans", "nutrition_targets", "money_accounts",
  "money_categories", "money_transactions", "money_holdings", "money_budgets", "watch_workouts", "workout_plan",
];

const db = createClient(url, key, { auth: { persistSession: false } });
const out = {};
const counts = {};
for (const table of tables) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select("*").range(from, from + 999);
    if (error) {
      rows.length = 0;
      counts[table] = `skipped: ${error.message}`;
      break;
    }
    rows.push(...data);
    if (data.length < 1000) break;
  }
  if (!String(counts[table] ?? "").startsWith("skipped")) {
    out[table] = rows;
    counts[table] = rows.length;
  }
}
mkdirSync("backups", { recursive: true });
const file = `backups/loop-backup-${new Date().toISOString().slice(0, 10)}.json`;
writeFileSync(file, JSON.stringify({ taken_at: new Date().toISOString(), counts, tables: out }));
writeFileSync(`${file.replace(".json", "")}-counts.json`, JSON.stringify(counts, null, 2));
console.log(file);
console.log(JSON.stringify(counts));
