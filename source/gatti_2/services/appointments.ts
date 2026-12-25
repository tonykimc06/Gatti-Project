import { mockAppointmentThreads, mockRecentAppointments } from '@/data/appointments';
import type { AppointmentThread, RecentAppointment } from '@/data/types';
import { canUseSupabaseReadsFor, type SupabaseReadScope } from '@/lib/featureFlags';
import { supabase } from '@/lib/supabase';
import { mapAppointmentToRecent, mapAppointmentToThread } from './mappers';

export async function getAppointmentThreads(scope?: SupabaseReadScope): Promise<AppointmentThread[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockAppointmentThreads;

  try {
    // Supabase query skeleton: appointments visible through RLS for the current participant.
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(30);

    if (error || !data) return mockAppointmentThreads;

    return data.map(mapAppointmentToThread);
  } catch {
    return mockAppointmentThreads;
  }
}

export async function getRecentAppointments(scope?: SupabaseReadScope): Promise<RecentAppointment[]> {
  if (!canUseSupabaseReadsFor(scope) || !supabase) return mockRecentAppointments;

  try {
    // Supabase query skeleton: completed appointments for the current user/circle.
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('status', 'completed')
      .order('starts_at', { ascending: false })
      .limit(10);

    if (error || !data) return mockRecentAppointments;

    return data.map(mapAppointmentToRecent);
  } catch {
    return mockRecentAppointments;
  }
}
