create table goals (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  title       text not null,
  kind        text not null check (kind in ('number', 'milestone')),
  current     numeric,
  target      numeric,
  unit        text,
  deadline    date,
  status      text,
  note        text,
  metric      text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  date          date not null,
  kind          text not null check (kind in ('strength', 'run', 'cardio', 'mobility', 'sport', 'other')),
  focus         text,
  status        text not null default 'planned' check (status in ('planned', 'in_progress', 'done', 'skipped')),
  source        text not null default 'claude' check (source in ('claude', 'web', 'strava', 'fitbit', 'cultfit', 'seed')),
  external_id   text,
  duration_min  numeric,
  distance_km   numeric,
  avg_hr        int,
  calories      int,
  notes         text,
  finished_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, source, external_id)
);

create index workout_sessions_date_idx on workout_sessions (user_id, date);

create table workout_sets (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users on delete cascade,
  session_id         uuid not null references workout_sessions on delete cascade,
  exercise           text not null,
  set_n              int not null,
  planned_reps       int,
  planned_weight_kg  numeric,
  actual_reps        int,
  actual_weight_kg   numeric,
  note               text,
  done_at            timestamptz,
  unique (session_id, exercise, set_n)
);

create table log_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  date        date not null,
  area        text not null check (area in ('content', 'study', 'work', 'fitness', 'writing', 'life')),
  kind        text not null check (kind in ('posted', 'recorded', 'studied', 'workout', 'run', 'note', 'milestone')),
  account     text,
  n           numeric,
  minutes     numeric,
  text        text not null,
  course_id   text,
  session_id  uuid references workout_sessions on delete set null,
  source      text not null default 'claude' check (source in ('claude', 'web', 'seed', 'v1', 'strava', 'fitbit')),
  created_at  timestamptz not null default now()
);

create index log_entries_date_idx on log_entries (user_id, date);

create table day_checkins (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  date        date not null,
  rating      text not null check (rating in ('Great', 'Good', 'Okay', 'Bad')),
  verdict     text,
  summary     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, date)
);

create table courses (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  title       text not null,
  provider    text,
  goal_id     text,
  active      boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table course_sections (
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  course_id     text not null,
  n             int not null,
  title         text not null,
  duration_min  int not null default 0,
  done_min      int not null default 0,
  status        text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  notes         text,
  updated_at    timestamptz not null default now(),
  primary key (user_id, course_id, n),
  foreign key (user_id, course_id) references courses (user_id, id) on delete cascade
);

create table reading_items (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null default gen_random_uuid()::text,
  title       text not null,
  questions   text[] not null default '{}',
  status      text not null default 'to read' check (status in ('to read', 'reading', 'done', 'dropped')),
  notes       text,
  added       date not null default current_date,
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table backlog_items (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null default gen_random_uuid()::text,
  title       text not null,
  status      text not null default 'to do' check (status in ('to do', 'blocked', 'doing', 'done', 'dropped')),
  next_step   text,
  added       date not null default current_date,
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table metric_snapshots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  metric      text not null,
  value       numeric not null,
  date        date not null,
  source      text,
  created_at  timestamptz not null default now(),
  unique (user_id, metric, date)
);

create table weekly_targets (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  key         text not null,
  label       text not null,
  area        text,
  kind        text,
  account     text,
  measure     text not null default 'count' check (measure in ('count', 'n', 'minutes', 'days', 'checkins')),
  target      numeric not null,
  active      boolean not null default true,
  sort_order  int not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (user_id, key)
);

create trigger goals_updated_at before update on goals for each row execute function set_updated_at();
create trigger workout_sessions_updated_at before update on workout_sessions for each row execute function set_updated_at();
create trigger day_checkins_updated_at before update on day_checkins for each row execute function set_updated_at();
create trigger course_sections_updated_at before update on course_sections for each row execute function set_updated_at();
create trigger reading_items_updated_at before update on reading_items for each row execute function set_updated_at();
create trigger backlog_items_updated_at before update on backlog_items for each row execute function set_updated_at();
create trigger weekly_targets_updated_at before update on weekly_targets for each row execute function set_updated_at();

alter table goals enable row level security;
create policy "owner only" on goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table workout_sessions enable row level security;
create policy "owner only" on workout_sessions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table workout_sets enable row level security;
create policy "owner only" on workout_sets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table log_entries enable row level security;
create policy "owner only" on log_entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table day_checkins enable row level security;
create policy "owner only" on day_checkins for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table courses enable row level security;
create policy "owner only" on courses for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table course_sections enable row level security;
create policy "owner only" on course_sections for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table reading_items enable row level security;
create policy "owner only" on reading_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table backlog_items enable row level security;
create policy "owner only" on backlog_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table metric_snapshots enable row level security;
create policy "owner only" on metric_snapshots for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table weekly_targets enable row level security;
create policy "owner only" on weekly_targets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
