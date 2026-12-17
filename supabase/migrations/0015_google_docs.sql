create table if not exists google_docs_tokens (
  user_id       uuid primary key references auth.users on delete cascade,
  refresh_token text not null,
  access_token  text,
  expires_at    timestamptz,
  doc_id        text,
  doc_title     text,
  connected_at  timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table google_docs_tokens enable row level security;
