-- Run in Supabase → SQL Editor; safe to run again after changes. Each user gets one row holding all their 22 data.
create table if not exists public.year22 (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.year22 enable row level security;

-- Only the site server reads and writes plans (app/api/state); browsers have no access.
drop policy if exists "own row read" on public.year22;
drop policy if exists "own row" on public.year22;
revoke all on public.year22 from anon, authenticated;
grant select, insert, update, delete on public.year22 to service_role;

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
revoke all on public.year22_reminder_sends from anon, authenticated;
grant select, insert, update, delete on public.year22_reminder_sends to service_role;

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

-- Access codes: 4 numbers that open a person's look (hero image, colours, fonts)
-- before sign-in. A code never replaces the password. Only the server touches these.
create table if not exists public.year22_access (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[0-9]{4}$'),
  updated_at timestamptz not null default now()
);
alter table public.year22_access enable row level security;
revoke all on public.year22_access from anon, authenticated;
grant select, insert, update, delete on public.year22_access to service_role;

-- Email checks for people creating an account. Only the server touches this table.
create table if not exists public.year22_signup_checks (
  email          text primary key,
  code_hash      text not null,
  tries          int not null default 0,
  expires_at     timestamptz not null,
  verified_hash  text,
  verified_until timestamptz,
  sent_at        timestamptz not null default now()
);
alter table public.year22_signup_checks enable row level security;
revoke all on public.year22_signup_checks from anon, authenticated;
grant select, insert, update, delete on public.year22_signup_checks to service_role;

-- Recent wrong codes and "forgot code" requests, so guessing can be slowed down.
create table if not exists public.year22_access_attempts (
  key text not null,
  at  timestamptz not null default now()
);
create index if not exists year22_access_attempts_key on public.year22_access_attempts (key, at);
alter table public.year22_access_attempts enable row level security;
revoke all on public.year22_access_attempts from anon, authenticated;
grant select, insert, update, delete on public.year22_access_attempts to service_role;

-- Returns the user's code, making one if there is none yet or a new one is asked for.
create or replace function public.year22_access_code(p_user uuid, p_new boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  bytes bytea;
  made text;
begin
  if not p_new then
    select code into made from public.year22_access where user_id = p_user;
    if found then return made; end if;
  end if;
  for attempt in 1..50 loop
    bytes := uuid_send(gen_random_uuid()); -- its first 4 bytes are random
    made := '';
    for i in 0..3 loop
      made := made || (get_byte(bytes, i) % 10)::text;
    end loop;
    continue when made ~ '^(.)\1\1\1$' or made in ('1234', '4321'); -- the first ones anyone would try
    begin
      insert into public.year22_access (user_id, code) values (p_user, made)
      on conflict (user_id) do update set code = excluded.code, updated_at = now();
      return made;
    exception when unique_violation then
      null; -- someone has that code: try another
    end;
  end loop;
  raise exception 'No free access code found';
end;
$$;

-- Looks a code up. After 5 wrong codes in 15 minutes the same connection has to wait.
create or replace function public.year22_open_access(p_key text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_user uuid;
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from public.year22_access_attempts where at < now() - interval '15 minutes';
  if (select count(*) from public.year22_access_attempts where key = p_key) >= 5 then
    return jsonb_build_object('status', 'wait');
  end if;
  select user_id into found_user from public.year22_access where code = p_code;
  if found_user is null then
    insert into public.year22_access_attempts (key) values (p_key);
    return jsonb_build_object('status', 'unknown');
  end if;
  return jsonb_build_object('status', 'ok', 'user_id', found_user);
end;
$$;

-- Counts a request against a limit of 5 in 15 minutes; false means it is over the limit.
create or replace function public.year22_allow(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from public.year22_access_attempts where at < now() - interval '15 minutes';
  if (select count(*) from public.year22_access_attempts where key = p_key) >= 5 then
    return false;
  end if;
  insert into public.year22_access_attempts (key) values (p_key);
  return true;
end;
$$;

revoke all on function public.year22_access_code(uuid, boolean) from public, anon, authenticated;
revoke all on function public.year22_open_access(text, text) from public, anon, authenticated;
revoke all on function public.year22_allow(text) from public, anon, authenticated;
grant execute on function public.year22_access_code(uuid, boolean) to service_role;
grant execute on function public.year22_open_access(text, text) to service_role;
grant execute on function public.year22_allow(text) to service_role;

-- Each person's own hero image, as a small JPEG. Deleted along with the account.
create table if not exists public.year22_heroes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  image      text not null check (image like 'data:image/jpeg;base64,%' and length(image) <= 900000),
  updated_at timestamptz not null default now()
);
alter table public.year22_heroes enable row level security;
revoke all on public.year22_heroes from anon, authenticated;
grant select, insert, update, delete on public.year22_heroes to service_role;
drop policy if exists "own hero read" on public.year22_heroes;
drop policy if exists "own hero" on public.year22_heroes;

-- Personal pictures live in a private bucket: compressed WebP (or JPEG from Safari), 2 MB at most, one per person
-- at "<user id>/hero.jpg". Pictures still in year22_heroes move here when next loaded or changed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('heroes', 'heroes', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/webp', 'image/jpeg'];

drop policy if exists "own hero picture read" on storage.objects;
drop policy if exists "own hero picture" on storage.objects;

-- Accounts that already exist get a code now.
select public.year22_access_code(id) from auth.users;

-- Phone and computer notifications. Only the server touches these tables.
-- One row per device that turned notifications on.
create table if not exists public.year22_push (
  endpoint   text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists year22_push_user on public.year22_push (user_id);
alter table public.year22_push enable row level security;
revoke all on public.year22_push from anon, authenticated;
grant select, insert, update, delete on public.year22_push to service_role;

-- The site's own signing keys: a single row the server makes the first time it needs them.
-- Deleting it turns notifications off on every device until each one opens the app again.
create table if not exists public.year22_push_keys (
  id          int primary key default 1 check (id = 1),
  public_key  text not null,
  private_key text not null
);
alter table public.year22_push_keys enable row level security;
revoke all on public.year22_push_keys from anon, authenticated;
grant select, insert, update, delete on public.year22_push_keys to service_role;

-- Resets people made to their plan: one a month and three a year, whichever kind. Only the server touches this table.
create table if not exists public.year22_resets (
  user_id uuid not null references auth.users (id) on delete cascade,
  month   date not null check (extract(day from month) = 1),
  day     date not null,
  kind    text not null check (kind in ('day', 'soft', 'all')),
  primary key (user_id, month)
);
alter table public.year22_resets enable row level security;
revoke all on public.year22_resets from anon, authenticated;
grant select, insert, update, delete on public.year22_resets to service_role;

-- Saves the plan after a reset and counts it, both or neither. Answers 'ok', 'limit' or 'missing'.
create or replace function public.year22_reset(p_user uuid, p_kind text, p_day date, p_state jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('reset:' || p_user::text));
  if exists (select 1 from public.year22_resets where user_id = p_user and month = date_trunc('month', p_day)::date)
    or (select count(*) from public.year22_resets where user_id = p_user and extract(year from month) = extract(year from p_day)) >= 3 then
    return 'limit';
  end if;
  update public.year22 set state = p_state, updated_at = now() where user_id = p_user;
  if not found then return 'missing'; end if;
  insert into public.year22_resets (user_id, month, day, kind) values (p_user, date_trunc('month', p_day)::date, p_day, p_kind);
  if p_kind = 'all' then delete from public.year22_reminder_sends where user_id = p_user; end if;
  return 'ok';
end;
$$;
revoke all on function public.year22_reset(uuid, text, date, jsonb) from public, anon, authenticated;
grant execute on function public.year22_reset(uuid, text, date, jsonb) to service_role;

-- Run the reminder sender every 5 minutes (this also keeps the project awake).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- The job reads CRON_SECRET from Supabase Vault, so the secret never lives in
-- this file. Store it once (same value as CRON_SECRET in Vercel) by running:
--   select vault.create_secret('PASTE_CRON_SECRET_HERE', 'year22_cron_secret');
-- Re-running cron.schedule with the same name just updates the job.
select cron.schedule('year22-reminders', '*/5 * * * *', $$
  select net.http_post(
    url     := 'https://mustarplan.vercel.app/api/cron/reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'year22_cron_secret'),
      'Content-Type', 'application/json'),
    body    := '{}'::jsonb
  );
$$);
