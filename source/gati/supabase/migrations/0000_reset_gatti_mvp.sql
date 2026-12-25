drop table if exists public.notifications cascade;
drop table if exists public.device_push_tokens cascade;
drop table if exists public.messages cascade;
drop table if exists public.promise_proposals cascade;
drop table if exists public.promise_participants cascade;
drop table if exists public.promises cascade;
drop table if exists public.events cascade;
drop table if exists public.friendships cascade;
drop table if exists public.profiles cascade;

drop function if exists public.are_friends(uuid) cascade;
drop function if exists public.is_promise_participant(uuid) cascade;
drop function if exists public.touch_updated_at() cascade;

drop type if exists public.message_sender_type cascade;
drop type if exists public.event_visibility cascade;
drop type if exists public.proposal_status cascade;
drop type if exists public.participant_response cascade;
drop type if exists public.promise_status cascade;
drop type if exists public.friend_status cascade;
