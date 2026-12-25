-- Gatti 2 schema draft
-- Apply from the Supabase SQL editor or with:
-- supabase db push

create extension if not exists pgcrypto;

do $$
begin
  create type public.circle_visibility as enum ('private');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.club_visibility as enum ('public', 'private', 'invite_only');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.member_role as enum ('owner', 'admin', 'member');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.appointment_status as enum ('needs_response', 'coordinating', 'confirmed', 'cancelled', 'completed');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.participant_status as enum ('pending', 'accepted', 'declined', 'tentative');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.candidate_status as enum ('proposed', 'selected', 'rejected');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.calendar_provider as enum ('apple', 'google');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  subtitle text,
  avatar_url text,
  university text,
  department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  icon_name text,
  visibility public.circle_visibility not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.circle_people (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  unique (circle_id, person_id)
);

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  image_url text,
  visibility public.club_visibility not null default 'public',
  member_count integer not null default 1 check (member_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique (club_id, user_id)
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  circle_id uuid references public.circles (id) on delete set null,
  club_id uuid references public.clubs (id) on delete set null,
  title text not null,
  topic text,
  place text,
  message text,
  status public.appointment_status not null default 'needs_response',
  selected_candidate_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointment_participants (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.participant_status not null default 'pending',
  response_message text,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (appointment_id, user_id)
);

create table if not exists public.appointment_candidates (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  place text,
  status public.candidate_status not null default 'proposed',
  score numeric(5,2),
  reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

alter table public.appointments
  drop constraint if exists appointments_selected_candidate_id_fkey;

alter table public.appointments
  add constraint appointments_selected_candidate_id_fkey
  foreign key (selected_candidate_id)
  references public.appointment_candidates (id)
  on delete set null;

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  title text not null,
  place text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  source text not null default 'gatti',
  external_provider public.calendar_provider,
  external_event_id text,
  sync_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.calendar_sync_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  provider public.calendar_provider not null,
  provider_account_id text,
  display_name text,
  is_connected boolean not null default false,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, provider)
);

create index if not exists circles_owner_id_idx on public.circles (owner_id);
create index if not exists circle_people_circle_id_idx on public.circle_people (circle_id);
create index if not exists circle_people_person_id_idx on public.circle_people (person_id);
create index if not exists clubs_owner_id_idx on public.clubs (owner_id);
create index if not exists club_members_club_id_idx on public.club_members (club_id);
create index if not exists club_members_user_id_idx on public.club_members (user_id);
create index if not exists appointments_creator_id_idx on public.appointments (creator_id);
create index if not exists appointments_circle_id_idx on public.appointments (circle_id);
create index if not exists appointments_club_id_idx on public.appointments (club_id);
create index if not exists appointment_participants_appointment_id_idx on public.appointment_participants (appointment_id);
create index if not exists appointment_participants_user_id_idx on public.appointment_participants (user_id);
create index if not exists appointment_candidates_appointment_id_idx on public.appointment_candidates (appointment_id);
create index if not exists calendar_events_owner_id_starts_at_idx on public.calendar_events (owner_id, starts_at);
create index if not exists calendar_events_appointment_id_idx on public.calendar_events (appointment_id);
create index if not exists calendar_sync_accounts_owner_id_idx on public.calendar_sync_accounts (owner_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_club_member(target_club_id uuid, target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members
    where club_id = target_club_id
      and user_id = target_user_id
  );
$$;

create or replace function public.is_club_admin(target_club_id uuid, target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members
    where club_id = target_club_id
      and user_id = target_user_id
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_appointment_participant(target_appointment_id uuid, target_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.appointment_participants
    where appointment_id = target_appointment_id
      and user_id = target_user_id
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'name', 'Gatti user'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function public.add_club_owner_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.club_members (club_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (club_id, user_id) do nothing;

  return new;
end;
$$;

create or replace function public.refresh_club_member_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_club_id uuid;
begin
  if tg_op = 'DELETE' then
    target_club_id = old.club_id;
  else
    target_club_id = new.club_id;
  end if;

  update public.clubs
  set member_count = (
    select count(*)::integer
    from public.club_members
    where club_id = target_club_id
  )
  where id = target_club_id;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists circles_set_updated_at on public.circles;
create trigger circles_set_updated_at
before update on public.circles
for each row execute function public.set_updated_at();

drop trigger if exists clubs_set_updated_at on public.clubs;
create trigger clubs_set_updated_at
before update on public.clubs
for each row execute function public.set_updated_at();

drop trigger if exists clubs_add_owner_member on public.clubs;
create trigger clubs_add_owner_member
after insert on public.clubs
for each row execute function public.add_club_owner_member();

drop trigger if exists club_members_refresh_count_insert on public.club_members;
create trigger club_members_refresh_count_insert
after insert on public.club_members
for each row execute function public.refresh_club_member_count();

drop trigger if exists club_members_refresh_count_delete on public.club_members;
create trigger club_members_refresh_count_delete
after delete on public.club_members
for each row execute function public.refresh_club_member_count();

drop trigger if exists appointments_set_updated_at on public.appointments;
create trigger appointments_set_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

drop trigger if exists calendar_events_set_updated_at on public.calendar_events;
create trigger calendar_events_set_updated_at
before update on public.calendar_events
for each row execute function public.set_updated_at();

drop trigger if exists calendar_sync_accounts_set_updated_at on public.calendar_sync_accounts;
create trigger calendar_sync_accounts_set_updated_at
before update on public.calendar_sync_accounts
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.circles enable row level security;
alter table public.circle_people enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_participants enable row level security;
alter table public.appointment_candidates enable row level security;
alter table public.calendar_events enable row level security;
alter table public.calendar_sync_accounts enable row level security;

drop policy if exists "profiles are visible to authenticated users" on public.profiles;
create policy "profiles are visible to authenticated users"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "users can insert own profile" on public.profiles;
create policy "users can insert own profile"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

drop policy if exists "users can update own profile" on public.profiles;
create policy "users can update own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "circle owners can read circles" on public.circles;
create policy "circle owners can read circles"
on public.circles for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "circle owners can write circles" on public.circles;
create policy "circle owners can write circles"
on public.circles for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "circle owners can read people" on public.circle_people;
create policy "circle owners can read people"
on public.circle_people for select
to authenticated
using (
  exists (
    select 1 from public.circles
    where circles.id = circle_people.circle_id
      and circles.owner_id = auth.uid()
  )
);

drop policy if exists "circle owners can write people" on public.circle_people;
create policy "circle owners can write people"
on public.circle_people for all
to authenticated
using (
  exists (
    select 1 from public.circles
    where circles.id = circle_people.circle_id
      and circles.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.circles
    where circles.id = circle_people.circle_id
      and circles.owner_id = auth.uid()
  )
);

drop policy if exists "public clubs are readable" on public.clubs;
create policy "public clubs are readable"
on public.clubs for select
to authenticated
using (
  visibility = 'public'
  or owner_id = auth.uid()
  or public.is_club_member(clubs.id, auth.uid())
);

drop policy if exists "users can create clubs" on public.clubs;
create policy "users can create clubs"
on public.clubs for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists "club admins can update clubs" on public.clubs;
create policy "club admins can update clubs"
on public.clubs for update
to authenticated
using (
  owner_id = auth.uid()
  or public.is_club_admin(clubs.id, auth.uid())
)
with check (
  owner_id = auth.uid()
  or public.is_club_admin(clubs.id, auth.uid())
);

drop policy if exists "club memberships are visible to club members" on public.club_members;
create policy "club memberships are visible to club members"
on public.club_members for select
to authenticated
using (
  user_id = auth.uid()
  or public.is_club_member(club_members.club_id, auth.uid())
);

drop policy if exists "users can join public clubs" on public.club_members;
create policy "users can join public clubs"
on public.club_members for insert
to authenticated
with check (
  user_id = auth.uid()
  and (
    exists (
      select 1 from public.clubs
      where clubs.id = club_members.club_id
        and clubs.visibility = 'public'
    )
    or public.is_club_admin(club_members.club_id, auth.uid())
  )
);

drop policy if exists "club admins can update members" on public.club_members;
create policy "club admins can update members"
on public.club_members for update
to authenticated
using (
  public.is_club_admin(club_members.club_id, auth.uid())
)
with check (
  public.is_club_admin(club_members.club_id, auth.uid())
);

drop policy if exists "appointment participants can read appointments" on public.appointments;
create policy "appointment participants can read appointments"
on public.appointments for select
to authenticated
using (
  creator_id = auth.uid()
  or public.is_appointment_participant(appointments.id, auth.uid())
);

drop policy if exists "users can create appointments" on public.appointments;
create policy "users can create appointments"
on public.appointments for insert
to authenticated
with check (creator_id = auth.uid());

drop policy if exists "appointment creators can update appointments" on public.appointments;
create policy "appointment creators can update appointments"
on public.appointments for update
to authenticated
using (creator_id = auth.uid())
with check (creator_id = auth.uid());

drop policy if exists "participants can read participant rows" on public.appointment_participants;
create policy "participants can read participant rows"
on public.appointment_participants for select
to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.appointments
    where appointments.id = appointment_participants.appointment_id
      and appointments.creator_id = auth.uid()
  )
  or public.is_appointment_participant(appointment_participants.appointment_id, auth.uid())
);

drop policy if exists "appointment creators can add participants" on public.appointment_participants;
create policy "appointment creators can add participants"
on public.appointment_participants for insert
to authenticated
with check (
  exists (
    select 1 from public.appointments
    where appointments.id = appointment_participants.appointment_id
      and appointments.creator_id = auth.uid()
  )
);

drop policy if exists "participants can update own response" on public.appointment_participants;
create policy "participants can update own response"
on public.appointment_participants for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "appointment candidates visible to participants" on public.appointment_candidates;
create policy "appointment candidates visible to participants"
on public.appointment_candidates for select
to authenticated
using (
  exists (
    select 1 from public.appointments
    where appointments.id = appointment_candidates.appointment_id
      and appointments.creator_id = auth.uid()
  )
  or public.is_appointment_participant(appointment_candidates.appointment_id, auth.uid())
);

drop policy if exists "appointment creators can write candidates" on public.appointment_candidates;
create policy "appointment creators can write candidates"
on public.appointment_candidates for all
to authenticated
using (
  exists (
    select 1 from public.appointments
    where appointments.id = appointment_candidates.appointment_id
      and appointments.creator_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.appointments
    where appointments.id = appointment_candidates.appointment_id
      and appointments.creator_id = auth.uid()
  )
);

drop policy if exists "users can read own calendar events" on public.calendar_events;
create policy "users can read own calendar events"
on public.calendar_events for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "users can write own calendar events" on public.calendar_events;
create policy "users can write own calendar events"
on public.calendar_events for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "users can read own calendar sync accounts" on public.calendar_sync_accounts;
create policy "users can read own calendar sync accounts"
on public.calendar_sync_accounts for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "users can write own calendar sync accounts" on public.calendar_sync_accounts;
create policy "users can write own calendar sync accounts"
on public.calendar_sync_accounts for all
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
