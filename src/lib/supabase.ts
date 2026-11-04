import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False when the env is missing — the root layout shows a setup screen instead of crashing. */
export const isSupabaseConfigured = supabaseUrl.startsWith("http") && supabaseAnonKey.length > 0;

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : "http://localhost:54321",
  isSupabaseConfigured ? supabaseAnonKey : "missing-anon-key",
  {
    auth: {
      // The session lives in localStorage (supabase-js default in the browser).
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
