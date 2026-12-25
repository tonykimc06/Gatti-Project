import { useCallback } from 'react';
import { mockFriendSelection, mockPeople } from '@/data/users';
import type { CreateFlowData } from '@/services/types';
import { getFriendSelectionPeople, getPeople } from '@/services/users';
import { useAsyncResource } from './useAsyncResource';

const fallback: CreateFlowData = { friendSelection: mockFriendSelection, people: mockPeople };

export function useCreateFlowData() {
  return useAsyncResource(
    useCallback(async () => {
      const [friendSelection, people] = await Promise.all([getFriendSelectionPeople(), getPeople()]);
      return { friendSelection, people };
    }, []),
    fallback,
  );
}
