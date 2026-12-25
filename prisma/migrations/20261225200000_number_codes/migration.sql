-- Access codes become 4 numbers, with no letters. Everyone with an older code gets a new one.
alter table public.year22_access drop constraint if exists year22_access_code_check;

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

select public.year22_access_code(user_id, true) from public.year22_access where code !~ '^[0-9]{4}$';
alter table public.year22_access add constraint year22_access_code_check check (code ~ '^[0-9]{4}$');
