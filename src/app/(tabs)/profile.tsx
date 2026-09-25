import { View, Text, SafeAreaView, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../../components/ui/Button";

// Placeholder — replace with the signed-in user's row from `profiles` once
// Supabase auth is wired up.
const MOCK_PROFILE = {
  username: "you",
  streak: 7,
  longestStreak: 14,
  totalXp: 240,
  isSupporter: false,
};

export default function ProfileScreen() {
  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10">
        <View className="items-center mb-6">
          <View className="w-20 h-20 rounded-full bg-brand-light items-center justify-center mb-3">
            <Ionicons name="person" size={32} color="#4A3AA8" />
          </View>
          <Text className="text-ink text-xl font-bold">{MOCK_PROFILE.username}</Text>
          {MOCK_PROFILE.isSupporter && (
            <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-3 py-1 mt-2">
              <Ionicons name="star" size={14} color="#8A5A00" />
              <Text className="text-reward-dark text-xs font-semibold">Supporter</Text>
            </View>
          )}
        </View>

        <View className="flex-row gap-3 mb-6">
          <View className="flex-1 bg-white rounded-2xl p-4 items-center border border-surface-border">
            <Text className="text-ink text-xl font-bold">{MOCK_PROFILE.streak}</Text>
            <Text className="text-ink/60 text-xs mt-0.5">current streak</Text>
          </View>
          <View className="flex-1 bg-white rounded-2xl p-4 items-center border border-surface-border">
            <Text className="text-ink text-xl font-bold">{MOCK_PROFILE.longestStreak}</Text>
            <Text className="text-ink/60 text-xs mt-0.5">longest streak</Text>
          </View>
          <View className="flex-1 bg-white rounded-2xl p-4 items-center border border-surface-border">
            <Text className="text-ink text-xl font-bold">{MOCK_PROFILE.totalXp}</Text>
            <Text className="text-ink/60 text-xs mt-0.5">total XP</Text>
          </View>
        </View>

        {!MOCK_PROFILE.isSupporter && (
          <View className="bg-brand-light rounded-2xl p-5 mb-6">
            <Text className="text-brand-dark font-semibold mb-1">Become a Supporter</Text>
            <Text className="text-brand-dark/70 text-sm mb-4">
              Unlock extra categories and cosmetic themes with a one-time purchase.
            </Text>
            <Button
              label="Unlock Supporter"
              variant="primary"
              onPress={() => {
                // wire up react-native-purchases (RevenueCat) here — see setup guide Section 7
              }}
              icon={<Ionicons name="star" size={18} color="#FFFFFF" />}
            />
          </View>
        )}

        <Button
          label="Sign out"
          variant="secondary"
          onPress={() => {
            // supabase.auth.signOut() once auth is wired up
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
