# Gatti Realtime MVP Setup

This workspace now contains the first backend/client layer for making the app usable with real people.

## 1. Create Supabase

1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase/migrations/0001_gatti_mvp.sql`.
4. In Project Settings > API, copy the project URL and anon key.
5. Copy `.env.example` to `.env` and fill in the values.

## 2. Install App Dependencies

In the Expo app project, install:

```sh
npx expo install @react-native-async-storage/async-storage
npm install @supabase/supabase-js
```

## 3. Start With Email OTP Login

Use `src/services/authApi.ts` to request and verify a login code:

```ts
await requestEmailOtp(email);
await verifyEmailOtp(email, code);
await bootstrapSignedInProfile({
  displayName: "김지후",
  username: "@gatti_jihu",
});
```

Email OTP is the quickest real-device test path. Add Apple/Kakao login after the shared data flow works.

## 4. Wire The Current Screen

Use `src/lib/supabase.ts` as the shared client and `src/services/gattiApi.ts` as the first API layer.

Replace local state gradually:

1. `profileName`, `profileUserId`, `selectedProfilePreferences` -> `profiles`
2. `events` -> `events`
3. `messageRooms` -> `promises`, `promise_participants`, `promise_proposals`, `messages`
4. `sendCreatedPromise` -> `createPromise`
5. Accept/decline actions -> `respondToPromise`
6. Message send -> `sendPromiseMessage`

## 5. Realtime Hooks

For an open message room, subscribe to message changes:

```ts
useEffect(() => {
  if (!promiseId) return;

  const channel = subscribeToPromiseMessages(promiseId, reloadMessages);

  return () => {
    supabase.removeChannel(channel);
  };
}, [promiseId]);
```

## 6. Production Checklist

- Add Apple/Kakao/phone authentication.
- Add Expo push tokens to `device_push_tokens`.
- Send push notifications from Supabase Edge Functions.
- Decide whether friend availability exposes full event titles or only free/busy blocks.
- Test row level security with at least two real accounts before sharing broadly.
