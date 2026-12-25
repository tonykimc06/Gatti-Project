import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";
import {
  bootstrapSignedInProfile,
  getOAuthUrl,
  requestEmailOtp,
  requestIdentifierOtp,
  setSessionFromOAuthUrl,
  signInWithPassword,
  signUpWithPassword,
  signOut,
  updateSignedInPassword,
  verifyEmailOtp,
  verifyIdentifierOtp,
} from "@/services/authApi";

import type { Provider, Session } from "@supabase/supabase-js";

export function useGattiSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return;
      setSession(data.session);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const requestLoginCode = useCallback((email: string) => {
    return requestEmailOtp(email);
  }, []);

  const requestSignupCode = useCallback((identifier: string) => {
    return requestIdentifierOtp(identifier);
  }, []);

  const verifyLoginCode = useCallback(
    async (email: string, code: string, profile?: { displayName: string; username: string; authIdentifier?: string | null }) => {
      const result = await verifyEmailOtp(email, code);

      if (profile) {
        await bootstrapSignedInProfile(profile);
      }

      return result;
    },
    [],
  );

  const verifySignupCode = useCallback(
    async (
      identifier: string,
      code: string,
      profile: { displayName: string; username: string; authIdentifier?: string | null },
      password?: string,
    ) => {
      const result = await verifyIdentifierOtp(identifier, code);

      if (password) {
        await updateSignedInPassword(password);
      }

      await bootstrapSignedInProfile(profile);

      return result;
    },
    [],
  );

  const signInWithEmailPassword = useCallback(
    async (email: string, password: string, profile?: { displayName: string; username: string; authIdentifier?: string | null }) => {
      const result = await signInWithPassword(email, password);

      if (profile) {
        await bootstrapSignedInProfile(profile);
      }

      return result;
    },
    [],
  );

  const signUpWithEmailPassword = useCallback(
    (input: {
      email: string;
      password: string;
      displayName: string;
      username: string;
    }) => signUpWithPassword(input),
    [],
  );

  const createOAuthUrl = useCallback(
    (provider: Provider, redirectTo: string) => getOAuthUrl(provider, redirectTo),
    [],
  );

  const completeOAuthSignIn = useCallback(
    async (url: string, profile?: { displayName: string; username: string; authIdentifier?: string | null }) => {
      const session = await setSessionFromOAuthUrl(url);

      const user = session?.user;
      const metadata = user?.user_metadata ?? {};
      const displayName =
        profile?.displayName ||
        String(metadata.full_name ?? metadata.name ?? metadata.nickname ?? "")
          .trim() ||
        user?.email?.split("@")[0] ||
        "Gati 사용자";
      const username =
        profile?.username ||
        `@${String(metadata.preferred_username ?? "")
          .replace(/[^a-zA-Z0-9_]/g, "_")
          .slice(0, 24)}` ||
        `@gatti_${user?.id.slice(0, 8)}`;
      const safeUsername =
        username.length >= 4 && username !== "@"
          ? username
          : `@gatti_${user?.id.slice(0, 8)}`;

      if (user) {
        await bootstrapSignedInProfile({
          displayName,
          username: safeUsername,
          authIdentifier: profile?.authIdentifier ?? user.email ?? user.phone ?? null,
        });
      }

      return session;
    },
    [],
  );

  return {
    session,
    isLoading,
    isSignedIn: Boolean(session?.user),
    requestLoginCode,
    requestSignupCode,
    verifyLoginCode,
    verifySignupCode,
    signInWithEmailPassword,
    signUpWithEmailPassword,
    createOAuthUrl,
    completeOAuthSignIn,
    signOut,
  };
}
