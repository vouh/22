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
