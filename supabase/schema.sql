-- Run once in Supabase → SQL Editor. Each user gets one row holding all their 22 data.
create table if not exists public.year22 (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.year22 enable row level security;

-- Users can only see and change their own row.
drop policy if exists "own row" on public.year22;
create policy "own row" on public.year22
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Admin control room. Run this section after creating the first account, then
-- replace the email below with its address in the bootstrap INSERT.
create table if not exists public.year22_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.year22_admin_goals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  details text not null default '',
  deadline date,
  created_at timestamptz not null default now()
);
create table if not exists public.year22_admin_reminders (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  details text not null default '',
  recipient_email text not null,
  time time not null,
  timezone text not null default 'Africa/Nairobi',
  days integer[] not null default array[0,1,2,3,4,5,6],
  enabled boolean not null default true,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.year22_admins enable row level security;
alter table public.year22_admin_goals enable row level security;
alter table public.year22_admin_reminders enable row level security;
-- No client policies: these tables are accessed only by the server service role.

-- First create your account while public signup is temporarily enabled in
-- Supabase Auth, or create it from Supabase Dashboard → Authentication → Users.
-- Then bootstrap that account as the first admin with:
-- insert into public.year22_admins(user_id,email)
-- select id,email from auth.users where lower(email)=lower('you@example.com');
