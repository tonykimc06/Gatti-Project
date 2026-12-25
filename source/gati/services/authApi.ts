import { supabase } from "../lib/supabase";

import { upsertProfile } from "./gattiApi";

import type { Provider } from "@supabase/supabase-js";

function normalizePhoneIdentifier(identifier: string) {
  const compact = identifier.trim().replace(/[^\d+]/g, "");

  if (compact.startsWith("+")) return compact;
  if (compact.startsWith("010")) return `+82${compact.slice(1)}`;
  if (compact.startsWith("82")) return `+${compact}`;

  return compact;
}

function isEmailIdentifier(identifier: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());
}

function normalizeUsername(identifier: string) {
  const trimmed = identifier.trim();
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
}

export async function requestEmailOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
    },
  });

  if (error) throw error;
}

export function isPhoneIdentifier(identifier: string) {
  const compact = identifier.trim().replace(/[^\d+]/g, "");
  return (
    compact.startsWith("+") ||
    compact.startsWith("010") ||
    compact.startsWith("82")
  );
}

export async function requestIdentifierOtp(identifier: string) {
  const trimmed = identifier.trim();

  if (isPhoneIdentifier(trimmed)) {
    const { error } = await supabase.auth.signInWithOtp({
      phone: normalizePhoneIdentifier(trimmed),
      options: {
        shouldCreateUser: true,
      },
    });

    if (error) throw error;
    return;
  }

  await requestEmailOtp(trimmed);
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

export async function verifyIdentifierOtp(identifier: string, token: string) {
  const trimmed = identifier.trim();

  if (isPhoneIdentifier(trimmed)) {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: normalizePhoneIdentifier(trimmed),
      token: token.trim(),
      type: "sms",
    });

    if (error) throw error;
    return data;
  }

  return verifyEmailOtp(trimmed, token);
}

export async function signInWithPassword(identifier: string, password: string) {
  const trimmed = identifier.trim();
  const resolvedIdentifier =
    isEmailIdentifier(trimmed) || isPhoneIdentifier(trimmed)
      ? trimmed
      : await getAuthIdentifierForUsername(trimmed);

  const { data, error } = await supabase.auth.signInWithPassword({
    ...(isPhoneIdentifier(resolvedIdentifier)
      ? { phone: normalizePhoneIdentifier(resolvedIdentifier) }
      : { email: resolvedIdentifier.trim() }),
    password,
  });

  if (error) throw error;
  return data;
}

export async function getAuthIdentifierForUsername(username: string) {
  const { data, error } = await supabase.rpc("get_profile_auth_identifier", {
    lookup_username: normalizeUsername(username),
  });

  if (error) throw error;
  if (!data) throw new Error("해당 gatti id를 찾지 못했어요.");

  return data;
}

export async function updateSignedInPassword(password: string) {
  const { data, error } = await supabase.auth.updateUser({ password });

  if (error) throw error;
  return data;
}

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  displayName: string;
  username: string;
}) {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
  });

  if (error) throw error;

  if (data.session) {
    await bootstrapSignedInProfile({
      displayName: input.displayName,
      username: input.username,
    });
  }

  return data;
}

export async function getOAuthUrl(provider: Provider, redirectTo: string) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams:
        provider === "google"
          ? {
              access_type: "offline",
              prompt: "consent",
              scope:
                "openid email profile https://www.googleapis.com/auth/calendar.events",
            }
          : undefined,
    },
  });

  if (error) throw error;
  if (!data.url) throw new Error("OAuth 로그인 URL을 만들지 못했어요.");

  return data.url;
}

export async function setSessionFromOAuthUrl(url: string) {
  const normalizedUrl = url.replace("#", "?");
  const params = new URL(normalizedUrl).searchParams;
  const errorCode = params.get("error_code") ?? params.get("error");

  if (errorCode) {
    throw new Error(params.get("error_description") ?? errorCode);
  }

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");

  if (accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (error) throw error;
    return data.session;
  }

  const code = params.get("code");

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  }

  throw new Error("OAuth 로그인 결과에서 세션 정보를 찾지 못했어요.");
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function bootstrapSignedInProfile(input: {
  displayName: string;
  username: string;
  authIdentifier?: string | null;
}) {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;

  const userId = data.user?.id;
  if (!userId) throw new Error("Not signed in.");

  return upsertProfile({
    id: userId,
    displayName: input.displayName,
    username: input.username,
    authIdentifier: input.authIdentifier,
  });
}
