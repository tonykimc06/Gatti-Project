export type User = {
  id: string;
  name: string;
  provider: "kakao";
};

export type Person = {
  id: string;
  name: string;
};

export type Circle = {
  id: string;
  name: string;
  personIds: string[];
};

export type Club = {
  id: string;
  name: string;
  memberIds: string[];
  inviteLink: string;
};

export type ClubPost = {
  id: string;
  clubId: string;
  title: string;
  authorId: string;
  participantIds: string[];
};
