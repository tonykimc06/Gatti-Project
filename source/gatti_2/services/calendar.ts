import { mockCalendarTags, mockHomeSchedules } from '@/data/calendar';
import type { CalendarTag, ScheduleItem } from '@/data/types';
import { canUseSupabaseReadsFor, type SupabaseReadScope } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { mapCalendarEventToSchedule, mapCalendarEventToTag } from './mappers';

export async function getHomeSchedules(scope?: SupabaseReadScope): Promise<ScheduleItem[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockHomeSchedules;

  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();

    // Supabase query skeleton: today's calendar_events visible to the current owner through RLS.
    const { data, error } = await supabase
      .from('calendar_events')
      .select('*')
      .gte('starts_at', start)
      .lt('starts_at', end)
      .order('starts_at', { ascending: true });

    if (error || !data) return mockHomeSchedules;

    return data.map(mapCalendarEventToSchedule);
  } catch {
    return mockHomeSchedules;
  }
}

export async function getCalendarTags(scope?: SupabaseReadScope): Promise<CalendarTag[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockCalendarTags;

  try {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();

    // Supabase query skeleton: visible month calendar_events grouped visually by day.
    const { data, error } = await supabase
      .from('calendar_events')
      .select('*')
      .gte('starts_at', start)
      .lt('starts_at', end)
      .order('starts_at', { ascending: true });

    if (error || !data) return mockCalendarTags;

    return data.map(mapCalendarEventToTag);
  } catch {
    return mockCalendarTags;
  }
}
