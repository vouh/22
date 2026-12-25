-- Personal pictures live in a private bucket: compressed JPEGs, 2 MB at most, one per person
-- at "<user id>/hero.jpg". Pictures still in year22_heroes move here when next loaded or changed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('heroes', 'heroes', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

drop policy if exists "own hero picture" on storage.objects;
create policy "own hero picture" on storage.objects
  for all to authenticated
  using (bucket_id = 'heroes' and name = (select auth.uid())::text || '/hero.jpg')
  with check (bucket_id = 'heroes' and name = (select auth.uid())::text || '/hero.jpg');

-- Check the rules, leaving nothing behind: the inner block always ends in an error, which undoes its rows.
do $$
declare
  me constant text := '00000000-0000-4000-8000-000000000001';
  other constant text := '00000000-0000-4000-8000-000000000002';
  result text := '';
begin
  begin
    insert into storage.objects (bucket_id, name) values ('heroes', other || '/hero.jpg');
    perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', me, true);
    set local role authenticated;
    insert into storage.objects (bucket_id, name) values ('heroes', me || '/hero.jpg');
    if (select count(*) from storage.objects where bucket_id = 'heroes') <> 1 then result := result || ' sees other pictures;'; end if;
    begin
      insert into storage.objects (bucket_id, name) values ('heroes', other || '/more.jpg');
      result := result || ' can write to another folder;';
    exception when insufficient_privilege then null; end;
    begin
      insert into storage.objects (bucket_id, name) values ('heroes', me || '/second.jpg');
      result := result || ' can store a second file;';
    exception when insufficient_privilege then null; end;
    set local role anon;
    if exists (select 1 from storage.objects where bucket_id = 'heroes') then result := result || ' visible when signed out;'; end if;
    raise exception using errcode = 'P0999', message = result;
  exception when sqlstate 'P0999' then result := sqlerrm; end;
  if result <> '' then raise exception 'Picture rules are wrong:%', result; end if;
end $$;
