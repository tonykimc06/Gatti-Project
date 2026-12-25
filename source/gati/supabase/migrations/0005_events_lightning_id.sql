alter table public.events
add column if not exists lightning_id uuid;

alter table public.events
drop constraint if exists events_lightning_id_fkey;

alter table public.events
add constraint events_lightning_id_fkey
foreign key (lightning_id)
references public.lightning_promises(id)
on delete set null;

create unique index if not exists events_owner_lightning_unique
on public.events(owner_id, lightning_id)
where lightning_id is not null;

create index if not exists events_lightning_idx
on public.events(lightning_id)
where lightning_id is not null;

update public.events e
set lightning_id = l.id
from public.lightning_promises l
join public.lightning_participants lp
  on lp.lightning_id = l.id
where e.lightning_id is null
  and e.promise_id is null
  and e.owner_id = lp.user_id
  and lp.status = 'accepted'
  and e.title = l.title
  and e.start_at = l.start_at
  and e.end_at = l.end_at;

create or replace function public.confirm_lightning_and_create_events(target_lightning_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target_lightning public.lightning_promises%rowtype;
  accepted_count integer;
begin
  select *
  into target_lightning
  from public.lightning_promises
  where id = target_lightning_id;

  if not found then
    raise exception 'Lightning promise not found';
  end if;

  if target_lightning.status <> 'open' then
    return;
  end if;

  select count(*)
  into accepted_count
  from public.lightning_participants
  where lightning_id = target_lightning_id
    and status = 'accepted'
    and is_creator = false;

  if accepted_count < target_lightning.capacity then
    return;
  end if;

  update public.lightning_promises
  set status = 'confirmed'
  where id = target_lightning_id;

  insert into public.events (
    owner_id,
    title,
    start_at,
    end_at,
    all_day,
    visibility,
    promise_id,
    lightning_id
  )
  select
    lp.user_id,
    target_lightning.title,
    target_lightning.start_at,
    target_lightning.end_at,
    false,
    'followers',
    null,
    target_lightning_id
  from public.lightning_participants lp
  where lp.lightning_id = target_lightning_id
    and lp.status = 'accepted'
  on conflict (owner_id, lightning_id)
  where lightning_id is not null
  do update set
    title = excluded.title,
    start_at = excluded.start_at,
    end_at = excluded.end_at,
    all_day = excluded.all_day,
    visibility = excluded.visibility,
    updated_at = now();
end;
$$;
