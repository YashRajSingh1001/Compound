alter table weekly_targets
  add column if not exists per_weekday numeric,
  add column if not exists per_weekend_day numeric;
