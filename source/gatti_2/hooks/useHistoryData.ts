import { useCallback } from 'react';
import { mockPeople } from '@/data/users';
import type { HistoryData } from '@/services/types';
import { getPeople } from '@/services/users';
import { useAsyncResource } from './useAsyncResource';

const fallback: HistoryData = { people: mockPeople };

export function useHistoryData() {
  return useAsyncResource(
    useCallback(async () => ({ people: await getPeople() }), []),
    fallback,
  );
}
