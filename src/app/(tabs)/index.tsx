import { useEffect } from "react";
import { View, Text, ScrollView, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";

import { Button } from "@/components/ui/Button";
import { colors } from "@/constants/theme";
import { effectiveStreak, useDailyChallenge, useProfile, useRefreshOnFocus } from "@/lib/queries";
import { formatChallengeDate, timeUntilReset, utcToday } from "@/lib/date";
import { scheduleStreakReminders } from "@/lib/notifications";

export default function HomeScreen() {
  const router = useRouter();
  const profile = useProfile();
  const daily = useDailyChallenge();
  useRefreshOnFocus(profile.refetch);
  useRefreshOnFocus(daily.refetch);

  const streak = effectiveStreak(profile.data);
  const result = daily.data?.result;
  const completed = Boolean(result);
  const ready = Boolean(daily.data?.challenge_id);
  const questionCount = daily.data?.questions?.length ?? 0;

  // Keep the week of streak reminders in sync whenever today's status is known.
  useEffect(() => {
    if (daily.isSuccess && profile.isSuccess) {
      scheduleStreakReminders({ completedToday: completed, streak }).catch(() => {});
    }
  }, [daily.isSuccess, profile.isSuccess, completed, streak]);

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
            <Ionicons name="flame" size={22} color={colors.rewardDark} />
            <Text className="text-reward-dark text-xl font-bold mt-1">{streak}</Text>
            <Text className="text-reward-dark text-xs">day streak</Text>
          </View>
          <View className="flex-1 bg-brand-light rounded-2xl p-4 items-center">
            <Ionicons name="sparkles" size={22} color={colors.brandDark} />
            <Text className="text-brand-dark text-xl font-bold mt-1">{profile.data?.total_xp ?? 0}</Text>
            <Text className="text-brand-dark text-xs">total XP</Text>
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
