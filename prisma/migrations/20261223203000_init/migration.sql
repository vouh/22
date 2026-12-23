-- Additive Year 22 migration. Creates the app tables if they are missing.
-- Does not drop or alter any other tables in this database.
create table if not exists public.year22 (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  state      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.year22 enable row level security;

drop policy if exists "own row" on public.year22;
create policy "own row" on public.year22
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create table if not exists public.year22_reminder_sends (
  user_id  uuid not null references auth.users (id) on delete cascade,
  item_key text not null,
  day      date not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, item_key, day)
);

alter table public.year22_reminder_sends enable row level security;
