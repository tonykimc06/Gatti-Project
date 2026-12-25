import { mockCircles } from '@/data/circles';
import { mockPeople } from '@/data/users';
import type { CircleItem } from '@/data/types';
import type { CirclePersonRow } from '@/lib/database.types';
import { canUseSupabaseReadsFor, type SupabaseReadScope } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { mapCircleToCircleItem, mapProfileToPerson } from './mappers';
import type { CircleDetail } from './types';

export async function getCircles(scope?: SupabaseReadScope): Promise<CircleItem[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockCircles;

  try {
    // Supabase query skeleton: circles owned by / visible to the current authenticated user.
    const { data, error } = await supabase.from('circles').select('*').order('updated_at', { ascending: false });
    if (error || !data) return mockCircles;

    return data.map((circle) => mapCircleToCircleItem(circle));
  } catch {
    return mockCircles;
  }
}

export async function getCircleDetail(circleId: string, scope?: SupabaseReadScope): Promise<CircleDetail> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) {
    const circle = mockCircles.find((item) => item.id === circleId) ?? mockCircles.find((item) => item.id === 'study') ?? mockCircles[0];
    const members = mockPeople.filter((person) => circle.memberIds.includes(person.id));
    return { circle, members };
  }

  try {
    // Supabase query skeleton: circle detail plus circle_people membership and profile rows.
    const { data: circleRow, error: circleError } = await supabase.from('circles').select('*').eq('id', circleId).single();
    if (circleError || !circleRow) throw circleError;

    const { data: memberRows, error: memberError } = await supabase
      .from('circle_people')
      .select('person_id')
      .eq('circle_id', circleId);

    if (memberError) throw memberError;

    const typedMemberRows = (memberRows ?? []) as Pick<CirclePersonRow, 'person_id'>[];
    const memberIds = typedMemberRows.map((row) => row.person_id);
    const { data: profileRows, error: profileError } = memberIds.length
      ? await supabase.from('profiles').select('*').in('id', memberIds)
      : { data: [], error: null };

    if (profileError) throw profileError;

    return {
      circle: mapCircleToCircleItem(circleRow, memberIds),
      members: (profileRows ?? []).map(mapProfileToPerson),
    };
  } catch {
    const circle = mockCircles.find((item) => item.id === circleId) ?? mockCircles.find((item) => item.id === 'study') ?? mockCircles[0];
    const members = mockPeople.filter((person) => circle.memberIds.includes(person.id));
    return { circle, members };
  }
}
