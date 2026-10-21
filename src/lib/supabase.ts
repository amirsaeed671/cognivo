import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False when the .env is missing — the root layout shows a setup screen instead of crashing. */
export const isSupabaseConfigured = supabaseUrl.startsWith("http") && supabaseAnonKey.length > 0;

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : "http://localhost:54321",
  isSupabaseConfigured ? supabaseAnonKey : "missing-anon-key",
  {
    auth: {
      // AsyncStorage touches `window` during static web rendering, so only
      // hand it over when there's a runtime to persist into.
      storage: typeof window === "undefined" ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
