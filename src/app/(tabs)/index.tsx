import { useEffect } from "react";
import { View, Text, ScrollView, RefreshControl, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";

import { Button } from "@/components/ui/Button";
import { useColors } from "@/constants/theme";
import { effectiveStreak, useDailyChallenge, useMyStats, useProfile, useRefreshOnFocus } from "@/lib/queries";
import { formatChallengeDate, timeUntilReset, utcToday } from "@/lib/date";
import { scheduleStreakReminders } from "@/lib/notifications";

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const profile = useProfile();
  const daily = useDailyChallenge();
  const stats = useMyStats();
  useRefreshOnFocus(profile.refetch);
  useRefreshOnFocus(daily.refetch);
  useRefreshOnFocus(stats.refetch);

  const streak = effectiveStreak(profile.data);
  const freezes = profile.data?.streak_freezes ?? 0;
  const minutesThisMonth = Math.round((stats.data?.seconds_this_month ?? 0) / 60);
  const weekDays = stats.data?.this_week.days_active ?? 0;
  const result = daily.data?.result;
  const completed = Boolean(result);
  const ready = Boolean(daily.data?.challenge_id);
  const questionCount = daily.data?.questions?.length ?? 0;

  // Keep the week of streak reminders in sync whenever today's status is known.
  useEffect(() => {
    if (daily.isSuccess && profile.isSuccess) {
      scheduleStreakReminders({ completedToday: completed, streak, freezes }).catch(() => {});
    }
  }, [daily.isSuccess, profile.isSuccess, completed, streak, freezes]);

  const refreshing = profile.isRefetching || daily.isRefetching;

  let challengeText: string;
  if (daily.isLoading) challengeText = "Loading today's set…";
  else if (completed && result) challengeText = `Done — ${result.score}/${result.total}. Next one in ${timeUntilReset()}.`;
  else if (ready) challengeText = `${questionCount} quick questions, mixed categories`;
  else challengeText = "Today's challenge is still being prepared — check back shortly.";

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView
        contentContainerClassName="px-5 pt-6 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              profile.refetch();
              daily.refetch();
            }}
          />
        }
      >
        <Text className="text-ink text-2xl font-bold mb-1">
          Hey {profile.data?.username ?? "there"} 👋
        </Text>
        <Text className="text-ink/60 text-sm mb-6">
          Swap a scroll for something that actually counts.
        </Text>

        <View className="flex-row gap-3 mb-6">
          <View className="flex-1 bg-reward-light rounded-2xl p-4 items-center">
            <Ionicons name="flame" size={22} color={colors.rewardInk} />
            <Text className="text-reward-ink text-xl font-bold mt-1">{streak}</Text>
            <Text className="text-reward-ink text-xs">day streak</Text>
            {freezes > 0 && (
              <Text
                className="text-reward-ink text-[10px] font-semibold mt-1"
                accessibilityLabel={`${freezes} streak freeze${freezes > 1 ? "s" : ""} banked`}
              >
                🧊 ×{freezes} freeze{freezes > 1 ? "s" : ""}
              </Text>
            )}
          </View>
          <View className="flex-1 bg-brand-light rounded-2xl p-4 items-center">
            <Ionicons name="sparkles" size={22} color={colors.brandInk} />
            <Text className="text-brand-ink text-xl font-bold mt-1">{profile.data?.total_xp ?? 0}</Text>
            <Text className="text-brand-ink text-xs">total XP</Text>
          </View>
        </View>

        <MotiView
          from={{ opacity: 0, translateY: 12 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={{ type: "timing", duration: 300 }}
          className="bg-brand rounded-3xl p-6 border-b-4 border-brand-dark"
        >
          <Text className="text-white/80 text-xs font-semibold uppercase tracking-wide mb-1">
            Today&apos;s challenge · {formatChallengeDate(utcToday())}
          </Text>
          <Text className="text-white text-lg font-semibold mb-4">{challengeText}</Text>
          {daily.isError ? (
            <Button label="Retry" variant="secondary" onPress={() => daily.refetch()} />
          ) : (
            <Button
              label={completed ? "View result" : ready ? "Start challenge" : "Check again"}
              variant="secondary"
              disabled={daily.isLoading}
              onPress={() => (ready ? router.navigate("/quiz/daily") : daily.refetch())}
              icon={
                <Ionicons name={completed ? "stats-chart" : "play"} size={18} color={colors.ink} />
              }
            />
          )}
          {!completed && streak > 0 && ready && (
            <Text className="text-white/80 text-xs text-center mt-3">
              Finish it to keep your {streak}-day streak alive 🔥
            </Text>
          )}
        </MotiView>

        <Pressable
          onPress={() => router.push("/stats")}
          accessibilityRole="button"
          accessibilityLabel={`${minutesThisMonth} minutes trained this month. Open your brain stats.`}
          className="flex-row items-center gap-3 bg-surface-card rounded-2xl p-4 mt-6 border border-surface-border"
        >
          <View className="w-11 h-11 rounded-xl bg-brand-light items-center justify-center">
            <Ionicons name="pulse" size={22} color={colors.brandInk} />
          </View>
          <View className="flex-1">
            <Text className="text-ink font-semibold">
              {minutesThisMonth} min trained this month
            </Text>
            <Text className="text-ink/60 text-xs mt-0.5">
              {minutesThisMonth > 0
                ? `Time you didn't spend scrolling · active ${weekDays}/7 days this week`
                : "Every session counts toward time not spent scrolling"}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>

        <Text className="text-ink text-base font-semibold mt-8 mb-3">Or practice freely</Text>
        <Button
          label="Browse categories"
          variant="secondary"
          onPress={() => router.push("/play")}
          icon={<Ionicons name="grid-outline" size={18} color={colors.ink} />}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
