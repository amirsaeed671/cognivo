import { View, Text, FlatList, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useColors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useDailyChallenge, useLeaderboard, useRefreshOnFocus } from "@/lib/queries";
import { formatDuration, timeUntilReset } from "@/lib/date";

const MEDAL_COLORS: Record<number, string> = { 1: "#FFB100", 2: "#B0B4C1", 3: "#C97D3A" };

export default function LeaderboardScreen() {
  const colors = useColors();
  const { userId } = useAuth();
  const leaderboard = useLeaderboard();
  const daily = useDailyChallenge();
  useRefreshOnFocus(leaderboard.refetch);
  const rows = leaderboard.data ?? [];
  const myResult = daily.data?.result;
  const iAmListed = rows.some((r) => r.user_id === userId);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <View className="px-5 pt-6 pb-3">
        <Text className="text-ink text-2xl font-bold mb-1">Today&apos;s top 100</Text>
        <Text className="text-ink/60 text-sm">Resets at midnight UTC · {timeUntilReset()} left</Text>
      </View>

      {myResult && !iAmListed && (
        <View className="mx-5 mb-3 flex-row items-center gap-3 bg-brand-light rounded-2xl p-4">
          <Text className="text-brand-ink font-bold">#{myResult.rank}</Text>
          <Text className="flex-1 text-brand-ink font-medium">Your result</Text>
          <Text className="text-brand-ink font-bold">
            {myResult.score}/{myResult.total}
          </Text>
        </View>
      )}

      {leaderboard.isLoading ? (
        <ActivityIndicator className="mt-10" color={colors.brand} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.user_id}
          contentContainerClassName="px-5 pb-10 gap-2"
          refreshControl={
            <RefreshControl refreshing={leaderboard.isRefetching} onRefresh={() => leaderboard.refetch()} />
          }
          ListEmptyComponent={
            <View className="items-center mt-16 px-6">
              <Ionicons name="trophy-outline" size={40} color={colors.muted} />
              <Text className="text-ink/60 text-center mt-3">
                {leaderboard.isError
                  ? "Couldn't load the leaderboard. Pull to retry."
                  : "Nobody has finished today's challenge yet. Be the first!"}
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const rank = index + 1;
            const isMe = item.user_id === userId;
            return (
              <View
                className={`flex-row items-center gap-3 bg-surface-card rounded-2xl p-4 border ${
                  isMe ? "border-brand border-2" : "border-surface-border"
                }`}
              >
                <View className="w-8 items-center">
                  {MEDAL_COLORS[rank] ? (
                    <Ionicons name="medal" size={20} color={MEDAL_COLORS[rank]} />
                  ) : (
                    <Text className="text-ink/50 font-semibold">{rank}</Text>
                  )}
                </View>
                <View className="flex-1 flex-row items-center gap-1.5">
                  <Text className="text-ink font-medium" numberOfLines={1}>
                    {item.username}
                    {isMe ? " (you)" : ""}
                  </Text>
                  {item.is_supporter && <Ionicons name="star" size={13} color={colors.reward} />}
                </View>
                <Text className="text-ink/60 text-xs mr-2">{formatDuration(item.time_taken_seconds)}</Text>
                <Text className="text-brand-ink font-bold">
                  {item.score}/{item.total_questions}
                </Text>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
