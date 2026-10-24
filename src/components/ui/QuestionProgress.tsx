import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/constants/theme";

type QuestionProgressProps = {
  currentIndex: number; // 0-based
  total: number;
  streak?: number;
  xp?: number;
};

export function QuestionProgress({ currentIndex, total, streak, xp }: QuestionProgressProps) {
  const colors = useColors();
  return (
    <View className="mb-4">
      <View className="flex-row gap-1.5 mb-3">
        {Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            className={`h-2 flex-1 rounded-full ${i <= currentIndex ? "bg-brand" : "bg-surface-border"}`}
          />
        ))}
      </View>

      {(streak !== undefined || xp !== undefined) && (
        <View className="flex-row gap-2">
          {streak !== undefined && (
            <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-3 py-1">
              <Ionicons name="flame" size={14} color={colors.rewardInk} />
              <Text className="text-reward-ink text-xs font-semibold">{streak} day streak</Text>
            </View>
          )}
          {xp !== undefined && (
            <View className="bg-brand-light rounded-full px-3 py-1">
              <Text className="text-brand-ink text-xs font-semibold">+{xp} XP</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}