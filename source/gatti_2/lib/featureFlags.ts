import { supabase } from './supabase';

export type SupabaseReadScope = 'home' | 'search' | 'appointment' | 'profile' | 'circle';

export const featureFlags = {
  useSupabaseReads: process.env.EXPO_PUBLIC_USE_SUPABASE_READS === 'true',
  useSupabaseHomeReads: process.env.EXPO_PUBLIC_USE_SUPABASE_HOME_READS === 'true',
  useSupabaseSearchReads: process.env.EXPO_PUBLIC_USE_SUPABASE_SEARCH_READS === 'true',
  useSupabaseAppointmentReads: process.env.EXPO_PUBLIC_USE_SUPABASE_APPOINTMENT_READS === 'true',
  useSupabaseProfileReads: process.env.EXPO_PUBLIC_USE_SUPABASE_PROFILE_READS === 'true',
  useSupabaseCircleReads: process.env.EXPO_PUBLIC_USE_SUPABASE_CIRCLE_READS === 'true',
};

const scopedReadFlags: Record<SupabaseReadScope, boolean> = {
  home: featureFlags.useSupabaseHomeReads,
  search: featureFlags.useSupabaseSearchReads,
  appointment: featureFlags.useSupabaseAppointmentReads,
  profile: featureFlags.useSupabaseProfileReads,
  circle: featureFlags.useSupabaseCircleReads,
};

export function canUseSupabaseReadsFor(scope?: SupabaseReadScope) {
  if (!scope) return false;

  return Boolean(supabase && featureFlags.useSupabaseReads && scopedReadFlags[scope]);
}
