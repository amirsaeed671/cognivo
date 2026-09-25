import { View, Text, SafeAreaView, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type LeaderboardRow = {
  rank: number;
  username: string;
  score: number;
  timeTakenSeconds: number;
};

// Placeholder — replace with a call to the `get_daily_leaderboard` RPC
// (see database-schema.sql) once Supabase is wired up:
//   const { data } = await supabase.rpc('get_daily_leaderboard', { p_challenge_date: today });
const MOCK_LEADERBOARD: LeaderboardRow[] = [
  { rank: 1, username: "priya_k", score: 6, timeTakenSeconds: 42 },
  { rank: 2, username: "sam.codes", score: 6, timeTakenSeconds: 58 },
  { rank: 3, username: "ahmed99", score: 5, timeTakenSeconds: 33 },
  { rank: 4, username: "maria_t", score: 5, timeTakenSeconds: 51 },
  { rank: 5, username: "you", score: 4, timeTakenSeconds: 47 },
];

const MEDAL_COLORS: Record<number, string> = { 1: "#FFB100", 2: "#B0B4C1", 3: "#C97D3A" };

export default function LeaderboardScreen() {
  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="px-5 pt-6 pb-3">
        <Text className="text-ink text-2xl font-bold mb-1">Today's leaderboard</Text>
        <Text className="text-ink/60 text-sm">Resets daily at midnight UTC</Text>
      </View>

      <FlatList
        data={MOCK_LEADERBOARD}
        keyExtractor={(item) => String(item.rank)}
        contentContainerClassName="px-5 pb-10 gap-2"
        renderItem={({ item }) => (
          <View
            className={`flex-row items-center gap-3 bg-white rounded-2xl p-4 border ${
              item.username === "you" ? "border-brand" : "border-surface-border"
            }`}
          >
            <View className="w-8 items-center">
              {MEDAL_COLORS[item.rank] ? (
                <Ionicons name="medal" size={20} color={MEDAL_COLORS[item.rank]} />
              ) : (
                <Text className="text-ink/50 font-semibold">{item.rank}</Text>
              )}
            </View>
            <Text className="flex-1 text-ink font-medium">{item.username}</Text>
            <Text className="text-ink/60 text-xs mr-2">{item.timeTakenSeconds}s</Text>
            <Text className="text-brand-dark font-bold">{item.score}/6</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}