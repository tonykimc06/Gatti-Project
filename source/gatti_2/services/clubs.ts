import { mockRecommendedClubs } from '@/data/clubs';
import type { ClubRecommendation } from '@/data/types';
import { canUseSupabaseReadsFor, type SupabaseReadScope } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { mapClubToRecommendation } from './mappers';

export async function getRecommendedClubs(scope?: SupabaseReadScope): Promise<ClubRecommendation[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockRecommendedClubs;

  try {
    // Supabase query skeleton: recommended/public clubs ordered by member_count and updated_at.
    const { data, error } = await supabase
      .from('clubs')
      .select('*')
      .order('member_count', { ascending: false })
      .limit(20);

    if (error || !data) return mockRecommendedClubs;

    return data.map(mapClubToRecommendation);
  } catch {
    return mockRecommendedClubs;
  }
}
