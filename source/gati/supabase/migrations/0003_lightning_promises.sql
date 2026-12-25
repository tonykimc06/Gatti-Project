create type public.lightning_status as enum (
  'open',
  'confirmed',
  'cancelled',
  'closed'
);

create type public.lightning_visibility as enum (
  'friends',
  'selected_group',
  'interest_tag'
);

create type public.lightning_confirm_mode as enum (
  'first_come',
  'creator_approval',
  'full_capacity'
);

create type public.lightning_participant_status as enum (
  'interested',
  'requested',
  'accepted',
  'declined'
);

create table public.lightning_promises (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  place_text text not null default '장소 미정',
  capacity integer not null default 1,
  visibility public.lightning_visibility not null default 'friends',
  confirm_mode public.lightning_confirm_mode not null default 'first_come',
  status public.lightning_status not null default 'open',
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_lightning_time check (end_at > start_at),
  constraint valid_lightning_capacity check (capacity > 0 and capacity <= 50)
);

create table public.lightning_participants (
  id uuid primary key default gen_random_uuid(),
  lightning_id uuid not null references public.lightning_promises(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status public.lightning_participant_status not null default 'interested',
  is_creator boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_lightning_participant unique (lightning_id, user_id)
);

create index lightning_promises_creator_idx on public.lightning_promises(creator_id);
create index lightning_promises_start_idx on public.lightning_promises(start_at);
create index lightning_participants_lightning_idx on public.lightning_participants(lightning_id);
create index lightning_participants_user_idx on public.lightning_participants(user_id);

create trigger lightning_promises_touch_updated_at
before update on public.lightning_promises
for each row execute function public.touch_updated_at();

create trigger lightning_participants_touch_updated_at
before update on public.lightning_participants
for each row execute function public.touch_updated_at();

create or replace function public.is_lightning_visible(target_lightning_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lightning_promises l
    where l.id = target_lightning_id
      and (
        l.creator_id = auth.uid()
        or exists (
          select 1
          from public.lightning_participants lp
          where lp.lightning_id = l.id
            and lp.user_id = auth.uid()
        )
        or (
          l.visibility in ('friends', 'selected_group', 'interest_tag')
          and public.are_friends(l.creator_id)
        )
      )
  );
$$;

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
    promise_id
  )
  select
    lp.user_id,
    target_lightning.title,
    target_lightning.start_at,
    target_lightning.end_at,
    false,
    'followers',
    null
  from public.lightning_participants lp
  where lp.lightning_id = target_lightning_id
    and lp.status = 'accepted'
  on conflict do nothing;
end;
$$;

alter table public.lightning_promises enable row level security;
alter table public.lightning_participants enable row level security;

create policy "visible lightning promises"
on public.lightning_promises for select
to authenticated
using (public.is_lightning_visible(id));

create policy "users create own lightning promises"
on public.lightning_promises for insert
to authenticated
with check (creator_id = auth.uid());

create policy "creators update own lightning promises"
on public.lightning_promises for update
to authenticated
using (creator_id = auth.uid())
with check (creator_id = auth.uid());

create policy "visible lightning participants"
on public.lightning_participants for select
to authenticated
using (public.is_lightning_visible(lightning_id));

create policy "users join visible lightning promises"
on public.lightning_participants for insert
to authenticated
with check (
  user_id = auth.uid()
  and public.is_lightning_visible(lightning_id)
);

create policy "users update own lightning participant row"
on public.lightning_participants for update
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.lightning_promises l
    where l.id = lightning_id
      and l.creator_id = auth.uid()
  )
)
with check (
  user_id = auth.uid()
  or exists (
    select 1
    from public.lightning_promises l
    where l.id = lightning_id
      and l.creator_id = auth.uid()
  )
);
