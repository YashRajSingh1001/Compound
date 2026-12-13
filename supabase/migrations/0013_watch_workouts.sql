create table if not exists watch_workouts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  external_id  text not null,
  date         date not null,
  kind         text not null default 'other',
  name         text,
  duration_min numeric,
  distance_km  numeric,
  avg_hr       int,
  calories     int,
  started_at   timestamptz,
  state        text not null default 'pending' check (state in ('pending', 'counted', 'dismissed')),
  session_id   uuid references workout_sessions on delete set null,
  created_at   timestamptz not null default now(),
  unique (user_id, external_id)
);

create index if not exists watch_workouts_state on watch_workouts (user_id, state, date);

alter table watch_workouts enable row level security;
create policy "owner only" on watch_workouts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
