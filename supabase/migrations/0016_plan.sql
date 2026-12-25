create table if not exists plan_year (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year        int not null,
  centre_goal text not null,
  notes       text,
  created_at  timestamptz not null default now(),
  primary key (user_id, year)
);

alter table plan_year enable row level security;
create policy "owner only" on plan_year for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists plan_pillar (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  year        int not null,
  position    int not null,
  name        text not null,
  primary key (user_id, id)
);

alter table plan_pillar enable row level security;
create policy "owner only" on plan_pillar for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists plan_action (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  pillar_id   text not null,
  position    int not null default 0,
  text        text not null,
  due_date    date,
  recurrence  text,
  status      text not null default 'not_started' check (status in ('not_started', 'on_track', 'done', 'dropped')),
  note        text,
  primary key (user_id, id)
);

alter table plan_action enable row level security;
create policy "owner only" on plan_action for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists plan_month (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year        int not null,
  month       int not null check (month between 1 and 12),
  theme       text,
  review_date date,
  tolerance_pct int not null default 80,
  status      text not null default 'open',
  notes       text,
  primary key (user_id, year, month)
);

alter table plan_month enable row level security;
create policy "owner only" on plan_month for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists commitment (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  title       text not null,
  pillar_id   text,
  cadence     text not null check (cadence in ('daily', 'weekly', 'monthly', 'once')),
  amount      numeric,
  amount_weekend numeric,
  unit        text,
  must_hit    boolean not null default false,
  start_date  date not null,
  end_date    date,
  due_date    date,
  status      text not null default 'active' check (status in ('active', 'paused', 'dropped', 'done')),
  metric_key  text,
  note        text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

alter table commitment enable row level security;
create policy "owner only" on commitment for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists commitment_log (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id            uuid primary key default gen_random_uuid(),
  commitment_id text not null,
  log_date      date not null,
  value         numeric not null default 1,
  note          text,
  source        text not null default 'chat',
  created_at    timestamptz not null default now()
);

alter table commitment_log enable row level security;
create policy "owner only" on commitment_log for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists monthly_review (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year          int not null,
  month         int not null check (month between 1 and 12),
  held_on       date,
  rating        text,
  score         numeric,
  stake_triggered boolean not null default false,
  reflection    text,
  locked        boolean not null default false,
  details       jsonb,
  primary key (user_id, year, month)
);

alter table monthly_review enable row level security;
create policy "owner only" on monthly_review for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists review_metric (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id           uuid primary key default gen_random_uuid(),
  year         int not null,
  month        int not null,
  key          text not null,
  value_number numeric,
  value_text   text,
  unit         text,
  source       text not null default 'user',
  measured_on  date,
  created_at   timestamptz not null default now()
);

alter table review_metric enable row level security;
create policy "owner only" on review_metric for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists year_summary (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year       int not null,
  headline   text,
  created_at timestamptz not null default now(),
  primary key (user_id, year)
);

alter table year_summary enable row level security;
create policy "owner only" on year_summary for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists year_summary_item (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id        uuid primary key default gen_random_uuid(),
  year      int not null,
  area      text not null,
  text      text not null,
  figure    text,
  confirmed boolean not null default false,
  position  int not null default 0
);

alter table year_summary_item enable row level security;
create policy "owner only" on year_summary_item for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists stake_state (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year   int not null,
  month  int not null,
  active boolean not null default false,
  rule   text,
  reason text,
  primary key (user_id, year, month)
);

alter table stake_state enable row level security;
create policy "owner only" on stake_state for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create index if not exists commitment_log_lookup on commitment_log (user_id, commitment_id, log_date);
create index if not exists review_metric_lookup on review_metric (user_id, key, year, month);
