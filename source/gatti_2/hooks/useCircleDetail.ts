import { useCallback } from 'react';
import { mockRecentAppointments } from '@/data/appointments';
import { mockCircles } from '@/data/circles';
import { mockPeople } from '@/data/users';
import { getRecentAppointments } from '@/services/appointments';
import { getCircleDetail } from '@/services/circles';
import type { CircleDetailData } from '@/services/types';
import { useAsyncResource } from './useAsyncResource';

const fallbackCircle = mockCircles.find((item) => item.id === 'study') ?? mockCircles[0];
const fallback: CircleDetailData = {
  circle: fallbackCircle,
  members: mockPeople.filter((person) => fallbackCircle.memberIds.includes(person.id)),
  people: mockPeople,
  recentAppointments: mockRecentAppointments,
};

export function useCircleDetail(circleId: string) {
  return useAsyncResource(
    useCallback(async () => {
      const [circleDetail, recentAppointments] = await Promise.all([
        getCircleDetail(circleId, 'circle'),
        getRecentAppointments('circle'),
      ]);
      return { ...circleDetail, people: mockPeople, recentAppointments };
    }, [circleId]),
    fallback,
  );
}
