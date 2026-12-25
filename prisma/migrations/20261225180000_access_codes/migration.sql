-- Access codes: 4 characters that open a person's look (hero image, colours, fonts)
-- before sign-in. A code never replaces the password. Only the server touches these.
create table if not exists public.year22_access (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{4}$'),
  updated_at timestamptz not null default now()
);
alter table public.year22_access enable row level security;
revoke all on public.year22_access from anon, authenticated;
grant select, insert, update, delete on public.year22_access to service_role;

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
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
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
      made := made || substr(letters, 1 + get_byte(bytes, i) % 32, 1);
    end loop;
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
grant select, insert, update, delete on public.year22_heroes to authenticated, service_role;
drop policy if exists "own hero" on public.year22_heroes;
create policy "own hero" on public.year22_heroes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Accounts that already exist get a code now.
select public.year22_access_code(id) from auth.users;
