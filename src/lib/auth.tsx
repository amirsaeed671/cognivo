"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

type AuthState = {
  session: Session | null;
  userId: string | null;
  /** True for the automatic guest account; false once an email is linked. */
  isAnonymous: boolean;
  email: string | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/**
 * Casual players shouldn't hit a sign-up wall before their first question,
 * so every browser gets a Supabase anonymous account on first launch (enable
 * "Anonymous sign-ins" under Authentication → Providers). The session is
 * persisted in localStorage, so streaks and XP survive restarts.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        if (!cancelled) setSession(data.session);
      } else {
        const { data: signIn, error: signInError } = await supabase.auth.signInAnonymously();
        if (cancelled) return;
        if (signInError) setError(signInError.message);
        else setSession(signIn.session);
      }
      if (!cancelled) setLoading(false);
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!cancelled) setSession(next);
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [attempt]);

  const value: AuthState = {
    session,
    userId: session?.user.id ?? null,
    isAnonymous: session?.user.is_anonymous ?? true,
    email: session?.user.email ?? null,
    loading,
    error,
    retry: () => setAttempt((a) => a + 1),
    signOut: async () => {
      await supabase.auth.signOut();
      // Immediately start a fresh anonymous account so the app stays usable.
      setAttempt((a) => a + 1);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** For screens rendered below the auth gate in the root layout, where a user always exists. */
export function useUserId(): string {
  const { userId } = useAuth();
  if (!userId) throw new Error("useUserId called before sign-in completed");
  return userId;
}
