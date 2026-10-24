import type { ReactNode } from "react";
import { View, Text, ScrollView, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";
import { useQuery } from "@tanstack/react-query";

import { CATEGORIES, MODES, useColors, type CategoryInfo } from "@/constants/theme";
import { useHasFullAccess } from "@/lib/supporter";
import { useUserId } from "@/lib/auth";
import { getMistakeCounts } from "@/lib/mistakes";
import { getLevel } from "@/lib/adaptive";
import { isGeneratedCategory } from "@/lib/freePlay";
import { useRefreshOnFocus } from "@/lib/queries";

const GAME_ROUTES: Record<string, Href> = {
  math_sprint: "/games/sprint",
  memory: "/games/memory",
};

export default function PlayScreen() {
  const colors = useColors();
  const router = useRouter();
  const userId = useUserId();
  const hasFullAccess = useHasFullAccess();

  const mistakes = useQuery({
    queryKey: ["mistake-counts", userId],
    queryFn: () => getMistakeCounts(userId),
  });
  const levels = useQuery({
    queryKey: ["levels", userId],
    queryFn: async () =>
      Object.fromEntries(
        await Promise.all(
          CATEGORIES.filter((c) => isGeneratedCategory(c.key)).map(
            async (c) => [c.key, await getLevel(userId, c.key)] as const
          )
        )
      ) as Record<string, number>,
  });
  useRefreshOnFocus(mistakes.refetch);
  useRefreshOnFocus(levels.refetch);

  const review = MODES.find((m) => m.key === "review")!;
  const games = MODES.filter((m) => m.key in GAME_ROUTES);
  const due = mistakes.data?.due ?? 0;
  const saved = mistakes.data?.saved ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView contentContainerClassName="px-5 pt-6 pb-10">
        <Text className="text-ink text-2xl font-bold mb-1">Free play</Text>
        <Text className="text-ink/60 text-sm mb-5">
          Five questions per round. Your level adapts: score 80%+ to level up.
        </Text>

        {saved > 0 && (
          <View className="mb-5">
            <ModeRow
              item={review}
              index={0}
              onPress={() => router.push({ pathname: "/quiz/[category]", params: { category: "review" } })}
              right={
                <View className={`rounded-full px-2.5 py-1 ${due > 0 ? "bg-incorrect" : "bg-surface-border"}`}>
                  <Text className={`text-xs font-bold ${due > 0 ? "text-white" : "text-ink/60"}`}>
                    {due > 0 ? `${due} due` : "none due"}
                  </Text>
                </View>
              }
            />
          </View>
        )}

        <View className="gap-3">
          {CATEGORIES.map((category, i) => {
            const locked = category.supporterOnly && !hasFullAccess;
            const level = levels.data?.[category.key];
            return (
              <ModeRow
                key={category.key}
                item={category}
                index={i + 1}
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
                right={
                  locked ? (
                    <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-2.5 py-1">
                      <Ionicons name="star" size={12} color={colors.rewardInk} />
                      <Text className="text-reward-ink text-xs font-semibold">Supporter</Text>
                    </View>
                  ) : level ? (
                    <View className="bg-brand-light rounded-full px-2.5 py-1" accessibilityLabel={`Level ${level}`}>
                      <Text className="text-brand-ink text-xs font-bold">Lv {level}</Text>
                    </View>
                  ) : undefined
                }
              />
            );
          })}
        </View>

        <Text className="text-ink text-lg font-bold mt-8 mb-1">Brain games</Text>
        <Text className="text-ink/60 text-sm mb-4">Quick drills for speed and working memory.</Text>
        <View className="gap-3">
          {games.map((game, i) => (
            <ModeRow
              key={game.key}
              item={game}
              index={CATEGORIES.length + i + 1}
              onPress={() => router.push(GAME_ROUTES[game.key])}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ModeRow({
  item,
  index,
  onPress,
  right,
}: {
  item: CategoryInfo;
  index: number;
  onPress: () => void;
  right?: ReactNode;
}) {
  const colors = useColors();
  return (
    <MotiView
      from={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ type: "timing", duration: 250, delay: index * 50 }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${item.blurb}`}
        className="flex-row items-center gap-4 bg-surface-card rounded-2xl p-4 border-2 border-b-4 border-surface-border"
      >
        <View className="w-12 h-12 rounded-xl bg-brand-light items-center justify-center">
          <Ionicons name={item.icon} size={24} color={colors.brandInk} />
        </View>
        <View className="flex-1">
          <Text className="text-ink text-base font-semibold">{item.title}</Text>
          <Text className="text-ink/60 text-xs mt-0.5">{item.blurb}</Text>
        </View>
        {right ?? <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
      </Pressable>
    </MotiView>
  );
}
