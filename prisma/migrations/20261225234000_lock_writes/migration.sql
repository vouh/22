-- Run this only after the site version that saves through /api/state and /api/hero is deployed.
-- Plan data and pictures are then saved by the site server after it checks them.
-- Signed-in people can still read their own rows and picture, and nothing else.

drop policy if exists "own row" on public.year22;
drop policy if exists "own row read" on public.year22;
create policy "own row read" on public.year22
  for select to authenticated
  using ((select auth.uid()) = user_id);
revoke insert, update, delete, truncate on public.year22 from anon, authenticated;
grant select on public.year22 to authenticated;
grant select, insert, update, delete on public.year22 to service_role;

revoke all on public.year22_heroes from anon, authenticated;
grant select on public.year22_heroes to authenticated;
grant select, insert, update, delete on public.year22_heroes to service_role;
drop policy if exists "own hero" on public.year22_heroes;
drop policy if exists "own hero read" on public.year22_heroes;
create policy "own hero read" on public.year22_heroes
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "own hero picture" on storage.objects;
drop policy if exists "own hero picture read" on storage.objects;
create policy "own hero picture read" on storage.objects
  for select to authenticated
  using (bucket_id = 'heroes' and name = (select auth.uid())::text || '/hero.jpg');
