create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_club_owner_name unique (owner_id, name)
);

create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  constraint unique_club_member unique (club_id, user_id)
);

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text not null default '',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_circle_owner_name unique (owner_id, name)
);

create table if not exists public.circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint unique_circle_member unique (circle_id, user_id)
);

create index if not exists clubs_owner_idx on public.clubs(owner_id);
create index if not exists club_members_user_idx on public.club_members(user_id);
create index if not exists circles_owner_idx on public.circles(owner_id);
create index if not exists circle_members_user_idx on public.circle_members(user_id);

drop trigger if exists clubs_touch_updated_at on public.clubs;
create trigger clubs_touch_updated_at
before update on public.clubs
for each row execute function public.touch_updated_at();

drop trigger if exists circles_touch_updated_at on public.circles;
create trigger circles_touch_updated_at
before update on public.circles
for each row execute function public.touch_updated_at();

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;

drop policy if exists "authenticated users see clubs" on public.clubs;
create policy "authenticated users see clubs"
on public.clubs for select
to authenticated
using (true);

drop policy if exists "users create own clubs" on public.clubs;
create policy "users create own clubs"
on public.clubs for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists "owners update clubs" on public.clubs;
create policy "owners update clubs"
on public.clubs for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "authenticated users see club members" on public.club_members;
create policy "authenticated users see club members"
on public.club_members for select
to authenticated
using (true);

drop policy if exists "club owners manage members" on public.club_members;
create policy "club owners manage members"
on public.club_members for all
to authenticated
using (
  exists (
    select 1
    from public.clubs c
    where c.id = club_id
      and c.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.clubs c
    where c.id = club_id
      and c.owner_id = auth.uid()
  )
);

drop policy if exists "circle owners see circles" on public.circles;
create policy "circle owners see circles"
on public.circles for select
to authenticated
using (owner_id = auth.uid());

drop policy if exists "users create own circles" on public.circles;
create policy "users create own circles"
on public.circles for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists "owners update circles" on public.circles;
create policy "owners update circles"
on public.circles for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

drop policy if exists "circle owners see members" on public.circle_members;
create policy "circle owners see members"
on public.circle_members for select
to authenticated
using (
  exists (
    select 1
    from public.circles c
    where c.id = circle_id
      and c.owner_id = auth.uid()
  )
);

drop policy if exists "circle owners manage members" on public.circle_members;
create policy "circle owners manage members"
on public.circle_members for all
to authenticated
using (
  exists (
    select 1
    from public.circles c
    where c.id = circle_id
      and c.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.circles c
    where c.id = circle_id
      and c.owner_id = auth.uid()
  )
);

insert into public.clubs (owner_id, name, description, tags, created_at, updated_at)
select
  owner_id,
  regexp_replace(name, '^클럽 ·\s*', ''),
  '기존 만들기 화면에서 생성된 클럽',
  array['클럽'],
  created_at,
  updated_at
from public.lightning_groups
where name like '클럽 · %'
on conflict (owner_id, name) do nothing;

insert into public.circles (owner_id, name, description, tags, created_at, updated_at)
select
  owner_id,
  regexp_replace(name, '^서클 ·\s*', ''),
  '기존 만들기 화면에서 생성된 서클',
  array['서클'],
  created_at,
  updated_at
from public.lightning_groups
where name like '서클 · %'
on conflict (owner_id, name) do nothing;

insert into public.circle_members (circle_id, user_id, created_at)
select
  c.id,
  gm.user_id,
  gm.created_at
from public.lightning_groups lg
join public.circles c
  on c.owner_id = lg.owner_id
 and c.name = regexp_replace(lg.name, '^서클 ·\s*', '')
join public.lightning_group_members gm
  on gm.group_id = lg.id
where lg.name like '서클 · %'
on conflict (circle_id, user_id) do nothing;
