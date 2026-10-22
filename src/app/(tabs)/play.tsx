import { View, Text, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";

import { CATEGORIES, colors } from "@/constants/theme";
import { useHasFullAccess } from "@/lib/supporter";

export default function PlayScreen() {
  const router = useRouter();
  const hasFullAccess = useHasFullAccess();

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10">
        <Text className="text-ink text-2xl font-bold mb-1">Free play</Text>
        <Text className="text-ink/60 text-sm mb-6">
          Pick a category. Five questions per round, getting harder as you go.
        </Text>

        <View className="gap-3">
          {CATEGORIES.map((category, i) => {
            const locked = category.supporterOnly && !hasFullAccess;
            return (
              <MotiView
                key={category.key}
                from={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition={{ type: "timing", duration: 250, delay: i * 60 }}
              >
                <Pressable
                  onPress={() => {
                    if (locked) {
                      Alert.alert(
                        `${category.title} is a Supporter category`,
                        "Unlock it (plus card themes and a badge) with a one-time Supporter purchase.",
                        [
                          { text: "Not now", style: "cancel" },
                          { text: "See Supporter", onPress: () => router.push("/profile") },
                        ]
                      );
                      return;
                    }
                    router.push({ pathname: "/quiz/[category]", params: { category: category.key } });
                  }}
                  className="flex-row items-center gap-4 bg-white rounded-2xl p-4 border-2 border-b-4 border-surface-border"
                >
                  <View className="w-12 h-12 rounded-xl bg-brand-light items-center justify-center">
                    <Ionicons name={category.icon} size={24} color={colors.brandDark} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-ink text-base font-semibold">{category.title}</Text>
                    <Text className="text-ink/60 text-xs mt-0.5">{category.blurb}</Text>
                  </View>
                  {locked ? (
                    <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-2.5 py-1">
                      <Ionicons name="star" size={12} color={colors.rewardDark} />
                      <Text className="text-reward-dark text-xs font-semibold">Supporter</Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color={colors.muted} />
                  )}
                </Pressable>
              </MotiView>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
