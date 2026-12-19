-- ============================================================
-- NEXORA - RLS Policies
-- Run in Supabase SQL Editor after migrate.sql
-- ============================================================

-- Allow authenticated users to read employees (needed for admin pages using supabase client directly)
create policy "Authenticated can read employees"
  on public.employees for select
  to authenticated
  using (true);

-- Allow authenticated users to read and write leave_requests
create policy "Authenticated can read leave_requests"
  on public.leave_requests for select
  to authenticated
  using (true);

create policy "Authenticated can insert leave_requests"
  on public.leave_requests for insert
  to authenticated
  with check (true);

create policy "Authenticated can update leave_requests"
  on public.leave_requests for update
  to authenticated
  using (true);

-- Allow authenticated users to read and write attendance
create policy "Authenticated can read attendance"
  on public.attendance for select
  to authenticated
  using (true);

create policy "Authenticated can insert attendance"
  on public.attendance for insert
  to authenticated
  with check (true);

create policy "Authenticated can update attendance"
  on public.attendance for update
  to authenticated
  using (true);

-- Allow authenticated users to read salary_records (employees view own)
create policy "Authenticated can read salary_records"
  on public.salary_records for select
  to authenticated
  using (true);

create policy "Authenticated can update salary_records"
  on public.salary_records for update
  to authenticated
  using (true);

-- Allow authenticated users to read announcements
create policy "Authenticated can read announcements"
  on public.announcements for select
  to authenticated
  using (is_published = true);

-- Allow anon to read published announcements  
create policy "Anon can read published announcements"
  on public.announcements for select
  to anon
  using (is_published = true);

-- Allow authenticated to read tasks
create policy "Authenticated can read tasks"
  on public.tasks for select
  to authenticated
  using (true);

create policy "Authenticated can update tasks"
  on public.tasks for update
  to authenticated
  using (true);

-- Allow authenticated to read projects
create policy "Authenticated can read projects"
  on public.projects for select
  to authenticated
  using (true);

-- Allow authenticated to read workflows
create policy "Authenticated can read workflows"
  on public.workflows for select
  to authenticated
  using (true);

-- Allow authenticated to read workflow_logs
create policy "Authenticated can read workflow_logs"
  on public.workflow_logs for select
  to authenticated
  using (true);

-- Allow authenticated to read requests
create policy "Authenticated can read requests"
  on public.requests for select
  to authenticated
  using (true);

create policy "Anon can insert requests"
  on public.requests for insert
  to anon
  with check (true);

create policy "Authenticated can insert requests"
  on public.requests for insert
  to authenticated
  with check (true);

-- Allow authenticated to read app_settings
create policy "Authenticated can read app_settings"
  on public.app_settings for select
  to authenticated
  using (true);
