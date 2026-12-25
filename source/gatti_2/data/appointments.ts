import type {
  AppointmentThread,
  PendingAppointment,
  RecentAppointment,
  SelectedAppointmentDraft,
  SelectedInvitee,
  TimeCandidate,
} from './types';
import { mockPeople } from './users';

export const mockRecentAppointments: RecentAppointment[] = [
  { id: 'cafe', title: '카페', meta: '어제', subtitle: '6명이 참여했어요', icon: 'cafe-outline' },
  { id: 'dinner', title: '저녁', meta: '3일 전', subtitle: '8명이 참여했어요', icon: 'restaurant-outline' },
];

export const mockAppointmentThreads: AppointmentThread[] = [
  { id: 'cafe', sender: '김민준', title: '카페', status: '응답 필요', time: '내일 19:00', place: '서울대입구역 카페', message: '시험 끝나고 같이 커피 어때요? ☕', unread: 1, expanded: true, avatar: mockPeople[0].avatar, icon: 'cafe-outline' },
  { id: 'study', sender: '스터디', title: '스터디', status: '응답 필요', time: '금요일 14:00', place: '302동 스터디룸', message: '시험 전 같이 공부', unread: 2, expanded: true, avatar: 'group', icon: 'book-outline' },
  { id: 'health', sender: '헬스팟', title: '헬스팟', status: '읽지 않음', time: '오후 12:48', place: '오늘 운동 갈까요?', message: '오늘 운동 갈까요? 💪', unread: 1, expanded: false, avatar: 'icon', icon: 'barbell-outline' },
  { id: 'yerin', sender: '예린', title: '예린', status: '읽음', time: '오전 11:32', place: '자료는 제가 가져갈게요!', message: '자료는 제가 가져갈게요!', unread: 0, expanded: false, avatar: mockPeople[1].avatar, icon: 'person-outline' },
  { id: 'trip', sender: '여행 같이가요', title: '여행 같이가요', status: '읽지 않음', time: '어제', place: '지민: 숙소는 여기 어때요?', message: '지민: 숙소는 여기 어때요?', unread: 3, expanded: false, avatar: 'group', icon: 'airplane-outline' },
];

export const selectedInvitee: SelectedInvitee = {
  id: 'minjun',
  name: '김민준',
  avatar: 'https://i.pravatar.cc/200?img=12',
  relation: '스터디 · 대학 친구',
};

export const selectedAppointmentDraft: SelectedAppointmentDraft = {
  title: '카페',
  duration: '2시간',
  range: '최대한 빨리',
  message: '시간 괜찮으시면 같이 카페 가요',
};

export const timeCandidates: TimeCandidate[] = [
  {
    id: 'today-evening',
    day: '오늘',
    time: '19:30 - 21:30',
    title: '가장 빠른 시간',
    description: '서로 일정 충돌 없음',
    tags: ['추천', '빠름'],
  },
  {
    id: 'tomorrow-afternoon',
    day: '내일',
    time: '14:00 - 16:00',
    title: '오후 여유 시간',
    description: '김민준 가능',
    tags: ['여유'],
  },
  {
    id: 'friday-evening',
    day: '금요일',
    time: '18:00 - 20:00',
    title: '저녁 시간',
    description: '약속 전후 여유 30분',
    tags: ['여유'],
  },
  {
    id: 'next-monday',
    day: '다음주 월요일',
    time: '15:00 - 17:00',
    title: '넉넉한 후보',
    description: '일정 충돌 가능성이 가장 낮아요',
    tags: ['여유'],
  },
];

export const pendingAppointment: PendingAppointment = {
  id: 'pending-cafe-minjun',
  status: '응답 대기',
  person: '김민준',
  title: '카페',
  time: '오늘 19:30',
  place: '서울대입구역 근처',
  message: '김민준님의 응답을 기다리고 있어요',
};
