import { View, Text } from "react-native";
import { MotiView } from "moti";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "./Button";

type ResultSummaryProps = {
  score: number;
  total: number;
  xpEarned: number;
  streak: number;
  onShare: () => void;
  onContinue: () => void;
};

export function ResultSummary({ score, total, xpEarned, streak, onShare, onContinue }: ResultSummaryProps) {
  const pct = Math.round((score / total) * 100);

  return (
    <View className="flex-1 items-center justify-center px-6 py-8">
      <MotiView
        from={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 8 }}
        className="w-28 h-28 rounded-full bg-brand items-center justify-center mb-6 border-4 border-brand-dark"
      >
        <Text className="text-white text-3xl font-bold">{pct}%</Text>
      </MotiView>

      <Text className="text-ink text-xl font-semibold mb-1">
        {score} out of {total} correct
      </Text>
      <Text className="text-ink/60 text-sm mb-6 text-center">
        Nice work — see you tomorrow for the next one.
      </Text>

      <View className="flex-row gap-3 mb-10">
        <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-4 py-2">
          <Ionicons name="flame" size={16} color="#8A5A00" />
          <Text className="text-reward-dark font-semibold text-sm">{streak} day streak</Text>
        </View>
        <View className="bg-brand-light rounded-full px-4 py-2">
          <Text className="text-brand-dark font-semibold text-sm">+{xpEarned} XP</Text>
        </View>
      </View>

      <View className="w-full gap-3">
        <Button
          label="Share result"
          onPress={onShare}
          variant="secondary"
          icon={<Ionicons name="share-outline" size={18} color="#1A1B25" />}
        />
        <Button label="Continue" onPress={onContinue} variant="primary" />
      </View>
    </View>
  );
}