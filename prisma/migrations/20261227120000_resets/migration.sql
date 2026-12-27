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
