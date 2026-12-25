import { supabase } from "../lib/supabase";

import { upsertProfile } from "./gattiApi";

export async function requestEmailOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
    },
  });

  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: "email",
  });

  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function bootstrapSignedInProfile(input: {
  displayName: string;
  username: string;
}) {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;

  const userId = data.user?.id;
  if (!userId) throw new Error("Not signed in.");

  return upsertProfile({
    id: userId,
    displayName: input.displayName,
    username: input.username,
  });
}
