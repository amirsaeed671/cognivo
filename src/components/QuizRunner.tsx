import { useEffect, useRef, useState } from "react";
import { View, ScrollView, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { QuestionCard } from "@/components/ui/QuestionCard";
import { AnswerOption, type OptionState } from "@/components/ui/AnswerOption";
import { Button } from "@/components/ui/Button";
import { VisualCellView, VisualSequence } from "@/components/VisualCellView";
import { colors } from "@/constants/theme";
import type { AnswerRecord, Question } from "@/lib/types";

type QuizRunnerProps = {
  title: string;
  questions: Question[];
  streak?: number;
  onAnswer?: (question: Question, optionId: string, correct: boolean) => void;
  onFinish: (answers: AnswerRecord[], elapsedSeconds: number) => void;
  onClose: () => void;
};

/**
 * The core question → answer → reveal → continue loop, shared by the daily
 * challenge and free play. Knows nothing about scoring persistence; it just
 * reports each answer and the full answer list when done.
 */
export function QuizRunner({ title, questions, streak, onAnswer, onFinish, onClose }: QuizRunnerProps) {
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);

  const current = questions[index];
  const revealed = selectedId !== null;
  const score = answers.filter((a) => a.correct).length;
  const isLast = index + 1 >= questions.length;

  const getOptionState = (optionId: string): OptionState => {
    if (!revealed) return "idle";
    if (optionId === current.correct_option_id) {
      return optionId === selectedId ? "correct" : "reveal-correct";
    }
    return optionId === selectedId ? "incorrect" : "idle";
  };

  const handleSelect = (optionId: string) => {
    if (revealed) return;
    const correct = optionId === current.correct_option_id;
    setSelectedId(optionId);
    setAnswers((prev) => [...prev, { questionIndex: index, optionId, correct }]);
    Haptics.notificationAsync(
      correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error
    );
    onAnswer?.(current, optionId, correct);
  };

  const handleNext = () => {
    if (isLast) {
      onFinish(answers, Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
      return;
    }
    setIndex((i) => i + 1);
    setSelectedId(null);
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top", "bottom"]}>
      <View className="flex-row items-center px-4 pt-2 pb-1">
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Quit">
          <Ionicons name="close" size={26} color={colors.ink} />
        </Pressable>
        <Text className="flex-1 text-center text-ink font-semibold">{title}</Text>
        <Text className="text-ink/60 text-sm font-semibold w-10 text-right">
          {index + 1}/{questions.length}
        </Text>
      </View>

      <ScrollView contentContainerClassName="px-4 pt-3 pb-8">
        <QuestionCard
          key={index}
          prompt={current.prompt}
          currentIndex={index}
          total={questions.length}
          streak={streak}
          xp={score * 10}
        >
          {current.visual ? <VisualSequence cells={current.visual.sequence} /> : null}
        </QuestionCard>

        <View className="gap-3 mt-5" key={`options-${index}`}>
          {current.options.map((option, i) => (
            <AnswerOption
              key={option.id}
              index={i}
              text={option.text}
              state={getOptionState(option.id)}
              disabled={revealed}
              onPress={() => handleSelect(option.id)}
              visual={current.visual ? <VisualCellView cell={current.visual.options[i]} size={48} /> : undefined}
            />
          ))}
        </View>

        {revealed && current.explanation ? (
          <View className="mt-5 bg-white rounded-2xl p-4 border border-surface-border">
            <Text className="text-ink font-semibold mb-1">
              {selectedId === current.correct_option_id ? "Correct! 🎉" : "Not quite"}
            </Text>
            <Text className="text-ink/70 text-sm leading-5">{current.explanation}</Text>
          </View>
        ) : null}
      </ScrollView>

      {revealed && (
        <View className="px-4 pb-4">
          <Button label={isLast ? "See results" : "Continue"} onPress={handleNext} />
        </View>
      )}
    </SafeAreaView>
  );
}
