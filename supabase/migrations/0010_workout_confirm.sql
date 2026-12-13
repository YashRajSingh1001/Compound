alter table workout_sessions add column if not exists confirmed boolean;

update workout_sessions s
set confirmed = true
where s.source = 'fitbit'
  and s.confirmed is null
  and exists (select 1 from log_entries l where l.session_id = s.id);
