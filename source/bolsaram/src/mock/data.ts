import type { Circle, Club, ClubPost, Person, User } from "@/types";

export const mockUser: User = { id: "user-jihoo", name: "지후", provider: "kakao" };

export const mockPeople: Person[] = [
  { id: "person-minsu", name: "민수" },
  { id: "person-seoyeon", name: "서연" },
  { id: "person-doyoon", name: "도윤" },
  { id: "person-hajun", name: "하준" },
];

export const mockCircles: Circle[] = [
  { id: "circle-frequent", name: "자주 보는 사람", personIds: ["person-minsu", "person-seoyeon"] },
  { id: "circle-movie", name: "영화 볼 사람들", personIds: ["person-doyoon"] },
  { id: "circle-gym", name: "헬스장 사람들", personIds: ["person-hajun"] },
];

export const mockClubs: Club[] = [
  { id: "club-movie", name: "서울대 영화 클럽", memberIds: ["user-jihoo"], inviteLink: "bolsaram://invite/club-movie" },
  { id: "club-lol", name: "프방 롤 클럽", memberIds: ["user-jihoo"], inviteLink: "bolsaram://invite/club-lol" },
];

export const mockPosts: ClubPost[] = [
  { id: "post-movie-tonight", clubId: "club-movie", title: "오늘 저녁 영화 볼 사람", authorId: "user-jihoo", participantIds: ["user-jihoo", "person-minsu", "person-seoyeon"] },
];
