create table if not exists money_budgets (
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  category       text not null,
  monthly_amount numeric not null check (monthly_amount >= 0),
  updated_at     timestamptz not null default now(),
  primary key (user_id, category)
);

alter table money_budgets enable row level security;
create policy "owner only" on money_budgets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table nutrition_targets add column if not exists weight_goal_kg numeric;
