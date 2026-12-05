create table if not exists oauth_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_hash text not null,
  client_name text,
  scope text not null default '',
  code_id uuid not null unique,
  refresh_id uuid not null,
  previous_refresh_id uuid,
  created_at timestamptz not null default now(),
  refreshed_at timestamptz,
  revoked_at timestamptz
);

alter table oauth_grants enable row level security;
create policy "owner reads" on oauth_grants for select to authenticated
  using ((select auth.uid()) = user_id);
