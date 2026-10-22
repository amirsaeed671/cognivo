import "../global.css";
import "@/lib/nativewind-interop";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { AuthProvider, useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { initNotifications } from "@/lib/notifications";

initNotifications(); // registers the foreground notification handler

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

function AuthGate() {
  const { loading, error, userId, retry } = useAuth();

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
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="quiz/daily" options={{ gestureEnabled: false }} />
      <Stack.Screen name="quiz/[category]" options={{ gestureEnabled: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  if (!isSupabaseConfigured) {
    return (
      <MessageScreen
        icon="construct"
        title="Backend not configured"
        body="Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env, then restart with `npx expo start -c`."
      />
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <AuthGate />
      </AuthProvider>
    </QueryClientProvider>
  );
}
