import { mockCurrentUser, mockFriendSelection, mockPeople } from '@/data/users';
import type { FriendSelectionPerson } from '@/data/types';
import { canUseSupabaseReadsFor, type SupabaseReadScope } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { mapProfileToPerson } from './mappers';
import type { CurrentUser } from './types';

export async function getCurrentUser(scope?: SupabaseReadScope): Promise<CurrentUser> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockCurrentUser;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return mockCurrentUser;

    // Supabase query skeleton: current auth user's profile row.
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    if (error || !data) return mockCurrentUser;

    return mapProfileToPerson(data);
  } catch {
    return mockCurrentUser;
  }
}

export async function getPeople(scope?: SupabaseReadScope): Promise<CurrentUser[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockPeople;

  try {
    // Supabase query skeleton: people visible to the user through future friendships/shared clubs.
    const { data, error } = await supabase.from('profiles').select('*').limit(24);
    if (error || !data) return mockPeople;

    return data.map(mapProfileToPerson);
  } catch {
    return mockPeople;
  }
}

export async function getFriendSelectionPeople(scope?: SupabaseReadScope): Promise<FriendSelectionPerson[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockFriendSelection;

  try {
    const people = await getPeople(scope);
    return people.slice(0, 5).map(({ id, name, avatar }) => ({ id, name, avatar }));
  } catch {
    return mockFriendSelection;
  }
}
