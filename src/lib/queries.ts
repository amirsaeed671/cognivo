import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "./supabase";
import { useUserId } from "./auth";
import { utcToday, utcYesterday } from "./date";
import type {
  Category,
  DailyChallenge,
  DailyResult,
  FreePlayResult,
  LeaderboardRow,
  Profile,
  Question,
} from "./types";

export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  daily: (date: string) => ["daily", date] as const,
  leaderboard: (date: string) => ["leaderboard", date] as const,
};

/** Streaks are stored as of the last completed day; if that's older than yesterday the streak is already broken. */
export function effectiveStreak(profile: Profile | undefined): number {
  if (!profile?.last_active_date) return 0;
  return profile.last_active_date >= utcYesterday() ? profile.streak_count : 0;
}

export function useProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.profile(userId),
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, username, avatar_url, streak_count, longest_streak, last_active_date, total_xp, is_supporter, card_theme"
        )
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data as Profile;
    },
  });
}

export function useUpdateProfile() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, "username" | "card_theme">>) => {
      const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
      if (error) {
        if (error.code === "23505") throw new Error("That username is taken.");
        if (error.code === "23514") throw new Error("Use 3–20 letters, numbers, _ or .");
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
  });
}

async function fetchDailyChallenge(date: string): Promise<DailyChallenge> {
  const { data, error } = await supabase.rpc("get_daily_challenge", { p_date: date });
  if (error) throw error;
  return data as DailyChallenge;
}

/**
 * Today's challenge. If the scheduled seeder hasn't run yet, ask the
 * `seed-daily-challenge` Edge Function to seed today (it only ever seeds
 * the current UTC date for non-admin callers) and fetch again.
 */
export function useDailyChallenge() {
  const date = utcToday();
  return useQuery({
    queryKey: queryKeys.daily(date),
    queryFn: async () => {
      const challenge = await fetchDailyChallenge(date);
      if (challenge.challenge_id) return challenge;

      const { error } = await supabase.functions.invoke("seed-daily-challenge", { body: { date } });
      if (error) return challenge; // still null → UI shows "not ready yet"
      return fetchDailyChallenge(date);
    },
  });
}

export function useStartDailyChallenge() {
  return useMutation({
    mutationFn: async (challengeId: string) => {
      const { error } = await supabase.rpc("start_daily_challenge", { p_challenge_id: challengeId });
      if (error) throw error;
    },
  });
}

export function useSubmitDailyChallenge() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      challengeId: string;
      answers: { question_id: string; option_id: string }[];
    }): Promise<DailyResult> => {
      const { data, error } = await supabase.rpc("submit_daily_challenge", {
        p_challenge_id: input.challengeId,
        p_answers: input.answers,
      });
      if (error) throw error;
      return data as DailyResult;
    },
    onSuccess: () => {
      const date = utcToday();
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.daily(date) });
      queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard(date) });
    },
  });
}

export function useSubmitFreePlay() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      category: Category;
      score: number;
      total: number;
      timeTakenSeconds: number;
    }): Promise<FreePlayResult> => {
      const { data, error } = await supabase.rpc("submit_free_play", {
        p_category: input.category,
        p_score: input.score,
        p_total: input.total,
        p_time_taken_seconds: input.timeTakenSeconds,
      });
      if (error) throw error;
      return data as FreePlayResult;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
  });
}

export function useLeaderboard(date = utcToday()) {
  return useQuery({
    queryKey: queryKeys.leaderboard(date),
    queryFn: async (): Promise<LeaderboardRow[]> => {
      const { data, error } = await supabase.rpc("get_daily_leaderboard", { p_challenge_date: date });
      if (error) throw error;
      return (data ?? []) as LeaderboardRow[];
    },
  });
}

/** Authored questions the user hasn't seen yet (server-side anti-repetition, PRD §7.3). */
export async function fetchUnseenQuestions(category: Category, limit: number): Promise<Question[]> {
  const { data, error } = await supabase.rpc("get_next_questions", {
    p_category: category,
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []) as Question[];
}

/** Fire-and-forget: marks an authored question as shown so it isn't served again until the pool runs out. */
export function recordQuestionShown(questionId: string, correct: boolean) {
  supabase
    .rpc("record_question_shown", { p_question_id: questionId, p_correct: correct })
    .then(({ error }) => {
      if (error) console.warn("record_question_shown failed", error.message);
    });
}
