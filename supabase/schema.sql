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
