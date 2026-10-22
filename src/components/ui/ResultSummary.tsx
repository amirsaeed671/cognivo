import type { ReactNode } from "react";
import { View, Text } from "react-native";
import { MotiView } from "moti";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "./Button";
import { formatDuration } from "@/lib/date";
import { useColors } from "@/constants/theme";

type ResultSummaryProps = {
  score: number;
  total: number;
  xpEarned: number;
  streak: number;
  subtitle?: string;
  percentile?: number;
  rank?: number;
  timeTakenSeconds?: number | null;
  answers?: boolean[];
  onShare: () => void;
  onContinue: () => void;
  continueLabel?: string;
  secondaryActions?: { label: string; onPress: () => void; icon?: ReactNode }[];
};

function headline(pct: number): string {
  if (pct === 100) return "Flawless. Big brain energy 🧠";
  if (pct >= 80) return "Sharp work!";
  if (pct >= 60) return "Solid — your brain thanks you.";
  if (pct >= 40) return "Good workout. Tomorrow you'll crush it.";
  return "Every rep counts. Come back tomorrow!";
}

export function ResultSummary({
  score,
  total,
  xpEarned,
  streak,
  subtitle,
  percentile,
  rank,
  timeTakenSeconds,
  answers,
  onShare,
  onContinue,
  continueLabel = "Continue",
  secondaryActions = [],
}: ResultSummaryProps) {
  const colors = useColors();
  const pct = Math.round((score / Math.max(1, total)) * 100);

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
      <Text className="text-ink/60 text-sm mb-4 text-center">{subtitle ?? headline(pct)}</Text>

      {answers && answers.length > 0 && (
        <View className="flex-row gap-1.5 mb-5">
          {answers.map((correct, i) => (
            <View key={i} className={`w-6 h-6 rounded-md ${correct ? "bg-correct" : "bg-incorrect"}`} />
          ))}
        </View>
      )}

      <View className="flex-row flex-wrap justify-center gap-2 mb-8">
        <View className="flex-row items-center gap-1 bg-reward-light rounded-full px-4 py-2">
          <Ionicons name="flame" size={16} color={colors.rewardInk} />
          <Text className="text-reward-ink font-semibold text-sm">{streak} day streak</Text>
        </View>
        <View className="bg-brand-light rounded-full px-4 py-2">
          <Text className="text-brand-ink font-semibold text-sm">+{xpEarned} XP</Text>
        </View>
        {percentile !== undefined && (
          <View className="bg-surface-card border border-surface-border rounded-full px-4 py-2">
            <Text className="text-ink font-semibold text-sm">Beat {percentile}% of players</Text>
          </View>
        )}
        {rank !== undefined && (
          <View className="bg-surface-card border border-surface-border rounded-full px-4 py-2">
            <Text className="text-ink font-semibold text-sm">#{rank} today</Text>
          </View>
        )}
        {timeTakenSeconds != null && (
          <View className="bg-surface-card border border-surface-border rounded-full px-4 py-2">
            <Text className="text-ink font-semibold text-sm">⏱ {formatDuration(timeTakenSeconds)}</Text>
          </View>
        )}
      </View>

      <View className="w-full gap-3">
        <Button
          label="Share result"
          onPress={onShare}
          variant="secondary"
          icon={<Ionicons name="share-outline" size={18} color={colors.ink} />}
        />
        {secondaryActions.map((a) => (
          <Button key={a.label} label={a.label} onPress={a.onPress} variant="secondary" icon={a.icon} />
        ))}
        <Button label={continueLabel} onPress={onContinue} variant="primary" />
      </View>
    </View>
  );
}
