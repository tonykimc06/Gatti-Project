create extension if not exists pgcrypto;

create type public.friend_status as enum ('pending', 'accepted', 'blocked');
create type public.promise_status as enum (
  'needs_response',
  'coordinating',
  'change_requested',
  'confirmed',
  'cancelled'
);
create type public.participant_response as enum (
  'pending',
  'accepted',
  'declined'
);
create type public.proposal_status as enum (
  'active',
  'accepted',
  'declined',
  'superseded'
);
create type public.message_sender_type as enum ('user', 'system');
create type public.event_visibility as enum (
  'public',
  'followers',
  'mutuals',
  'close_friends'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  username text not null unique,
  avatar_url text,
  availability_status text not null default 'free',
  preferences text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^@[a-zA-Z0-9_]{3,30}$')
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status public.friend_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint no_self_friendship check (requester_id <> addressee_id),
  constraint unique_friendship unique (requester_id, addressee_id)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  visibility public.event_visibility not null default 'public',
  external_calendar_id text,
  external_event_id text,
  promise_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_event_time check (end_at > start_at)
);

create table public.promises (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  creator_id uuid not null references public.profiles(id) on delete cascade,
  status public.promise_status not null default 'coordinating',
  place_text text not null default '장소 미정',
  response_deadline_at timestamptz,
  confirmed_proposal_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.promise_participants (
  id uuid primary key default gen_random_uuid(),
  promise_id uuid not null references public.promises(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  response public.participant_response not null default 'pending',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_promise_participant unique (promise_id, user_id)
);

create table public.promise_proposals (
  id uuid primary key default gen_random_uuid(),
  promise_id uuid not null references public.promises(id) on delete cascade,
  proposer_id uuid not null references public.profiles(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  place_text text not null default '장소 미정',
  note text,
  status public.proposal_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_proposal_time check (end_at > start_at)
);

alter table public.events
  add constraint events_promise_id_fkey
  foreign key (promise_id) references public.promises(id) on delete set null;

alter table public.promises
  add constraint promises_confirmed_proposal_id_fkey
  foreign key (confirmed_proposal_id) references public.promise_proposals(id) on delete set null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  promise_id uuid not null references public.promises(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_type public.message_sender_type not null default 'user',
  body text,
  event_card jsonb,
  created_at timestamptz not null default now(),
  constraint message_has_content check (body is not null or event_card is not null)
);

create table public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique,
  platform text not null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  promise_id uuid references public.promises(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index friendships_requester_idx on public.friendships(requester_id);
create index friendships_addressee_idx on public.friendships(addressee_id);
create index events_owner_start_idx on public.events(owner_id, start_at);
create index promise_participants_user_idx on public.promise_participants(user_id);
create index promise_proposals_promise_idx on public.promise_proposals(promise_id);
create index messages_promise_created_idx on public.messages(promise_id, created_at);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

create trigger friendships_touch_updated_at
before update on public.friendships
for each row execute function public.touch_updated_at();

create trigger events_touch_updated_at
before update on public.events
for each row execute function public.touch_updated_at();

create trigger promises_touch_updated_at
before update on public.promises
for each row execute function public.touch_updated_at();

create trigger promise_participants_touch_updated_at
before update on public.promise_participants
for each row execute function public.touch_updated_at();

create trigger promise_proposals_touch_updated_at
before update on public.promise_proposals
for each row execute function public.touch_updated_at();

create or replace function public.is_promise_participant(target_promise_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.promise_participants pp
    where pp.promise_id = target_promise_id
      and pp.user_id = auth.uid()
  );
$$;

create or replace function public.are_friends(target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = auth.uid() and f.addressee_id = target_user_id)
        or
        (f.addressee_id = auth.uid() and f.requester_id = target_user_id)
      )
  );
$$;

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.events enable row level security;
alter table public.promises enable row level security;
alter table public.promise_participants enable row level security;
alter table public.promise_proposals enable row level security;
alter table public.messages enable row level security;
alter table public.device_push_tokens enable row level security;
alter table public.notifications enable row level security;

create policy "profiles are visible to signed in users"
on public.profiles for select
to authenticated
using (true);

create policy "users insert own profile"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

create policy "users update own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "friendships visible to either side"
on public.friendships for select
to authenticated
using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "users create outgoing friendships"
on public.friendships for insert
to authenticated
with check (requester_id = auth.uid());

create policy "friendships update by either side"
on public.friendships for update
to authenticated
using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "events visible by owner or accepted friend"
on public.events for select
to authenticated
using (
  owner_id = auth.uid()
  or visibility = 'public'
  or public.are_friends(owner_id)
);

create policy "users manage own events"
on public.events for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "promises visible to participants"
on public.promises for select
to authenticated
using (creator_id = auth.uid() or public.is_promise_participant(id));

create policy "users create promises"
on public.promises for insert
to authenticated
with check (creator_id = auth.uid());

create policy "participants can update promises"
on public.promises for update
to authenticated
using (public.is_promise_participant(id));

create policy "participants visible to same promise participants"
on public.promise_participants for select
to authenticated
using (public.is_promise_participant(promise_id));

create policy "creator can add participants"
on public.promise_participants for insert
to authenticated
with check (
  exists (
    select 1 from public.promises p
    where p.id = promise_id
      and p.creator_id = auth.uid()
  )
  or user_id = auth.uid()
);

create policy "users update own participant row"
on public.promise_participants for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "proposals visible to promise participants"
on public.promise_proposals for select
to authenticated
using (public.is_promise_participant(promise_id));

create policy "participants create proposals"
on public.promise_proposals for insert
to authenticated
with check (proposer_id = auth.uid() and public.is_promise_participant(promise_id));

create policy "participants update proposals"
on public.promise_proposals for update
to authenticated
using (public.is_promise_participant(promise_id));

create policy "messages visible to promise participants"
on public.messages for select
to authenticated
using (public.is_promise_participant(promise_id));

create policy "participants send messages"
on public.messages for insert
to authenticated
with check (
  public.is_promise_participant(promise_id)
  and (sender_id = auth.uid() or sender_type = 'system')
);

create policy "users manage own push tokens"
on public.device_push_tokens for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "users see own notifications"
on public.notifications for select
to authenticated
using (user_id = auth.uid());

create policy "users update own notifications"
on public.notifications for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
