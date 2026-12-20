-- Fix missing columns identified during seed
alter table public.attendance      add column if not exists notes       text;
alter table public.attendance      add column if not exists updated_at  timestamptz default now();
alter table public.salary_records  add column if not exists updated_at  timestamptz default now();
alter table public.announcements   add column if not exists updated_at  timestamptz default now();
alter table public.tasks           add column if not exists updated_at  timestamptz default now();
alter table public.projects        add column if not exists updated_at  timestamptz default now();
alter table public.employees       add column if not exists updated_at  timestamptz default now();
alter table public.leave_requests  add column if not exists updated_at  timestamptz default now();
