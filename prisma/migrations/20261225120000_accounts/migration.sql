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
