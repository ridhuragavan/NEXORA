/**
 * node server/run-schema.js
 * Runs schema.sql against Supabase using the service role key.
 */
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dir = dirname(__filename);

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const sql = readFileSync(join(__dir, "schema.sql"), "utf8");

// Split on statement boundaries (double newline between -- === blocks or semicolons)
const statements = sql
  .split(/;\s*\n/)
  .map(s => s.trim())
  .filter(s => s.length > 0 && !s.startsWith("--"));

console.log(`Running ${statements.length} SQL statements...\n`);

let ok = 0;
let fail = 0;

for (const stmt of statements) {
  const preview = stmt.slice(0, 60).replace(/\n/g, " ");
  try {
    const { error } = await admin.rpc("exec_sql", { query: stmt + ";" }).maybeSingle().catch(() => ({ error: null }));
    // rpc exec_sql may not exist — fall through to raw fetch
    throw new Error("use_fetch");
  } catch {
    // Use Supabase REST /rest/v1/rpc or pg via fetch
    try {
      const res = await fetch(`${url}/rest/v1/rpc/exec_sql`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ query: stmt + ";" }),
      });

      if (!res.ok) {
        const body = await res.text();
        // If it's just "function not found", we need direct pg access
        if (body.includes("exec_sql") || body.includes("function")) {
          throw new Error("NO_EXEC_SQL");
        }
        console.error(`  ✗ ${preview}\n    ${body}\n`);
        fail++;
      } else {
        console.log(`  ✓ ${preview}`);
        ok++;
      }
    } catch (e) {
      if (e.message === "NO_EXEC_SQL") {
        console.log("\nSupabase doesn't expose exec_sql. Use the SQL Editor instead.");
        console.log("Copy server/schema.sql and paste it in:\n  https://supabase.com/dashboard/project/_/sql\n");
        process.exit(0);
      }
      console.error(`  ✗ ${preview}\n    ${e.message}\n`);
      fail++;
    }
  }
}

console.log(`\nDone: ${ok} succeeded, ${fail} failed.`);
