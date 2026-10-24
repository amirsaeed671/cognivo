import "../global.css";
import "@/lib/nativewind-interop";
import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Sentry from "@sentry/react-native";

import { AuthProvider, useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { track } from "@/lib/analytics";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { ThemeRoot } from "@/components/ThemeRoot";
import { useColors } from "@/constants/theme";
import { initNotifications } from "@/lib/notifications";

initNotifications(); // registers the foreground notification handler

// Crash reporting: only active when a DSN is configured (EAS env / .env).
const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
    enabled: !__DEV__,
  });
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function AuthGate() {
  const { loading, error, userId, retry } = useAuth();
  const colors = useColors();

  useEffect(() => {
    if (userId) track("app_open");
  }, [userId]);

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

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.surface },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="quiz/daily" options={{ gestureEnabled: false }} />
      <Stack.Screen name="quiz/[category]" options={{ gestureEnabled: false }} />
      <Stack.Screen name="games/sprint" options={{ gestureEnabled: false }} />
      <Stack.Screen name="games/memory" options={{ gestureEnabled: false }} />
      <Stack.Screen name="challenge/[category]/[seed]" options={{ gestureEnabled: false }} />
      <Stack.Screen name="stats" options={{ headerShown: true, title: "Your brain" }} />
      <Stack.Screen name="account" options={{ headerShown: true, title: "Account" }} />
      <Stack.Screen name="privacy" options={{ headerShown: true, title: "Privacy policy" }} />
    </Stack>
  );
}

function RootLayout() {
  if (!isSupabaseConfigured) {
    return (
      <ThemeRoot>
        <MessageScreen
          icon="construct"
          title="Backend not configured"
          body="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env, then restart with `npx expo start -c`."
        />
      </ThemeRoot>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeRoot>
          <StatusBar style="auto" />
          <AuthGate />
        </ThemeRoot>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default sentryDsn ? Sentry.wrap(RootLayout) : RootLayout;
