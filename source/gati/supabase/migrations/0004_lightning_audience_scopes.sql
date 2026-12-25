create table public.lightning_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint unique_lightning_group_name unique (owner_id, name)
);

create table public.lightning_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.lightning_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint unique_lightning_group_member unique (group_id, user_id)
);

create table public.lightning_interest_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.profile_interest_tags (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  tag_id uuid not null references public.lightning_interest_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint unique_profile_interest_tag unique (profile_id, tag_id)
);

create table public.lightning_promise_groups (
  id uuid primary key default gen_random_uuid(),
  lightning_id uuid not null references public.lightning_promises(id) on delete cascade,
  group_id uuid not null references public.lightning_groups(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint unique_lightning_promise_group unique (lightning_id, group_id)
);

create table public.lightning_promise_tags (
  id uuid primary key default gen_random_uuid(),
  lightning_id uuid not null references public.lightning_promises(id) on delete cascade,
  tag_id uuid not null references public.lightning_interest_tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint unique_lightning_promise_tag unique (lightning_id, tag_id)
);

create index lightning_groups_owner_idx on public.lightning_groups(owner_id);
create index lightning_group_members_user_idx on public.lightning_group_members(user_id);
create index profile_interest_tags_profile_idx on public.profile_interest_tags(profile_id);
create index lightning_promise_groups_lightning_idx on public.lightning_promise_groups(lightning_id);
create index lightning_promise_tags_lightning_idx on public.lightning_promise_tags(lightning_id);

create trigger lightning_groups_touch_updated_at
before update on public.lightning_groups
for each row execute function public.touch_updated_at();

create or replace function public.is_lightning_group_visible(target_group_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lightning_groups g
    where g.id = target_group_id
      and (
        g.owner_id = auth.uid()
        or exists (
          select 1
          from public.lightning_group_members gm
          where gm.group_id = g.id
            and gm.user_id = auth.uid()
        )
      )
  );
$$;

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
          l.visibility = 'friends'
          and public.are_friends(l.creator_id)
        )
        or (
          l.visibility = 'selected_group'
          and exists (
            select 1
            from public.lightning_promise_groups lpg
            join public.lightning_group_members gm
              on gm.group_id = lpg.group_id
            where lpg.lightning_id = l.id
              and gm.user_id = auth.uid()
          )
        )
        or (
          l.visibility = 'interest_tag'
          and exists (
            select 1
            from public.lightning_promise_tags lpt
            join public.profile_interest_tags pit
              on pit.tag_id = lpt.tag_id
            where lpt.lightning_id = l.id
              and pit.profile_id = auth.uid()
          )
        )
      )
  );
$$;

alter table public.lightning_groups enable row level security;
alter table public.lightning_group_members enable row level security;
alter table public.lightning_interest_tags enable row level security;
alter table public.profile_interest_tags enable row level security;
alter table public.lightning_promise_groups enable row level security;
alter table public.lightning_promise_tags enable row level security;

create policy "visible lightning groups"
on public.lightning_groups for select
to authenticated
using (public.is_lightning_group_visible(id));

create policy "users create own lightning groups"
on public.lightning_groups for insert
to authenticated
with check (owner_id = auth.uid());

create policy "users update own lightning groups"
on public.lightning_groups for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy "visible lightning group members"
on public.lightning_group_members for select
to authenticated
using (public.is_lightning_group_visible(group_id));

create policy "group owners manage members"
on public.lightning_group_members for all
to authenticated
using (
  exists (
    select 1
    from public.lightning_groups g
    where g.id = group_id
      and g.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.lightning_groups g
    where g.id = group_id
      and g.owner_id = auth.uid()
  )
);

create policy "signed in users see interest tags"
on public.lightning_interest_tags for select
to authenticated
using (true);

create policy "signed in users create interest tags"
on public.lightning_interest_tags for insert
to authenticated
with check (true);

create policy "users see own profile interest tags"
on public.profile_interest_tags for select
to authenticated
using (profile_id = auth.uid());

create policy "users manage own profile interest tags"
on public.profile_interest_tags for all
to authenticated
using (profile_id = auth.uid())
with check (profile_id = auth.uid());

create policy "visible lightning promise groups"
on public.lightning_promise_groups for select
to authenticated
using (public.is_lightning_visible(lightning_id));

create policy "creator attaches lightning groups"
on public.lightning_promise_groups for insert
to authenticated
with check (
  exists (
    select 1
    from public.lightning_promises l
    where l.id = lightning_id
      and l.creator_id = auth.uid()
  )
);

create policy "visible lightning promise tags"
on public.lightning_promise_tags for select
to authenticated
using (public.is_lightning_visible(lightning_id));

create policy "creator attaches lightning tags"
on public.lightning_promise_tags for insert
to authenticated
with check (
  exists (
    select 1
    from public.lightning_promises l
    where l.id = lightning_id
      and l.creator_id = auth.uid()
  )
);
