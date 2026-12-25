import { supabase } from "../lib/supabase";

import type {
  EventVisibility,
  FriendStatus,
  Json,
  LightningConfirmMode,
  LightningParticipantStatus,
  LightningStatus,
  LightningVisibility,
  ParticipantResponse,
  PromiseStatus,
} from "../lib/supabaseTypes";

type ProfileRow = DatabaseTable<"profiles">;
type FriendshipRow = DatabaseTable<"friendships">;
type PromiseRow = DatabaseTable<"promises">;
type ParticipantRow = DatabaseTable<"promise_participants">;
type ProposalRow = DatabaseTable<"promise_proposals">;
type MessageRow = DatabaseTable<"messages">;
type EventRow = DatabaseTable<"events">;
type DevicePushTokenRow = DatabaseTable<"device_push_tokens">;
type LightningRow = DatabaseTable<"lightning_promises">;
type LightningParticipantRow = DatabaseTable<"lightning_participants">;
type LightningGroupRow = DatabaseTable<"lightning_groups">;
type LightningInterestTagRow = DatabaseTable<"lightning_interest_tags">;
type ClubRow = DatabaseTable<"clubs">;
type ClubMemberRow = DatabaseTable<"club_members">;
type CircleRow = DatabaseTable<"circles">;
type CircleMemberRow = DatabaseTable<"circle_members">;

type DatabaseTable<T extends keyof import("../lib/supabaseTypes").Database["public"]["Tables"]> =
  import("../lib/supabaseTypes").Database["public"]["Tables"][T]["Row"];

export type FriendProfile = {
  friendship: FriendshipRow;
  profile: ProfileRow;
};

export type PublicProfile = Pick<
  ProfileRow,
  | "id"
  | "display_name"
  | "username"
  | "avatar_url"
  | "availability_status"
  | "preferences"
>;

export type RecommendedPromiseTime = {
  startAt: Date;
  endAt: Date;
  availableCount: number;
  totalCount: number;
  reason: string;
};

export type PromiseRoomSummary = {
  promise: PromiseRow;
  participants: Array<ParticipantRow & { profile: ProfileRow | null }>;
  proposals: ProposalRow[];
  messages: MessageRow[];
};

export type LightningPromiseSummary = {
  lightning: LightningRow & { creator: ProfileRow | null };
  participants: Array<LightningParticipantRow & { profile: ProfileRow | null }>;
};

export type LightningGroupSummary = LightningGroupRow & {
  members: ProfileRow[];
};

export type ClubSummary = ClubRow & {
  members: Array<ClubMemberRow & { profile: ProfileRow | null }>;
};

export type CircleSummary = CircleRow & {
  members: Array<CircleMemberRow & { profile: ProfileRow | null }>;
};

export type CommunitySummary = {
  clubs: ClubSummary[];
  circles: CircleSummary[];
};

export type UpsertProfileInput = {
  id: string;
  displayName: string;
  username: string;
  authIdentifier?: string | null;
  avatarUrl?: string | null;
  availabilityStatus?: "free" | "busy";
  preferences?: string[];
};

export async function registerDevicePushToken(input: {
  token: string;
  platform: string;
}): Promise<DevicePushTokenRow> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("device_push_tokens")
    .upsert(
      {
        user_id: userId,
        token: input.token,
        platform: input.platform,
      },
      { onConflict: "token" },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function upsertProfile(input: UpsertProfileInput) {
  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      id: input.id,
      display_name: input.displayName,
      username: input.username.startsWith("@")
        ? input.username
        : `@${input.username}`,
      auth_identifier: input.authIdentifier ?? undefined,
      avatar_url: input.avatarUrl ?? null,
      availability_status: input.availabilityStatus ?? "free",
      preferences: input.preferences ?? [],
    })
    .select()
    .single();

  if (error) throw error;
  await syncProfileInterestTags(data.id, input.preferences ?? []);
  return data;
}

async function upsertInterestTags(names: string[]): Promise<LightningInterestTagRow[]> {
  const uniqueNames = Array.from(
    new Set(names.map((name) => name.trim()).filter(Boolean)),
  );

  if (uniqueNames.length === 0) return [];

  const { error } = await supabase
    .from("lightning_interest_tags")
    .upsert(
      uniqueNames.map((name) => ({ name })),
      { ignoreDuplicates: true, onConflict: "name" },
    );

  if (error) throw error;

  const { data, error: selectError } = await supabase
    .from("lightning_interest_tags")
    .select("*")
    .in("name", uniqueNames);

  if (selectError) throw selectError;
  return data;
}

export async function syncProfileInterestTags(
  profileId: string,
  tagNames: string[],
) {
  const tags = await upsertInterestTags(tagNames);

  await supabase.from("profile_interest_tags").delete().eq("profile_id", profileId);

  if (tags.length === 0) return [];

  const { data, error } = await supabase
    .from("profile_interest_tags")
    .insert(
      tags.map((tag) => ({
        profile_id: profileId,
        tag_id: tag.id,
      })),
    )
    .select();

  if (error) throw error;
  return data;
}

export async function getMyProfile() {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getProfileById(profileId: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id,display_name,username,avatar_url,availability_status,preferences",
    )
    .eq("id", profileId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function searchProfiles(keyword: string) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const trimmed = keyword.trim();
  if (trimmed.length < 2) return [];

  const escaped = trimmed.replace(/[%_]/g, "\\$&");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .neq("id", userId)
    .or(`display_name.ilike.%${escaped}%,username.ilike.%${escaped}%`)
    .limit(20);

  if (error) throw error;
  return data;
}

export async function listMyFriends() {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: friendships, error: friendshipsError } = await supabase
    .from("friendships")
    .select("*")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order("updated_at", { ascending: false });

  if (friendshipsError) throw friendshipsError;

  const friendIds = Array.from(
    new Set(
      friendships.map((friendship) =>
        friendship.requester_id === userId
          ? friendship.addressee_id
          : friendship.requester_id,
      ),
    ),
  );

  if (friendIds.length === 0) return [];

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("*")
    .in("id", friendIds);

  if (profilesError) throw profilesError;

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  const uniqueFriendships = Array.from(
    friendships
      .reduce((byFriendId, friendship) => {
        const friendId =
          friendship.requester_id === userId
            ? friendship.addressee_id
            : friendship.requester_id;
        const current = byFriendId.get(friendId);

        if (!current) {
          byFriendId.set(friendId, friendship);
          return byFriendId;
        }

        if (current.status !== "accepted" && friendship.status === "accepted") {
          byFriendId.set(friendId, friendship);
        }

        return byFriendId;
      }, new Map<string, FriendshipRow>())
      .values(),
  );

  return uniqueFriendships
    .map((friendship) => {
      const friendId =
        friendship.requester_id === userId
          ? friendship.addressee_id
          : friendship.requester_id;
      const profile = profileById.get(friendId);

      if (!profile) return null;

      return {
        friendship,
        profile,
      };
    })
    .filter((item): item is FriendProfile => item !== null);
}

export async function requestFriend(addresseeId: string) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const requesterId = userData.user?.id;
  if (!requesterId) throw new Error("Not signed in.");
  if (requesterId === addresseeId) throw new Error("Cannot friend yourself.");

  const { data: existingFriendships, error: existingFriendshipsError } =
    await supabase
      .from("friendships")
      .select("*")
      .or(
        `and(requester_id.eq.${requesterId},addressee_id.eq.${addresseeId}),and(requester_id.eq.${addresseeId},addressee_id.eq.${requesterId})`,
      );

  if (existingFriendshipsError) throw existingFriendshipsError;

  const existingAccepted = existingFriendships.find(
    (friendship) => friendship.status === "accepted",
  );
  const incomingPending = existingFriendships.find(
    (friendship) =>
      friendship.status === "pending" &&
      friendship.requester_id === addresseeId &&
      friendship.addressee_id === requesterId,
  );
  const outgoingPending = existingFriendships.find(
    (friendship) =>
      friendship.status === "pending" &&
      friendship.requester_id === requesterId &&
      friendship.addressee_id === addresseeId,
  );
  const existing = existingAccepted ?? incomingPending ?? outgoingPending;

  if (existing) {
    if (existingAccepted) {
      const stalePendingIds = existingFriendships
        .filter(
          (friendship) =>
            friendship.status === "pending" && friendship.id !== existingAccepted.id,
        )
        .map((friendship) => friendship.id);

      if (stalePendingIds.length > 0) {
        await supabase.from("friendships").delete().in("id", stalePendingIds);
      }

      return existingAccepted;
    }

    if (outgoingPending && !incomingPending) {
      return existing;
    }

    if (outgoingPending) {
      await supabase.from("friendships").delete().eq("id", outgoingPending.id);
    }

    if (incomingPending?.status === "pending") {
      throw new Error("이미 받은 친구 요청이 있어요. 친구 목록에서 수락해주세요.");
    }
  }

  const { data, error } = await supabase
    .from("friendships")
    .upsert(
      {
        requester_id: requesterId,
        addressee_id: addresseeId,
        status: "pending" satisfies FriendStatus,
      },
      {
        onConflict: "requester_id,addressee_id",
      },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateFriendshipStatus(
  friendshipId: string,
  status: FriendStatus,
) {
  const { data, error } = await supabase
    .from("friendships")
    .update({ status })
    .eq("id", friendshipId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function listMyEvents(startAt: Date, endAt: Date) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("owner_id", userId)
    .gte("start_at", startAt.toISOString())
    .lte("start_at", endAt.toISOString())
    .order("start_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function listEventsForUsers(
  userIds: string[],
  startAt: Date,
  endAt: Date,
) {
  const uniqueUserIds = Array.from(new Set(userIds));

  if (uniqueUserIds.length === 0) return [];

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .in("owner_id", uniqueUserIds)
    .lt("start_at", endAt.toISOString())
    .gt("end_at", startAt.toISOString())
    .order("start_at", { ascending: true });

  if (error) throw error;
  return data;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

export async function recommendPromiseTimes(input: {
  participantIds: string[];
  rangeStart: Date;
  rangeEnd: Date;
  windowStartMinutes: number;
  windowEndMinutes: number;
  durationMinutes: number;
  limit?: number;
}): Promise<RecommendedPromiseTime[]> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const participantIds = Array.from(new Set([userId, ...input.participantIds]));
  const events = await listEventsForUsers(
    participantIds,
    input.rangeStart,
    new Date(input.rangeEnd.getTime() + 24 * 60 * 60 * 1000),
  );
  const busyByUser = events.reduce((map, event: EventRow) => {
    const start = new Date(event.start_at).getTime();
    const end = new Date(event.end_at).getTime();

    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      return map;
    }

    const list = map.get(event.owner_id) ?? [];
    list.push({
      start,
      end,
    });
    map.set(event.owner_id, list);
    return map;
  }, new Map<string, { start: number; end: number }[]>());
  const effectiveDurationMinutes = Math.max(30, input.durationMinutes);
  const durationMs = effectiveDurationMinutes * 60 * 1000;
  const stepMinutes = 30;
  const candidates: RecommendedPromiseTime[] = [];
  const busyBlockCount = Array.from(busyByUser.values()).reduce(
    (total, slots) => total + slots.length,
    0,
  );

  for (
    let day = new Date(
      input.rangeStart.getFullYear(),
      input.rangeStart.getMonth(),
      input.rangeStart.getDate(),
    );
    day.getTime() <= input.rangeEnd.getTime() && candidates.length < (input.limit ?? 3);
    day.setDate(day.getDate() + 1)
  ) {
    for (
      let minute = input.windowStartMinutes;
      minute + effectiveDurationMinutes <= input.windowEndMinutes;
      minute += stepMinutes
    ) {
      const startAt = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        Math.floor(minute / 60),
        minute % 60,
      );
      const endAt = new Date(startAt.getTime() + durationMs);
      const startTime = startAt.getTime();
      const endTime = endAt.getTime();
      const blockedParticipantIds = participantIds.filter((participantId) => {
        const busy = busyByUser.get(participantId) ?? [];
        return busy.some((slot) => overlaps(startTime, endTime, slot.start, slot.end));
      });
      const availableCount = participantIds.length - blockedParticipantIds.length;

      if (availableCount === participantIds.length) {
        candidates.push({
          startAt,
          endAt,
          availableCount,
          totalCount: participantIds.length,
          reason:
            candidates.length === 0
              ? `가장 빠른 공통 가능 시간 · 서버 캘린더 ${busyBlockCount}개 비교`
              : `모두의 일정과 겹치지 않음 · 서버 캘린더 ${busyBlockCount}개 비교`,
        });

        if (candidates.length >= (input.limit ?? 3)) break;
      }
    }
  }

  return candidates;
}

export async function listMyPromiseIds() {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("promise_participants")
    .select("promise_id")
    .eq("user_id", userId);

  if (error) throw error;
  return data.map((item) => item.promise_id);
}

export async function listMyPromises() {
  const promiseIds = await listMyPromiseIds();

  if (promiseIds.length === 0) return [];

  const { data, error } = await supabase
    .from("promises")
    .select("*")
    .in("id", promiseIds)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function listMyPromiseRooms(): Promise<PromiseRoomSummary[]> {
  const promises = await listMyPromises();
  const promiseIds = promises.map((promise) => promise.id);

  if (promiseIds.length === 0) return [];

  const [
    { data: participants, error: participantsError },
    { data: proposals, error: proposalsError },
    { data: messages, error: messagesError },
  ] = await Promise.all([
    supabase
      .from("promise_participants")
      .select("*")
      .in("promise_id", promiseIds),
    supabase
      .from("promise_proposals")
      .select("*")
      .in("promise_id", promiseIds)
      .order("created_at", { ascending: false }),
    supabase
      .from("messages")
      .select("*")
      .in("promise_id", promiseIds)
      .order("created_at", { ascending: true }),
  ]);

  if (participantsError) throw participantsError;
  if (proposalsError) throw proposalsError;
  if (messagesError) throw messagesError;

  const profileIds = Array.from(
    new Set(participants.map((participant) => participant.user_id)),
  );
  const { data: profiles, error: profilesError } =
    profileIds.length === 0
      ? { data: [] as ProfileRow[], error: null }
      : await supabase.from("profiles").select("*").in("id", profileIds);

  if (profilesError) throw profilesError;

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  return promises.map((promise) => ({
    promise,
    participants: participants
      .filter((participant) => participant.promise_id === promise.id)
      .map((participant) => ({
        ...participant,
        profile: profileById.get(participant.user_id) ?? null,
      })),
    proposals: proposals.filter((proposal) => proposal.promise_id === promise.id),
    messages: messages.filter((message) => message.promise_id === promise.id),
  }));
}

export async function listPromiseMessages(promiseId: string) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("promise_id", promiseId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function createEvent(input: {
  title: string;
  startAt: Date;
  endAt: Date;
  allDay?: boolean;
  visibility?: EventVisibility;
  externalCalendarId?: string | null;
  externalEventId?: string | null;
  promiseId?: string | null;
  lightningId?: string | null;
  googleCalendarId?: string | null;
  googleEventId?: string | null;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("events")
    .insert({
      owner_id: userId,
      title: input.title,
      start_at: input.startAt.toISOString(),
      end_at: input.endAt.toISOString(),
      all_day: input.allDay ?? false,
      visibility: input.visibility ?? "public",
      external_calendar_id: input.externalCalendarId ?? null,
      external_event_id: input.externalEventId ?? null,
      promise_id: input.promiseId ?? null,
      lightning_id: input.lightningId ?? null,
      google_calendar_id: input.googleCalendarId ?? null,
      google_event_id: input.googleEventId ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateEvent(input: {
  id: string;
  title: string;
  startAt: Date;
  endAt: Date;
  allDay?: boolean;
  visibility?: EventVisibility;
  externalCalendarId?: string | null;
  externalEventId?: string | null;
  googleCalendarId?: string | null;
  googleEventId?: string | null;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("events")
    .update({
      title: input.title,
      start_at: input.startAt.toISOString(),
      end_at: input.endAt.toISOString(),
      all_day: input.allDay ?? false,
      visibility: input.visibility ?? "public",
      external_calendar_id: input.externalCalendarId ?? null,
      external_event_id: input.externalEventId ?? null,
      google_calendar_id: input.googleCalendarId ?? null,
      google_event_id: input.googleEventId ?? null,
    })
    .eq("id", input.id)
    .eq("owner_id", userId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteEvent(id: string) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .eq("owner_id", userId);

  if (error) throw error;
}

export async function listLightningPromises(): Promise<LightningPromiseSummary[]> {
  const { data: lightnings, error: lightningError } = await supabase
    .from("lightning_promises")
    .select("*")
    .neq("status", "closed")
    .order("created_at", { ascending: false })
    .limit(50);

  if (lightningError) throw lightningError;
  if (lightnings.length === 0) return [];

  const lightningIds = lightnings.map((lightning) => lightning.id);
  const { data: participants, error: participantsError } = await supabase
    .from("lightning_participants")
    .select("*")
    .in("lightning_id", lightningIds);

  if (participantsError) throw participantsError;

  const profileIds = Array.from(
    new Set([
      ...lightnings.map((lightning) => lightning.creator_id),
      ...participants.map((participant) => participant.user_id),
    ]),
  );
  const { data: profiles, error: profilesError } =
    profileIds.length === 0
      ? { data: [] as ProfileRow[], error: null }
      : await supabase.from("profiles").select("*").in("id", profileIds);

  if (profilesError) throw profilesError;

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  return lightnings.map((lightning) => ({
    lightning: {
      ...lightning,
      creator: profileById.get(lightning.creator_id) ?? null,
    },
    participants: participants
      .filter((participant) => participant.lightning_id === lightning.id)
      .map((participant) => ({
        ...participant,
        profile: profileById.get(participant.user_id) ?? null,
      })),
  }));
}

export async function listMyLightningGroups(): Promise<LightningGroupSummary[]> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: groups, error: groupsError } = await supabase
    .from("lightning_groups")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });

  if (groupsError) throw groupsError;
  if (groups.length === 0) return [];

  const groupIds = groups.map((group) => group.id);
  const { data: members, error: membersError } = await supabase
    .from("lightning_group_members")
    .select("*")
    .in("group_id", groupIds);

  if (membersError) throw membersError;

  const profileIds = Array.from(new Set(members.map((member) => member.user_id)));
  const { data: profiles, error: profilesError } =
    profileIds.length === 0
      ? { data: [] as ProfileRow[], error: null }
      : await supabase.from("profiles").select("*").in("id", profileIds);

  if (profilesError) throw profilesError;

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

  return groups.map((group) => ({
    ...group,
    members: members
      .filter((member) => member.group_id === group.id)
      .map((member) => profileById.get(member.user_id))
      .filter((profile): profile is ProfileRow => Boolean(profile)),
  }));
}

export async function createLightningGroup(input: {
  name: string;
  memberIds: string[];
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: group, error: groupError } = await supabase
    .from("lightning_groups")
    .upsert(
      {
        owner_id: userId,
        name: input.name.trim() || "친구 그룹",
      },
      { onConflict: "owner_id,name" },
    )
    .select()
    .single();

  if (groupError) throw groupError;

  const uniqueMemberIds = Array.from(new Set(input.memberIds)).filter(
    (memberId) => memberId !== userId,
  );

  if (uniqueMemberIds.length > 0) {
    const { error: memberError } = await supabase
      .from("lightning_group_members")
      .upsert(
        uniqueMemberIds.map((memberId) => ({
          group_id: group.id,
          user_id: memberId,
        })),
        { onConflict: "group_id,user_id" },
      );

    if (memberError) throw memberError;
  }

  return group;
}

function parseCommunityTags(tagsText: string) {
  return Array.from(
    new Set(
      tagsText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  );
}

async function listProfilesByIds(profileIds: string[]) {
  const uniqueProfileIds = Array.from(new Set(profileIds));

  if (uniqueProfileIds.length === 0) return new Map<string, ProfileRow>();

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .in("id", uniqueProfileIds);

  if (error) throw error;
  return new Map(data.map((profile) => [profile.id, profile]));
}

export async function listMyCommunities(): Promise<CommunitySummary> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const [
    { data: clubs, error: clubsError },
    { data: circles, error: circlesError },
  ] = await Promise.all([
    supabase
      .from("clubs")
      .select("*")
      .order("updated_at", { ascending: false }),
    supabase
      .from("circles")
      .select("*")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false }),
  ]);

  if (clubsError) throw clubsError;
  if (circlesError) throw circlesError;

  const clubIds = clubs.map((club) => club.id);
  const circleIds = circles.map((circle) => circle.id);
  const [
    { data: clubMembers, error: clubMembersError },
    { data: circleMembers, error: circleMembersError },
  ] = await Promise.all([
    clubIds.length === 0
      ? { data: [] as ClubMemberRow[], error: null }
      : supabase.from("club_members").select("*").in("club_id", clubIds),
    circleIds.length === 0
      ? { data: [] as CircleMemberRow[], error: null }
      : supabase.from("circle_members").select("*").in("circle_id", circleIds),
  ]);

  if (clubMembersError) throw clubMembersError;
  if (circleMembersError) throw circleMembersError;

  const profileById = await listProfilesByIds([
    ...clubMembers.map((member) => member.user_id),
    ...circleMembers.map((member) => member.user_id),
  ]);

  return {
    clubs: clubs.map((club) => ({
      ...club,
      members: clubMembers
        .filter((member) => member.club_id === club.id)
        .map((member) => ({
          ...member,
          profile: profileById.get(member.user_id) ?? null,
        })),
    })),
    circles: circles.map((circle) => ({
      ...circle,
      members: circleMembers
        .filter((member) => member.circle_id === circle.id)
        .map((member) => ({
          ...member,
          profile: profileById.get(member.user_id) ?? null,
        })),
    })),
  };
}

export async function createClub(input: {
  name: string;
  description: string;
  tags: string;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: club, error: clubError } = await supabase
    .from("clubs")
    .upsert(
      {
        owner_id: userId,
        name: input.name.trim(),
        description: input.description.trim(),
        tags: parseCommunityTags(input.tags),
      },
      { onConflict: "owner_id,name" },
    )
    .select()
    .single();

  if (clubError) throw clubError;

  const { error: memberError } = await supabase
    .from("club_members")
    .upsert(
      {
        club_id: club.id,
        user_id: userId,
        role: "owner",
      },
      { onConflict: "club_id,user_id" },
    );

  if (memberError) throw memberError;
  return club;
}

export async function createCircle(input: {
  name: string;
  description: string;
  tags?: string;
  memberIds: string[];
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: circle, error: circleError } = await supabase
    .from("circles")
    .upsert(
      {
        owner_id: userId,
        name: input.name.trim(),
        description: input.description.trim(),
        tags: parseCommunityTags(input.tags ?? ""),
      },
      { onConflict: "owner_id,name" },
    )
    .select()
    .single();

  if (circleError) throw circleError;

  const uniqueMemberIds = Array.from(new Set(input.memberIds)).filter(
    (memberId) => memberId !== userId,
  );

  if (uniqueMemberIds.length > 0) {
    const { error: memberError } = await supabase
      .from("circle_members")
      .upsert(
        uniqueMemberIds.map((memberId) => ({
          circle_id: circle.id,
          user_id: memberId,
        })),
        { onConflict: "circle_id,user_id" },
      );

    if (memberError) throw memberError;
  }

  return circle;
}

export async function createLightningPromise(input: {
  title: string;
  category: string;
  startAt: Date;
  endAt: Date;
  placeText: string;
  capacity: number;
  visibility: LightningVisibility;
  confirmMode: LightningConfirmMode;
  message?: string | null;
  groupIds?: string[];
  tagNames?: string[];
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: lightning, error: lightningError } = await supabase
    .from("lightning_promises")
    .insert({
      creator_id: userId,
      title: input.title,
      category: input.category,
      start_at: input.startAt.toISOString(),
      end_at: input.endAt.toISOString(),
      place_text: input.placeText || "장소 미정",
      capacity: input.capacity,
      visibility: input.visibility,
      confirm_mode: input.confirmMode,
      message: input.message ?? null,
    })
    .select()
    .single();

  if (lightningError) throw lightningError;

  try {
    if (input.visibility === "selected_group" && input.groupIds?.length) {
      const { error: groupError } = await supabase
        .from("lightning_promise_groups")
        .upsert(
          Array.from(new Set(input.groupIds)).map((groupId) => ({
            lightning_id: lightning.id,
            group_id: groupId,
          })),
          { onConflict: "lightning_id,group_id" },
        );

      if (groupError) throw groupError;
    }

    if (input.visibility === "interest_tag" && input.tagNames?.length) {
      const tags = await upsertInterestTags(input.tagNames);
      const { error: tagError } = await supabase
        .from("lightning_promise_tags")
        .upsert(
          tags.map((tag) => ({
            lightning_id: lightning.id,
            tag_id: tag.id,
          })),
          { onConflict: "lightning_id,tag_id" },
        );

      if (tagError) throw tagError;
    }

    const { error: participantError } = await supabase
      .from("lightning_participants")
      .upsert(
        {
          lightning_id: lightning.id,
          user_id: userId,
          status: "accepted" satisfies LightningParticipantStatus,
          is_creator: true,
        },
        { onConflict: "lightning_id,user_id" },
      );

    if (participantError) throw participantError;
  } catch (error) {
    await supabase
      .from("lightning_promises")
      .update({ status: "closed" satisfies LightningStatus })
      .eq("id", lightning.id);
    throw error;
  }

  return lightning;
}

export async function expressLightningInterest(lightningId: string) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: existing } = await supabase
    .from("lightning_participants")
    .select("*")
    .eq("lightning_id", lightningId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing && existing.status !== "interested") return existing;

  const { data, error } = await supabase
    .from("lightning_participants")
    .upsert(
      {
        lightning_id: lightningId,
        user_id: userId,
        status: "interested" satisfies LightningParticipantStatus,
      },
      { onConflict: "lightning_id,user_id" },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function joinLightningPromise(lightningId: string) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data: lightning, error: lightningError } = await supabase
    .from("lightning_promises")
    .select("*")
    .eq("id", lightningId)
    .single();

  if (lightningError) throw lightningError;
  if (lightning.status !== "open") throw new Error("이미 마감된 번개예요.");
  if (lightning.creator_id === userId) {
    throw new Error("내가 만든 번개에는 이미 참여 중이에요.");
  }

  const { count, error: countError } = await supabase
    .from("lightning_participants")
    .select("*", { count: "exact", head: true })
    .eq("lightning_id", lightningId)
    .eq("status", "accepted")
    .eq("is_creator", false);

  if (countError) throw countError;

  const acceptedCount = count ?? 0;
  const shouldAutoAccept =
    lightning.confirm_mode !== "creator_approval" &&
    acceptedCount < lightning.capacity;
  const nextStatus: LightningParticipantStatus = shouldAutoAccept
    ? "accepted"
    : "requested";

  const { data, error } = await supabase
    .from("lightning_participants")
    .upsert(
      {
        lightning_id: lightningId,
        user_id: userId,
        status: nextStatus,
        is_creator: false,
      },
      { onConflict: "lightning_id,user_id" },
    )
    .select()
    .single();

  if (error) throw error;

  await supabase.rpc("confirm_lightning_and_create_events", {
    target_lightning_id: lightningId,
  });

  return data;
}

export async function approveLightningParticipant(
  lightningId: string,
  participantUserId: string,
) {
  const { data, error } = await supabase
    .from("lightning_participants")
    .update({ status: "accepted" satisfies LightningParticipantStatus })
    .eq("lightning_id", lightningId)
    .eq("user_id", participantUserId)
    .select()
    .single();

  if (error) throw error;

  await supabase.rpc("confirm_lightning_and_create_events", {
    target_lightning_id: lightningId,
  });

  return data;
}

export async function declineLightningParticipant(
  lightningId: string,
  participantUserId: string,
) {
  const { data, error } = await supabase
    .from("lightning_participants")
    .update({ status: "declined" satisfies LightningParticipantStatus })
    .eq("lightning_id", lightningId)
    .eq("user_id", participantUserId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function createPromise(input: {
  title: string;
  participantIds: string[];
  startAt: Date;
  endAt: Date;
  placeText: string;
  note?: string;
  responseDeadlineAt?: Date | null;
  proposals?: Array<{
    startAt: Date;
    endAt: Date;
    placeText?: string;
    note?: string | null;
  }>;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const creatorId = userData.user?.id;
  if (!creatorId) throw new Error("Not signed in.");

  const { data: promise, error: promiseError } = await supabase
    .from("promises")
    .insert({
      title: input.title,
      creator_id: creatorId,
      status: "coordinating" satisfies PromiseStatus,
      place_text: input.placeText || "장소 미정",
      response_deadline_at: input.responseDeadlineAt?.toISOString() ?? null,
    })
    .select()
    .single();

  if (promiseError) throw promiseError;

  const uniqueParticipantIds = Array.from(
    new Set([creatorId, ...input.participantIds]),
  );

  const { error: participantsError } = await supabase
    .from("promise_participants")
    .insert(
      uniqueParticipantIds.map((userId) => ({
        promise_id: promise.id,
        user_id: userId,
        response:
          userId === creatorId
            ? ("accepted" satisfies ParticipantResponse)
            : ("pending" satisfies ParticipantResponse),
        responded_at: userId === creatorId ? new Date().toISOString() : null,
      })),
    );

  if (participantsError) throw participantsError;

  const proposalInputs =
    input.proposals && input.proposals.length > 0
      ? input.proposals
      : [
          {
            startAt: input.startAt,
            endAt: input.endAt,
            placeText: input.placeText,
            note: input.note ?? null,
          },
        ];

  const { data: proposals, error: proposalError } = await supabase
    .from("promise_proposals")
    .insert(
      proposalInputs.map((proposal) => ({
        promise_id: promise.id,
        proposer_id: creatorId,
        start_at: proposal.startAt.toISOString(),
        end_at: proposal.endAt.toISOString(),
        place_text: proposal.placeText || input.placeText || "장소 미정",
        note: proposal.note ?? input.note ?? null,
      })),
    )
    .select();

  if (proposalError) throw proposalError;
  const primaryProposal = proposals[0];

  await sendPromiseMessage({
    promiseId: promise.id,
    body: input.note ?? "약속을 제안했어요.",
    eventCard: {
      kind: "proposal",
      proposalId: primaryProposal?.id,
      proposalOptions: proposals.map((proposal) => ({
        id: proposal.id,
        startAt: proposal.start_at,
        endAt: proposal.end_at,
        placeText: proposal.place_text,
      })),
      title: "약속 제안",
      nextValue:
        proposals.length > 1
          ? `${proposals.length}개 후보 중 선택`
          : `${input.startAt.toISOString()} · ${input.placeText}`,
    },
  });

  return { promise, proposal: primaryProposal, proposals };
}

export async function respondToPromise(input: {
  promiseId: string;
  response: ParticipantResponse;
  message?: string;
  eventCard?: Json;
  proposalId?: string | null;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("promise_participants")
    .update({
      response: input.response,
      responded_at: new Date().toISOString(),
    })
    .eq("promise_id", input.promiseId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw error;

  if (input.message) {
    await sendPromiseMessage({
      promiseId: input.promiseId,
      body: input.message,
      eventCard: input.eventCard,
    });
  }

  const { data: participants, error: participantsError } = await supabase
    .from("promise_participants")
    .select("*")
    .eq("promise_id", input.promiseId);

  if (participantsError) throw participantsError;

  const hasDeclined = participants.some(
    (participant) => participant.response === "declined",
  );
  const allResponded =
    participants.length > 0 &&
    participants.every((participant) => participant.response !== "pending");
  const allAccepted =
    participants.length > 0 &&
    participants.every((participant) => participant.response === "accepted");

  if (allResponded && hasDeclined) {
    await supabase
      .from("promises")
      .update({ status: "cancelled" satisfies PromiseStatus })
      .eq("id", input.promiseId);
  } else if (allAccepted) {
    const latestProposal =
      input.proposalId
        ? { id: input.proposalId }
        : (
            await supabase
              .from("promise_proposals")
              .select("id")
              .eq("promise_id", input.promiseId)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle()
          ).data;

    await supabase
      .from("promises")
      .update({
        status: "confirmed" satisfies PromiseStatus,
        confirmed_proposal_id: latestProposal?.id ?? null,
      })
      .eq("id", input.promiseId);
  }

  return data;
}

export async function sendPromiseAction(input: {
  promiseId: string;
  body: string;
  eventCard: Json;
  nextStatus?: PromiseStatus;
  proposal?: {
    startAt: Date;
    endAt: Date;
    placeText: string;
    note?: string | null;
  };
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  let proposalId: string | undefined;

  if (input.proposal) {
    const { data: proposal, error: proposalError } = await supabase
      .from("promise_proposals")
      .insert({
        promise_id: input.promiseId,
        proposer_id: userId,
        start_at: input.proposal.startAt.toISOString(),
        end_at: input.proposal.endAt.toISOString(),
        place_text: input.proposal.placeText,
        note: input.proposal.note ?? input.body,
      })
      .select()
      .single();

    if (proposalError) throw proposalError;
    proposalId = proposal.id;
  }

  if (input.nextStatus) {
    const { error: promiseError } = await supabase
      .from("promises")
      .update({ status: input.nextStatus })
      .eq("id", input.promiseId);

    if (promiseError) throw promiseError;
  }

  return sendPromiseMessage({
    promiseId: input.promiseId,
    body: input.body,
    eventCard:
      proposalId && input.eventCard && typeof input.eventCard === "object"
        ? { ...input.eventCard, proposalId }
        : input.eventCard,
  });
}

export async function sendPromiseMessage(input: {
  promiseId: string;
  body?: string;
  eventCard?: Json;
}) {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;

  const userId = userData.user?.id;
  if (!userId) throw new Error("Not signed in.");

  const { data, error } = await supabase
    .from("messages")
    .insert({
      promise_id: input.promiseId,
      sender_id: userId,
      sender_type: "user",
      body: input.body ?? null,
      event_card: input.eventCard ?? null,
    })
    .select()
    .single();

  if (error) throw error;

  supabase.functions
    .invoke("send-message-push", {
      body: {
        messageId: data.id,
        promiseId: input.promiseId,
      },
    })
    .catch(() => undefined);

  return data;
}

export function subscribeToPromiseMessages(
  promiseId: string,
  onChange: () => void,
) {
  return supabase
    .channel(`promise-messages:${promiseId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "messages",
        filter: `promise_id=eq.${promiseId}`,
      },
      onChange,
    )
    .subscribe();
}
