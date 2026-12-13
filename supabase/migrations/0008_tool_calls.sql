create table if not exists tool_calls (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  called_on   date not null,
  tool        text not null,
  out_chars   int not null default 0,
  is_error    boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists tool_calls_day_idx on tool_calls (user_id, called_on);

alter table tool_calls enable row level security;
create policy "owner reads" on tool_calls for select to authenticated
  using ((select auth.uid()) = user_id);
