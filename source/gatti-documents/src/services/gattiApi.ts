import { supabase } from "../lib/supabase";

import type {
  EventVisibility,
  Json,
  ParticipantResponse,
  PromiseStatus,
} from "../lib/supabaseTypes";

export type UpsertProfileInput = {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  preferences?: string[];
};

export async function upsertProfile(input: UpsertProfileInput) {
  const { data, error } = await supabase
    .from("profiles")
    .upsert({
      id: input.id,
      display_name: input.displayName,
      username: input.username.startsWith("@")
        ? input.username
        : `@${input.username}`,
      avatar_url: input.avatarUrl ?? null,
      preferences: input.preferences ?? [],
    })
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

export async function createEvent(input: {
  title: string;
  startAt: Date;
  endAt: Date;
  allDay?: boolean;
  visibility?: EventVisibility;
  externalCalendarId?: string | null;
  externalEventId?: string | null;
  promiseId?: string | null;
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
    })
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

  const { data: proposal, error: proposalError } = await supabase
    .from("promise_proposals")
    .insert({
      promise_id: promise.id,
      proposer_id: creatorId,
      start_at: input.startAt.toISOString(),
      end_at: input.endAt.toISOString(),
      place_text: input.placeText || "장소 미정",
      note: input.note ?? null,
    })
    .select()
    .single();

  if (proposalError) throw proposalError;

  await sendPromiseMessage({
    promiseId: promise.id,
    body: input.note ?? "약속을 제안했어요.",
    eventCard: {
      kind: "proposal",
      proposalId: proposal.id,
      title: "약속 제안",
      nextValue: `${input.startAt.toISOString()} · ${input.placeText}`,
    },
  });

  return { promise, proposal };
}

export async function respondToPromise(input: {
  promiseId: string;
  response: ParticipantResponse;
  message?: string;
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
    });
  }

  return data;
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
