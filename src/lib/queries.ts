import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { supabase } from "./supabase";
import { useUserId } from "./auth";
import { utcDaysAgo, utcToday } from "./date";
import type {
  Category,
  DailyChallenge,
  DailyResult,
  FreePlayResult,
  LeaderboardRow,
  MyStats,
  Profile,
  Question,
} from "./types";

export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  daily: (date: string) => ["daily", date] as const,
  leaderboard: (date: string) => ["leaderboard", date] as const,
  stats: (userId: string) => ["stats", userId] as const,
};

/**
 * Refetches when a tab regains focus. Tab screens stay mounted (and may be
 * frozen while hidden on native), so without this a screen can keep showing
 * data from before you played. Skips the first focus, which mount covers.
 */
export function useRefreshOnFocus(refetch: () => unknown) {
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      refetch();
    }, [refetch])
  );
}

/**
 * Streaks are stored as of the last completed day. It's still alive if that
 * was yesterday, or further back but within what banked freezes can cover.
 */
export function effectiveStreak(profile: Profile | undefined): number {
  if (!profile?.last_active_date) return 0;
  return profile.last_active_date >= utcDaysAgo(1 + (profile.streak_freezes ?? 0)) ? profile.streak_count : 0;
}

export function useProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.profile(userId),
    queryFn: async (): Promise<Profile> => {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "id, username, avatar_url, streak_count, longest_streak, last_active_date, total_xp, is_supporter, card_theme, streak_freezes"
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
    onSuccess: (_data, patch) => {
      // Show the change everywhere immediately, then confirm with the server.
      queryClient.setQueryData<Profile>(queryKeys.profile(userId), (old) => (old ? { ...old, ...patch } : old));
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats(userId) });
    },
  });
}

export const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,20}$/;

export type UsernameStatus = "unchanged" | "invalid" | "checking" | "available" | "taken" | "unknown";

/**
 * Live validation for the username editor: format first, then a debounced
 * server check. Uniqueness is case-insensitive ("Amir" and "amir" clash);
 * the database enforces the same rule, so this is only for instant feedback.
 */
export function useUsernameStatus(draft: string, current: string | undefined): UsernameStatus {
  const name = draft.trim();
  const [debounced, setDebounced] = useState(name);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(name), 350);
    return () => clearTimeout(t);
  }, [name]);

  const valid = USERNAME_PATTERN.test(name);
  const changed = name !== current;
  const check = useQuery({
    queryKey: ["username-available", debounced.toLowerCase()],
    enabled: valid && changed && debounced === name,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("is_username_available", { p_username: debounced });
      if (error) throw error;
      return data as boolean;
    },
  });

  if (!changed) return "unchanged";
  if (!valid) return "invalid";
  if (debounced !== name || check.isPending) return check.isError ? "unknown" : "checking";
  if (check.isError) return "unknown";
  return check.data ? "available" : "taken";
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
    onSuccess: (result) => {
      const date = utcToday();
      // Write the result straight into the cache so Home and Profile update
      // the moment the quiz ends, without waiting for a refetch.
      queryClient.setQueryData<DailyChallenge>(queryKeys.daily(date), (old) => (old ? { ...old, result } : old));
      queryClient.setQueryData<Profile>(queryKeys.profile(userId), (old) =>
        old
          ? {
              ...old,
              streak_count: result.streak ?? old.streak_count,
              longest_streak: Math.max(old.longest_streak, result.streak ?? 0),
              last_active_date: date,
              total_xp: result.total_xp ?? old.total_xp,
              streak_freezes: result.freezes ?? old.streak_freezes,
            }
          : old
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats(userId) });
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
    onSuccess: (result) => {
      queryClient.setQueryData<Profile>(queryKeys.profile(userId), (old) =>
        old ? { ...old, total_xp: result.total_xp } : old
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats(userId) });
    },
  });
}

export function useMyStats() {
  const userId = useUserId();
  return useQuery({
    queryKey: queryKeys.stats(userId),
    queryFn: async (): Promise<MyStats> => {
      const { data, error } = await supabase.rpc("get_my_stats");
      if (error) throw error;
      return data as MyStats;
    },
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

export type ReportReason = "wrong_answer" | "ambiguous" | "typo" | "too_easy" | "other";

/** Flags a question for review. Generated questions have no row, so the full question is snapshotted. */
export async function reportQuestion(question: Question, reason: ReportReason) {
  const { error } = await supabase.rpc("report_question", {
    p_question_id: question.id ?? null,
    p_snapshot: question,
    p_reason: reason,
    p_note: null,
  });
  if (error) throw error;
}
