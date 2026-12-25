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
