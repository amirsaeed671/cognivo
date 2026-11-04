"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react";

import { AuthProvider, useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { useTrackNavigation } from "@/lib/navigation";
import { DialogProvider } from "@/components/ui/Dialog";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";

// Crash reporting: only active when a DSN is configured.
const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (sentryDsn && typeof window !== "undefined") {
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.1,
    enabled: process.env.NODE_ENV === "production",
  });
}

/** Pages that work without an account (e.g. the privacy policy, linked from stores). */
const PUBLIC_PATHS = new Set(["/privacy"]);

function AuthGate({ children }: { children: ReactNode }) {
  const { loading, error, userId, retry } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if (userId) track("app_open");
  }, [userId]);

  if (PUBLIC_PATHS.has(pathname)) return <>{children}</>;
  if (loading) return <LoadingScreen label="Warming up your brain…" />;
  if (error || !userId) {
    return (
      <MessageScreen
        icon="cloud-offline"
        title="Couldn't sign you in"
        body={`${error ?? "No session."}\n\nCheck your connection. If you run the backend, make sure Anonymous sign-ins are enabled in Supabase (Authentication → Providers).`}
        actionLabel="Try again"
        onAction={retry}
      />
    );
  }
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } })
  );
  useTrackNavigation();

  if (!isSupabaseConfigured) {
    return (
      <MessageScreen
        icon="construct"
        title="Backend not configured"
        body="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local (or your Vercel project's environment variables), then restart / redeploy."
      />
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DialogProvider>
          <AuthGate>{children}</AuthGate>
        </DialogProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
