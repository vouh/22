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
