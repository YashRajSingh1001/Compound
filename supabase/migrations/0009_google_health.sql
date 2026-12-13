create table if not exists google_health_tokens (
  user_id       uuid primary key references auth.users on delete cascade,
  refresh_token text not null,
  access_token  text,
  expires_at    timestamptz,
  scope         text,
  connected_at  timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table google_health_tokens enable row level security;

create table if not exists health_daily (
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  date         date not null,
  steps        int,
  distance_m   numeric,
  active_kcal  numeric,
  total_kcal   numeric,
  hr_avg       numeric,
  hr_min       numeric,
  hr_max       numeric,
  sleep_min    int,
  weight_kg    numeric,
  source       text not null default 'google_health',
  updated_at   timestamptz not null default now(),
  primary key (user_id, date)
);

alter table health_daily enable row level security;
create policy "owner reads" on health_daily for select to authenticated
  using ((select auth.uid()) = user_id);
