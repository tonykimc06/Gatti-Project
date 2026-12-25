import type { FriendSelectionPerson, Person } from './types';

export const mockPeople: Person[] = [
  { id: 'minjun', name: '김민준', subtitle: '스터디 · 대학 친구', avatar: 'https://i.pravatar.cc/240?img=11', recentCount: 2 },
  { id: 'yerin', name: '예린', subtitle: '헬스팟 · 서울대', avatar: 'https://i.pravatar.cc/240?img=47', recentCount: 1 },
  { id: 'hyunwoo', name: '현우', subtitle: '스터디 · 대학 친구', avatar: 'https://i.pravatar.cc/240?img=12', recentCount: 1 },
  { id: 'seoyeon', name: '서연', subtitle: '스터디 · 대학 친구', avatar: 'https://i.pravatar.cc/240?img=32' },
  { id: 'jihyun', name: '지현', subtitle: '스터디 · 대학 친구', avatar: 'https://i.pravatar.cc/240?img=49' },
  { id: 'minsu', name: '민수', subtitle: '대학교 친구', avatar: 'https://i.pravatar.cc/240?img=7' },
  { id: 'haneun', name: '하은', subtitle: '대학 친구', avatar: 'https://i.pravatar.cc/240?img=45' },
  { id: 'junho', name: '준호', subtitle: '스터디', avatar: 'https://i.pravatar.cc/240?img=14' },
  { id: 'doyun', name: '도윤', subtitle: '동아리', avatar: 'https://i.pravatar.cc/240?img=16' },
];

export const mockFriendSelection: FriendSelectionPerson[] = [
  { id: 'minsu', name: '민수', avatar: 'https://i.pravatar.cc/240?img=7' },
  { id: 'jihyun', name: '지현', avatar: 'https://i.pravatar.cc/240?img=49' },
  { id: 'seoyeon', name: '서연', avatar: 'https://i.pravatar.cc/240?img=32' },
  { id: 'yerin', name: '예린', avatar: 'https://i.pravatar.cc/240?img=47' },
  { id: 'hyunwoo', name: '현우', avatar: 'https://i.pravatar.cc/240?img=12' },
];

export const mockCurrentUser = {
  id: 'jihu',
  name: '김지후',
  subtitle: '서울대 · 전기정보',
  avatar: 'https://i.pravatar.cc/240?img=5',
};
