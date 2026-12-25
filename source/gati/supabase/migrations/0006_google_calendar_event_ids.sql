alter table public.events
add column if not exists google_calendar_id text,
add column if not exists google_event_id text;

create index if not exists events_google_event_idx
on public.events(google_event_id)
where google_event_id is not null;
