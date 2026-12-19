/**
 * Run once: node server/setup-admin.js <password>
 * Creates or updates the admin user in Supabase Auth with role: 'admin' in app_metadata.
 */

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.ADMIN_EMAIL;
const password = process.argv[2];

if (!supabaseUrl || !serviceRoleKey || !adminEmail) {
  console.error("Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or ADMIN_EMAIL in .env");
  process.exit(1);
}

if (!password || password.length < 6) {
  console.error("Usage: node server/setup-admin.js <password>  (min 6 chars)");
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log(`\nSetting up admin: ${adminEmail}`);

  const { data: listData, error: listError } = await admin.auth.admin.listUsers();
  if (listError) { console.error("Failed to list users:", listError.message); process.exit(1); }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === adminEmail.toLowerCase()
  );

  if (existing) {
    console.log("Existing user found — updating password + app_metadata...");
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      password,
      app_metadata: { role: "admin" },
      email_confirm: true,
    });
    if (error) { console.error("Update failed:", error.message); process.exit(1); }
    console.log("✅ Admin user updated.");
  } else {
    console.log("No existing user — creating...");
    const { error } = await admin.auth.admin.createUser({
      email: adminEmail,
      password,
      email_confirm: true,
      app_metadata: { role: "admin" },
    });
    if (error) { console.error("Create failed:", error.message); process.exit(1); }
    console.log("✅ Admin user created.");
  }

  console.log(`\nLogin at http://localhost:5174`);
  console.log(`  Email   : ${adminEmail}`);
  console.log(`  Password: ${password}\n`);
}

main();
