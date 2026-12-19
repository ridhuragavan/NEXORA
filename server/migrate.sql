-- ============================================================
-- NEXORA - Migration: Add missing columns to existing tables
-- Run in Supabase SQL Editor if tables already exist but are missing columns
-- Safe to run multiple times (uses IF NOT EXISTS / DO blocks)
-- ============================================================

-- ===================== EMPLOYEES =====================
alter table public.employees add column if not exists employee_id       text unique;
alter table public.employees add column if not exists full_name         text;
alter table public.employees add column if not exists email             text unique;
alter table public.employees add column if not exists department        text;
alter table public.employees add column if not exists designation       text;
alter table public.employees add column if not exists phone             text;
alter table public.employees add column if not exists joining_date      date;
alter table public.employees add column if not exists date_of_birth     date;
alter table public.employees add column if not exists address           text;
alter table public.employees add column if not exists emergency_contact text;
alter table public.employees add column if not exists gender            text;
alter table public.employees add column if not exists status            text default 'active';
alter table public.employees add column if not exists auth_user_id      uuid;
alter table public.employees add column if not exists created_by        uuid;
alter table public.employees add column if not exists created_at        timestamptz default now();
alter table public.employees add column if not exists updated_at        timestamptz default now();

-- ===================== REQUESTS =====================
create table if not exists public.requests (
  id                  uuid primary key default gen_random_uuid(),
  request_id          text unique not null,
  requester           text not null,
  email               text not null,
  subject             text not null,
  message             text not null,
  category            text default 'Customer Complaint',
  priority            text default 'Low',
  status              text default 'Pending',
  ai_summary          text,
  classification      text,
  urgency             text,
  confidence          int,
  customer_details    jsonb,
  suggested_response  text,
  ai_processed        boolean default false,
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);

-- ===================== REQUEST STATUS HISTORY =====================
create table if not exists public.request_status_history (
  id          uuid primary key default gen_random_uuid(),
  request_id  text,
  old_status  text,
  new_status  text,
  changed_at  timestamptz default now()
);

-- ===================== WORKFLOWS =====================
create table if not exists public.workflows (
  id          text primary key,
  name        text not null,
  description text,
  enabled     boolean default true,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

insert into public.workflows (id, name, description, enabled) values
  ('wf-email-classification', 'AI Email Classification',       'Automatically classify incoming customer requests using Gemini AI.', true),
  ('wf-status-updates',       'Status Update Notifications',   'Notify customers when their request status changes.',               true),
  ('wf-escalation',           'Urgent Request Escalation',     'Escalate high-priority requests to senior staff automatically.',    false)
on conflict (id) do nothing;

-- ===================== WORKFLOW LOGS =====================
create table if not exists public.workflow_logs (
  id                  uuid primary key default gen_random_uuid(),
  workflow_id         text,
  workflow_name       text,
  trigger             text,
  status              text default 'success',
  processing_time_ms  int,
  detail              text,
  request_id          text,
  created_at          timestamptz default now()
);

-- ===================== APP SETTINGS =====================
create table if not exists public.app_settings (
  id          text primary key,
  settings    jsonb default '{}',
  updated_at  timestamptz default now()
);

insert into public.app_settings (id, settings) values
  ('workspace', '{"ai": {"autoClassify": true}}')
on conflict (id) do nothing;

-- ===================== SALARY RECORDS =====================
create table if not exists public.salary_records (
  id                            uuid primary key default gen_random_uuid(),
  employee_id                   uuid,
  salary_month                  date not null,
  basic_salary                  numeric(12,2) not null,
  allowances                    numeric(12,2) default 0,
  bonus                         numeric(12,2) default 0,
  deductions                    numeric(12,2) default 0,
  net_salary                    numeric(12,2) not null,
  currency                      text default 'INR',
  payment_status                text default 'pending',
  paid_at                       timestamptz,
  notes                         text,
  salary_credit_email_sent_at   timestamptz,
  employee_approval_status      text,
  employee_approved_at          timestamptz,
  employee_rejection_reason     text,
  created_at                    timestamptz default now(),
  updated_at                    timestamptz default now(),
  unique (employee_id, salary_month)
);

-- ===================== ANNOUNCEMENTS =====================
create table if not exists public.announcements (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  message       text not null,
  category      text default 'General',
  is_published  boolean default true,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- ===================== PROJECTS =====================
create table if not exists public.projects (
  id                    uuid primary key default gen_random_uuid(),
  project_name          text not null,
  description           text,
  assigned_team         text,
  assigned_employee_id  uuid,
  start_date            date,
  deadline              date,
  progress              int default 0,
  status                text default 'Delayed',
  created_by            uuid,
  created_at            timestamptz default now(),
  updated_at            timestamptz default now()
);

-- ===================== TASKS =====================
create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  employee_id   uuid,
  assigned_by   uuid,
  priority      text default 'medium',
  status        text default 'pending',
  deadline      date,
  project_id    uuid,
  day_number    int,
  completed_at  timestamptz,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- ===================== ATTENDANCE =====================
create table if not exists public.attendance (
  id               uuid primary key default gen_random_uuid(),
  employee_id      uuid,
  attendance_date  date not null,
  check_in         timestamptz,
  check_out        timestamptz,
  status           text default 'present',
  notes            text,
  created_at       timestamptz default now(),
  updated_at       timestamptz default now(),
  unique (employee_id, attendance_date)
);

-- ===================== LEAVE REQUESTS =====================
create table if not exists public.leave_requests (
  id              uuid primary key default gen_random_uuid(),
  employee_id     uuid,
  leave_type      text not null,
  start_date      date not null,
  end_date        date not null,
  reason          text,
  status          text default 'pending',
  reviewed_by     uuid,
  reviewed_at     timestamptz,
  reviewer_note   text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- ===================== ROW LEVEL SECURITY =====================
alter table public.requests               enable row level security;
alter table public.request_status_history enable row level security;
alter table public.workflows              enable row level security;
alter table public.workflow_logs          enable row level security;
alter table public.app_settings           enable row level security;
alter table public.employees              enable row level security;
alter table public.salary_records         enable row level security;
alter table public.announcements          enable row level security;
alter table public.projects               enable row level security;
alter table public.tasks                  enable row level security;
alter table public.attendance             enable row level security;
alter table public.leave_requests         enable row level security;
