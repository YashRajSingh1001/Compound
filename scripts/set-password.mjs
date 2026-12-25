import { createInterface } from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const userId = process.env.COMPOUND_USER_ID;
if (!url || !key || !userId) {
  console.log("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or COMPOUND_USER_ID in .env.local");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = (await rl.question("New password (at least 8 characters): ")).trim();
rl.close();
if (password.length < 8) {
  console.log("Too short. Nothing changed.");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await db.auth.admin.updateUserById(userId, { password });
if (error) {
  console.log("Failed:", error.message);
  process.exit(1);
}
console.log(`Password changed. Sign in with: ${data.user.email}`);
