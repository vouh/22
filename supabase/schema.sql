-- Run in Supabase → SQL Editor; safe to run again after changes. Each user gets one row holding all their 22 data.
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

-- Only the owner can add accounts (Settings → People). The server notes the email
-- here just before creating the user; any other sign-up is refused.
create table if not exists public.year22_invites (
  email      text primary key,
  created_at timestamptz not null default now()
);
alter table public.year22_invites enable row level security;
revoke all on public.year22_invites from anon, authenticated;
grant select, insert, update, delete on public.year22_invites to service_role;

create or replace function public.year22_only_invited()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users) then
    return new; -- the very first account
  end if;
  delete from public.year22_invites
  where email = lower(new.email) and created_at > now() - interval '5 minutes';
  if not found then
    raise exception 'New sign-ups are turned off for 22.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.year22_only_invited() from public, anon, authenticated;

drop trigger if exists year22_only_invited on auth.users;
create trigger year22_only_invited
before insert on auth.users
for each row
execute function public.year22_only_invited();

-- Replaces the earlier rule that allowed one account in total.
drop trigger if exists year22_keep_one_account on auth.users;
drop function if exists public.year22_keep_one_account();

-- The first account is the owner. Sign out and in again after this runs.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"owner"}'::jsonb
where id = (select id from auth.users order by created_at limit 1)
  and not exists (select 1 from auth.users where raw_app_meta_data ->> 'role' = 'owner');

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
