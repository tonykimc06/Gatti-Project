import { useCallback } from 'react';
import { mockRecommendedClubs } from '@/data/clubs';
import { mockPeople } from '@/data/users';
import { getRecommendedClubs } from '@/services/clubs';
import type { SearchData } from '@/services/types';
import { getPeople } from '@/services/users';
import { useAsyncResource } from './useAsyncResource';

const fallback: SearchData = { people: mockPeople, recommendedClubs: mockRecommendedClubs };

export function useSearchData() {
  return useAsyncResource(
    useCallback(async () => {
      const [people, recommendedClubs] = await Promise.all([getPeople('search'), getRecommendedClubs('search')]);
      return { people, recommendedClubs };
    }, []),
    fallback,
  );
}
