import { useCallback } from 'react';
import { mockHomeSchedules } from '@/data/calendar';
import { mockCircles } from '@/data/circles';
import { mockPeople } from '@/data/users';
import { getHomeSchedules } from '@/services/calendar';
import { getCircles } from '@/services/circles';
import type { HomeData } from '@/services/types';
import { getPeople } from '@/services/users';
import { useAsyncResource } from './useAsyncResource';

const fallback: HomeData = { schedules: mockHomeSchedules, circles: mockCircles, people: mockPeople };

export function useHomeData() {
  return useAsyncResource(
    useCallback(async () => {
      const [schedules, circles, people] = await Promise.all([getHomeSchedules('home'), getCircles('home'), getPeople('home')]);
      return { schedules, circles, people };
    }, []),
    fallback,
  );
}
