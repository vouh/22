-- Run this only after the site version that loads through GET /api/state and /api/hero is deployed.
-- Browsers can then neither read nor write plans and pictures; only the site server can.

drop policy if exists "own row" on public.year22;
drop policy if exists "own row read" on public.year22;
revoke all on public.year22 from anon, authenticated;
grant select, insert, update, delete on public.year22 to service_role;

drop policy if exists "own hero" on public.year22_heroes;
drop policy if exists "own hero read" on public.year22_heroes;
revoke all on public.year22_heroes from anon, authenticated;
grant select, insert, update, delete on public.year22_heroes to service_role;

drop policy if exists "own hero picture" on storage.objects;
drop policy if exists "own hero picture read" on storage.objects;

revoke all on public.year22_reminder_sends from anon, authenticated;
grant select, insert, update, delete on public.year22_reminder_sends to service_role;

-- Undone as a whole if a browser role could still reach any of this site's tables.
do $$
declare found text;
begin
  select string_agg(r.role || ' ' || c.relname, ', ') into found
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join (values ('anon'), ('authenticated')) r(role)
  where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'year22%'
    and has_table_privilege(r.role, c.oid, 'select, insert, update, delete');
  if found is not null then raise exception 'Browsers can still reach: %', found; end if;
end $$;
