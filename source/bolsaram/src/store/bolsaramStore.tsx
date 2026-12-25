import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { mockCircles, mockClubs, mockPeople, mockPosts } from "@/mock/data";
import { loginWithKakaoMock } from "@/services/kakaoMock";
import { createInviteLink, shareClubInviteLink } from "@/services/shareMock";
import type { Circle, Club, ClubPost, Person, User } from "@/types";

type BolsaramContextValue = {
  user: User | null;
  circles: Circle[];
  clubs: Club[];
  people: Person[];
  posts: ClubPost[];
  onboardingClubId: string | null;
  loginWithKakao: () => Promise<User>;
  createClub: (name: string) => Club;
  createInviteLink: (clubId: string) => string;
  shareClubInviteLink: (clubId: string) => Promise<string>;
  joinClubFromInvite: (clubId: string, userId: string) => Club | undefined;
  createCircle: (name: string) => Circle;
  addPersonToCircle: (circleId: string, personId: string) => void;
  createPostInClub: (clubId: string, title: string) => ClubPost;
  joinPost: (postId: string, userId: string) => void;
};

const BolsaramContext = createContext<BolsaramContextValue | null>(null);

function makeId(prefix: string) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

export function BolsaramProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [circles, setCircles] = useState<Circle[]>(mockCircles);
  const [clubs, setClubs] = useState<Club[]>(mockClubs);
  const [posts, setPosts] = useState<ClubPost[]>(mockPosts);
  const [onboardingClubId, setOnboardingClubId] = useState<string | null>(null);

  const value = useMemo<BolsaramContextValue>(() => ({
    user,
    circles,
    clubs,
    people: mockPeople,
    posts,
    onboardingClubId,
    async loginWithKakao() {
      const nextUser = await loginWithKakaoMock();
      setUser(nextUser);
      return nextUser;
    },
    createClub(name: string) {
      const clubId = makeId("club");
      const nextClub: Club = {
        id: clubId,
        name: name.trim() || "새 클럽",
        memberIds: user ? [user.id] : [],
        inviteLink: createInviteLink(clubId),
      };
      setClubs((prev) => [nextClub, ...prev]);
      setOnboardingClubId(clubId);
      return nextClub;
    },
    createInviteLink,
    shareClubInviteLink,
    joinClubFromInvite(clubId: string, userId: string) {
      let joinedClub: Club | undefined;
      setClubs((prev) =>
        prev.map((club) => {
          if (club.id !== clubId) return club;
          const memberIds = club.memberIds.includes(userId) ? club.memberIds : [...club.memberIds, userId];
          joinedClub = { ...club, memberIds };
          return joinedClub;
        }),
      );
      return joinedClub ?? clubs.find((club) => club.id === clubId);
    },
    createCircle(name: string) {
      const nextCircle: Circle = { id: makeId("circle"), name: name.trim() || "새 서클", personIds: [] };
      setCircles((prev) => [nextCircle, ...prev]);
      return nextCircle;
    },
    addPersonToCircle(circleId: string, personId: string) {
      setCircles((prev) =>
        prev.map((circle) =>
          circle.id === circleId && !circle.personIds.includes(personId)
            ? { ...circle, personIds: [...circle.personIds, personId] }
            : circle,
        ),
      );
    },
    createPostInClub(clubId: string, title: string) {
      const nextPost: ClubPost = {
        id: makeId("post"),
        clubId,
        title: title.trim() || "볼 사람 찾는 중",
        authorId: user?.id ?? "guest",
        participantIds: user ? [user.id] : [],
      };
      setPosts((prev) => [nextPost, ...prev]);
      return nextPost;
    },
    joinPost(postId: string, userId: string) {
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId && !post.participantIds.includes(userId)
            ? { ...post, participantIds: [...post.participantIds, userId] }
            : post,
        ),
      );
    },
  }), [circles, clubs, onboardingClubId, posts, user]);

  return <BolsaramContext.Provider value={value}>{children}</BolsaramContext.Provider>;
}

export function useBolsaram() {
  const context = useContext(BolsaramContext);
  if (!context) throw new Error("useBolsaram must be used inside BolsaramProvider");
  return context;
}
