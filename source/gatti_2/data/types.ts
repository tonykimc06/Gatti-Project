import { Ionicons } from '@expo/vector-icons';

export type IconName = keyof typeof Ionicons.glyphMap;

export type Person = {
  id: string;
  name: string;
  subtitle: string;
  avatar: string;
  recentCount?: number;
};

export type FriendSelectionPerson = Pick<Person, 'id' | 'name' | 'avatar'>;

export type CircleItem = {
  id: string;
  title: string;
  count: number;
  icon: IconName;
  highlighted?: boolean;
  memberIds: string[];
};

export type ScheduleItem = {
  id: string;
  time: string;
  title: string;
  place: string;
  color: string;
};

export type RecentAppointment = {
  id: string;
  title: string;
  meta: string;
  subtitle: string;
  icon: IconName;
};

export type ClubRecommendation = {
  id: string;
  title: string;
  meta: string;
  sub: string;
  image: string;
};

export type AppointmentThread = {
  id: string;
  sender: string;
  title: string;
  status: string;
  time: string;
  place: string;
  message: string;
  unread: number;
  expanded: boolean;
  avatar: string;
  icon: IconName;
  waiting?: boolean;
  responseState?: 'pending' | 'accepted' | 'declined' | 'resuggested';
  alternateTime?: string;
  alternateMessage?: string;
  proposalCycle?: number;
  lastAction?: 'initial_sent' | 'resuggest_sent' | 'accepted' | 'declined' | 'resuggested';
};

export type CalendarTag = {
  day: number;
  label: string;
  color: string;
};

export type SelectedInvitee = {
  id: string;
  name: string;
  avatar: string;
  relation: string;
};

export type SelectedAppointmentDraft = {
  title: string;
  duration: string;
  range: string;
  message: string;
};

export type TimeCandidate = {
  id: string;
  day: string;
  time: string;
  title: string;
  description: string;
  tags: string[];
};

export type PendingAppointment = {
  id: string;
  status: string;
  person: string;
  title: string;
  time: string;
  place: string;
  message: string;
};
