alter table public.profiles
  add column if not exists auth_identifier text;

create index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

create or replace function public.get_profile_auth_identifier(lookup_username text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select auth_identifier
  from public.profiles
  where lower(username) = lower(
    case
      when left(trim(lookup_username), 1) = '@' then trim(lookup_username)
      else '@' || trim(lookup_username)
    end
  )
  limit 1;
$$;

revoke all on function public.get_profile_auth_identifier(text) from public;
grant execute on function public.get_profile_auth_identifier(text) to anon;
grant execute on function public.get_profile_auth_identifier(text) to authenticated;
