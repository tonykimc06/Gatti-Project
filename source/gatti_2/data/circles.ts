import type { CircleItem } from './types';

export const mockCircles: CircleItem[] = [
  { id: 'university', title: '대학교 친구', count: 8, icon: 'people-outline', memberIds: ['minjun', 'seoyeon', 'hyunwoo', 'yerin'] },
  { id: 'study', title: '스터디', count: 12, icon: 'book-outline', memberIds: ['minjun', 'seoyeon', 'hyunwoo', 'jihyun'] },
  { id: 'health', title: '헬스팟', count: 5, icon: 'barbell-outline', highlighted: true, memberIds: ['minjun', 'yerin', 'hyunwoo'] },
  { id: 'snu', title: '서울대', count: 15, icon: 'school-outline', memberIds: ['hyunwoo', 'yerin', 'minjun'] },
  { id: 'bowling', title: '볼링팸', count: 6, icon: 'bowling-ball-outline', highlighted: true, memberIds: ['hyunwoo', 'haneun', 'yerin'] },
  { id: 'club', title: '동아리', count: 7, icon: 'flag-outline', highlighted: true, memberIds: ['hyunwoo', 'seoyeon', 'minjun'] },
  { id: 'trip', title: '여행 같이가요', count: 4, icon: 'airplane-outline', highlighted: true, memberIds: ['jihyun', 'hyunwoo', 'haneun'] },
];
