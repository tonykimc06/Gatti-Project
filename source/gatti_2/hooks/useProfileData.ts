import { useCallback } from 'react';
import { mockCalendarTags } from '@/data/calendar';
import { mockCurrentUser } from '@/data/users';
import { getCalendarTags } from '@/services/calendar';
import type { ProfileData } from '@/services/types';
import { getCurrentUser } from '@/services/users';
import { useAsyncResource } from './useAsyncResource';

const fallback: ProfileData = { user: mockCurrentUser, calendarTags: mockCalendarTags };

export function useProfileData() {
  return useAsyncResource(
    useCallback(async () => {
      const [user, calendarTags] = await Promise.all([getCurrentUser('profile'), getCalendarTags('profile')]);
      return { user, calendarTags };
    }, []),
    fallback,
  );
}
