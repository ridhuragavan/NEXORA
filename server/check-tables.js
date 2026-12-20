import { supabaseAdmin } from './supabase.js';

const tables = [
  'requests','request_status_history','workflows','workflow_logs',
  'app_settings','employees','salary_records','announcements',
  'projects','tasks','attendance','leave_requests'
];

for (const t of tables) {
  const { data, error } = await supabaseAdmin.from(t).select('id').limit(1);
  console.log(`${t}: ${error ? 'MISSING — ' + error.message : 'OK (rows checked: ' + (data?.length ?? 0) + ')'}`);
}
process.exit(0);
