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

-- Email reminders: one row per reminder emailed per day, so a reminder is never
-- sent twice. Only the server (service role) touches this table.
create table if not exists public.year22_reminder_sends (
  user_id  uuid not null references auth.users (id) on delete cascade,
  item_key text not null,
  day      date not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, item_key, day)
);
alter table public.year22_reminder_sends enable row level security;

-- This site is for one account. Once that user exists, Auth cannot add another.
create or replace function public.year22_keep_one_account()
returns trigger
language plpgsql
security definer
set search_path = auth, public
as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'New sign-ups are turned off for 22.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.year22_keep_one_account() from public, anon, authenticated;

drop trigger if exists year22_keep_one_account on auth.users;
create trigger year22_keep_one_account
before insert on auth.users
for each row
execute function public.year22_keep_one_account();

-- Run the reminder sender every 5 minutes (this also keeps the project awake).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- The job reads CRON_SECRET from Supabase Vault, so the secret never lives in
-- this file. Store it once (same value as CRON_SECRET in Vercel) by running:
--   select vault.create_secret('PASTE_CRON_SECRET_HERE', 'year22_cron_secret');
-- Re-running cron.schedule with the same name just updates the job.
select cron.schedule('year22-reminders', '*/5 * * * *', $$
  select net.http_post(
    url     := 'https://22-kibiru.vercel.app/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'year22_cron_secret'),
      'Content-Type', 'application/json'),
    body    := '{}'::jsonb
  );
$$);
