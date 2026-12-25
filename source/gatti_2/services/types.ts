import type {
  AppointmentThread,
  CalendarTag,
  CircleItem,
  ClubRecommendation,
  FriendSelectionPerson,
  Person,
  RecentAppointment,
  ScheduleItem,
} from '@/data/types';

export type CurrentUser = Person;

export type CircleDetail = {
  circle: CircleItem;
  members: Person[];
};

export type HomeData = {
  schedules: ScheduleItem[];
  circles: CircleItem[];
  people: Person[];
};

export type SearchData = {
  people: Person[];
  recommendedClubs: ClubRecommendation[];
};

export type AppointmentsData = {
  threads: AppointmentThread[];
  people: Person[];
};

export type ProfileData = {
  user: CurrentUser;
  calendarTags: CalendarTag[];
};

export type CreateFlowData = {
  friendSelection: FriendSelectionPerson[];
  people: Person[];
};

export type HistoryData = {
  people: Person[];
};

export type CircleDetailData = CircleDetail & {
  people: Person[];
  recentAppointments: RecentAppointment[];
};
