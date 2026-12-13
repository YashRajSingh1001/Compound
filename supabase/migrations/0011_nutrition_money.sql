create table if not exists food_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  date       date not null,
  meal       text not null default 'snack' check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  name       text not null,
  kcal       numeric not null default 0,
  protein_g  numeric not null default 0,
  carbs_g    numeric not null default 0,
  fat_g      numeric not null default 0,
  fiber_g    numeric not null default 0,
  notes      text,
  eaten_at   timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists food_entries_day on food_entries (user_id, date);

create table if not exists water_entries (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  date       date not null,
  ml         int not null,
  at         timestamptz not null default now()
);
create index if not exists water_entries_day on water_entries (user_id, date);

create table if not exists body_scans (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  date         date not null,
  weight_kg    numeric,
  body_fat_pct numeric,
  muscle_kg    numeric,
  waist_cm     numeric,
  notes        text,
  created_at   timestamptz not null default now(),
  unique (user_id, date)
);

create table if not exists nutrition_targets (
  user_id    uuid primary key default auth.uid() references auth.users on delete cascade,
  kcal       int not null default 2200,
  protein_g  int not null default 130,
  carbs_g    int,
  fat_g      int,
  water_ml   int not null default 3000,
  updated_at timestamptz not null default now()
);

create table if not exists money_accounts (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  id         text not null,
  name       text not null,
  kind       text not null default 'bank' check (kind in ('bank', 'cash', 'credit', 'investment', 'wallet')),
  managed_by text,
  opening    numeric not null default 0,
  note       text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists money_categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  parent_id  uuid references money_categories on delete cascade,
  kind       text not null default 'expense' check (kind in ('expense', 'income', 'transfer', 'investment')),
  created_at timestamptz not null default now()
);
create unique index if not exists money_categories_unique on money_categories (user_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

create table if not exists money_transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  date        date not null,
  amount      numeric not null check (amount >= 0),
  direction   text not null check (direction in ('out', 'in')),
  account_id  text,
  category_id uuid references money_categories on delete set null,
  merchant    text,
  note        text,
  source      text not null default 'chat' check (source in ('chat', 'statement', 'screenshot', 'import')),
  created_at  timestamptz not null default now()
);
create index if not exists money_tx_day on money_transactions (user_id, date);

create table if not exists money_holdings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  account_id    text not null,
  name          text not null,
  kind          text not null default 'stock' check (kind in ('stock', 'mutual_fund', 'etf', 'fd', 'gold', 'crypto', 'other')),
  units         numeric,
  invested      numeric not null default 0,
  current_value numeric not null default 0,
  as_of         date not null default current_date,
  updated_at    timestamptz not null default now(),
  unique (user_id, account_id, name)
);

alter table food_entries enable row level security;
create policy "owner only" on food_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table water_entries enable row level security;
create policy "owner only" on water_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table body_scans enable row level security;
create policy "owner only" on body_scans for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table nutrition_targets enable row level security;
create policy "owner only" on nutrition_targets for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table money_accounts enable row level security;
create policy "owner only" on money_accounts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table money_categories enable row level security;
create policy "owner only" on money_categories for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table money_transactions enable row level security;
create policy "owner only" on money_transactions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table money_holdings enable row level security;
create policy "owner only" on money_holdings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
