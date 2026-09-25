import { View, Text } from "react-native";
import { QuestionProgress } from "./QuestionProgress";

type QuestionCardProps = {
  prompt: string;
  currentIndex: number;
  total: number;
  streak?: number;
  xp?: number;
};

export function QuestionCard({ prompt, currentIndex, total, streak, xp }: QuestionCardProps) {
  return (
    <View className="bg-white rounded-2xl p-5 border border-surface-border">
      <QuestionProgress currentIndex={currentIndex} total={total} streak={streak} xp={xp} />
      <Text className="text-ink text-lg font-medium leading-6">{prompt}</Text>
    </View>
  );
}