import { useCallback, useMemo } from 'react';
import { mockAppointmentThreads } from '@/data/appointments';
import { mockPeople } from '@/data/users';
import { getAppointmentThreads } from '@/services/appointments';
import type { AppointmentsData } from '@/services/types';
import { getPeople } from '@/services/users';
import { useAppointmentDraftStore } from '@/stores/appointmentDraftStore';
import { useAsyncResource } from './useAsyncResource';

const fallback: AppointmentsData = { threads: mockAppointmentThreads, people: mockPeople };

function getThreadPriority(status: string) {
  if (status === '재제안 받음') return 0;
  if (status === '응답 필요') return 1;
  if (status === '응답 대기') return 2;
  if (status === '확정됨') return 3;
  if (status === '거절됨') return 4;
  if (status === '읽지 않음') return 5;
  return 6;
}

export function useAppointments() {
  const { pendingThreads } = useAppointmentDraftStore();
  const resource = useAsyncResource(
    useCallback(async () => {
      const [threads, people] = await Promise.all([getAppointmentThreads('appointment'), getPeople('appointment')]);
      return { threads, people };
    }, []),
    fallback,
  );

  const data = useMemo<AppointmentsData>(() => {
    const pendingIds = new Set(pendingThreads.map((thread) => thread.id));
    const mergedThreads = [
      ...pendingThreads,
      ...resource.data.threads.filter((thread) => !pendingIds.has(thread.id)),
    ];

    return {
      ...resource.data,
      threads: mergedThreads
        .map((thread, index) => ({ thread, index }))
        .sort((a, b) => {
          const priorityDiff = getThreadPriority(a.thread.status) - getThreadPriority(b.thread.status);
          if (priorityDiff !== 0) return priorityDiff;

          if (a.thread.unread !== b.thread.unread) return b.thread.unread - a.thread.unread;

          return a.index - b.index;
        })
        .map(({ thread }) => thread),
    };
  }, [pendingThreads, resource.data]);

  return { ...resource, data };
}
