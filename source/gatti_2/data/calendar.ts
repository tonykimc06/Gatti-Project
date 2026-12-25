import { colors } from '@/constants/theme';
import type { CalendarTag, ScheduleItem } from './types';

export const mockHomeSchedules: ScheduleItem[] = [
  { id: 's1', time: '10:00 - 12:00', title: '회로이론 스터디', place: '302동 스터디룸', color: colors.blue },
  { id: 's2', time: '15:00 - 16:30', title: '헬스 운동', place: '교내 헬스장', color: colors.green },
  { id: 's3', time: '19:00 - 21:00', title: '저녁 식사', place: '학생회관 식당', color: colors.purple },
];

export const mockCalendarTags: CalendarTag[] = [
  { day: 1, label: '수업', color: '#7A6400' }, { day: 3, label: '운동', color: '#155E20' }, { day: 5, label: '수업', color: '#7A6400' },
  { day: 9, label: '스터디', color: '#4C2B72' }, { day: 10, label: '운동', color: '#155E20' }, { day: 12, label: '알바', color: '#1F4C7A' },
  { day: 16, label: '수업', color: '#7A6400' }, { day: 17, label: '스터디', color: '#4C2B72' }, { day: 19, label: '운동', color: '#155E20' },
  { day: 21, label: '약속', color: '#4C2B72' }, { day: 23, label: '알바', color: '#1F4C7A' }, { day: 24, label: '운동', color: '#155E20' },
  { day: 26, label: '수업', color: '#7A6400' }, { day: 30, label: '약속', color: '#4C2B72' },
];
