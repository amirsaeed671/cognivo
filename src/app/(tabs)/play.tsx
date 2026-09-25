import { View, Text, SafeAreaView, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";
import { Button } from "../../components/ui/Button";

// Placeholder — replace with a Supabase query against `profiles` and
// `user_progress` (has today's daily_challenge been completed?) once auth
// is wired up.
const MOCK_USER = { streak: 7, totalXp: 240, dailyCompleted: false };

export default function HomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10">
        <Text className="text-ink text-2xl font-bold mb-1">Good to see you 👋</Text>
        <Text className="text-ink/60 text-sm mb-6">Ready for today's challenge?</Text>

        <View className="flex-row gap-3 mb-6">
          <View className="flex-1 bg-reward-light rounded-2xl p-4 items-center">
            <Ionicons name="flame" size={22} color="#8A5A00" />
            <Text className="text-reward-dark text-xl font-bold mt-1">{MOCK_USER.streak}</Text>
            <Text className="text-reward-dark text-xs">day streak</Text>
          </View>
          <View className="flex-1 bg-brand-light rounded-2xl p-4 items-center">
            <Ionicons name="sparkles" size={22} color="#4A3AA8" />
            <Text className="text-brand-dark text-xl font-bold mt-1">{MOCK_USER.totalXp}</Text>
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
            Today's challenge
          </Text>
          <Text className="text-white text-lg font-semibold mb-4">
            {MOCK_USER.dailyCompleted
              ? "Completed — see you tomorrow!"
              : "6 quick questions, mixed categories"}
          </Text>
          <Button
            label={MOCK_USER.dailyCompleted ? "View result" : "Start challenge"}
            variant="secondary"
            onPress={() => router.push("/quiz/daily")}
            icon={<Ionicons name="play" size={18} color="#1A1B25" />}
          />
        </MotiView>

        <Text className="text-ink text-base font-semibold mt-8 mb-3">Or practice freely</Text>
        <Button
          label="Browse categories"
          variant="secondary"
          onPress={() => router.push("/(tabs)/play")}
          icon={<Ionicons name="grid-outline" size={18} color="#1A1B25" />}
        />
      </ScrollView>
    </SafeAreaView>
  );
}