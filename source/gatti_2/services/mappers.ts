import type {
  AppointmentRow,
  CalendarEventRow,
  CircleRow,
  ClubRow,
  ProfileRow,
} from '@/lib/database.types';
import type {
  AppointmentThread,
  CalendarTag,
  CircleItem,
  ClubRecommendation,
  IconName,
  Person,
  RecentAppointment,
  ScheduleItem,
} from '@/data/types';

const fallbackAvatar = (id: string) => `https://i.pravatar.cc/240?u=${encodeURIComponent(id)}`;

const formatDateTime = (value: string | null) => {
  if (!value) return '시간 미정';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '시간 미정';

  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

const formatTimeRange = (start: string, end: string) => `${formatDateTime(start)} - ${formatDateTime(end)}`;

const statusLabelMap: Record<AppointmentRow['status'], string> = {
  needs_response: '응답 필요',
  coordinating: '조율 중',
  confirmed: '확정됨',
  cancelled: '취소됨',
  completed: '지난 약속',
};

export function mapProfileToPerson(row: ProfileRow): Person {
  const subtitle = row.subtitle ?? ([row.university, row.department].filter(Boolean).join(' · ') || 'Gatti');

  return {
    id: row.id,
    name: row.display_name,
    subtitle,
    avatar: row.avatar_url ?? fallbackAvatar(row.id),
  };
}

export function mapCircleToCircleItem(row: CircleRow, memberIds: string[] = []): CircleItem {
  return {
    id: row.id,
    title: row.title,
    count: memberIds.length,
    icon: (row.icon_name ?? 'book-outline') as IconName,
    memberIds,
  };
}

export function mapClubToRecommendation(row: ClubRow): ClubRecommendation {
  const visibilityLabel = row.visibility === 'public' ? '공개 클럽' : '클럽';

  return {
    id: row.id,
    title: row.title,
    meta: `${visibilityLabel} · ${row.member_count}명`,
    sub: row.description ?? '함께 활동할 사람들을 찾아보세요',
    image: row.image_url ?? `https://picsum.photos/seed/${row.id}/160/160`,
  };
}

export function mapAppointmentToThread(row: AppointmentRow): AppointmentThread {
  return {
    id: row.id,
    sender: 'Gatti',
    title: row.title,
    status: statusLabelMap[row.status],
    time: formatDateTime(row.starts_at),
    place: row.place ?? '장소 미정',
    message: row.message ?? row.topic ?? '약속을 확인해주세요.',
    unread: row.status === 'needs_response' ? 1 : 0,
    expanded: row.status === 'needs_response',
    avatar: fallbackAvatar(row.creator_id),
    icon: 'calendar-outline',
  };
}

export function mapAppointmentToRecent(row: AppointmentRow): RecentAppointment {
  return {
    id: row.id,
    title: row.title,
    meta: row.status === 'completed' ? '지난 약속' : statusLabelMap[row.status],
    subtitle: row.place ?? '장소 미정',
    icon: 'calendar-outline',
  };
}

export function mapCalendarEventToSchedule(row: CalendarEventRow): ScheduleItem {
  return {
    id: row.id,
    time: formatTimeRange(row.starts_at, row.ends_at),
    title: row.title,
    place: row.place ?? '장소 미정',
    color: row.source === 'gatti' ? '#FFD400' : '#3D8BFF',
  };
}

export function mapCalendarEventToTag(row: CalendarEventRow): CalendarTag {
  const date = new Date(row.starts_at);

  return {
    day: Number.isNaN(date.getTime()) ? 1 : date.getDate(),
    label: row.title,
    color: row.source === 'gatti' ? '#FFD400' : '#6A4CFF',
  };
}
