create table if not exists workout_plan (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  focus text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, weekday)
);

alter table workout_plan enable row level security;
create policy "owner only" on workout_plan for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
