import { useMemo, useRef, useState } from "react";
import { View, ScrollView, SafeAreaView, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
// No bundled TS types for this package — typed loosely below.
// eslint-disable-next-line @typescript-eslint/no-var-requires
import ConfettiCannon from "react-native-confetti-cannon";

import { QuestionCard } from "@/components/ui/QuestionCard";
import { AnswerOption, type OptionState } from "@/components/ui/AnswerOption";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Button } from "../../components/ui/Button";
import { generateNumericalSeriesQuestion } from "@/generators/numericalSeries";
import { generateLogicalPatternQuestion } from "@/generators/logicalPatterns";

const QUESTIONS_PER_SESSION = 5;

export default function QuizScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const router = useRouter();
  const confettiRef = useRef<any>(null);

  // Demo data source: generates a fresh, non-repeating set of questions
  // client-side each time this screen mounts. Once Supabase is wired up,
  // swap this for a call to the `get_next_questions` RPC (see
  // database-schema.sql) so history-based anti-repetition is enforced
  // server-side instead of just per-session.
  const questions = useMemo(() => {
    const sessionSeed = Date.now();
    return Array.from({ length: QUESTIONS_PER_SESSION }, (_, i) => {
      const seed = `${sessionSeed}-${i}`;
      const difficulty = Math.min(5, 1 + Math.floor(i / 2));
      return category === "logical"
        ? generateLogicalPatternQuestion(seed, difficulty)
        : generateNumericalSeriesQuestion(seed, difficulty);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = questions[index];

  const getOptionState = (optionId: string): OptionState => {
    if (!revealed) {
      return optionId === selectedId ? "selected" : "idle";
    }
    if (optionId === current.correct_option_id) {
      return optionId === selectedId ? "correct" : "reveal-correct";
    }
    return optionId === selectedId ? "incorrect" : "idle";
  };

  const handleSelect = (optionId: string) => {
    if (revealed) return;
    setSelectedId(optionId);
    setRevealed(true);

    const isCorrect = optionId === current.correct_option_id;
    Haptics.notificationAsync(
      isCorrect ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error
    );
    if (isCorrect) setScore((s) => s + 1);
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      if (score >= Math.ceil(questions.length * 0.6)) {
        confettiRef.current?.start?.();
      }
      return;
    }
    setIndex((i) => i + 1);
    setSelectedId(null);
    setRevealed(false);
  };

  if (finished) {
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <ResultSummary
          score={score}
          total={questions.length}
          xpEarned={score * 10}
          streak={7} // placeholder — wire up to profiles.streak_count once Supabase is connected
          onShare={() => {
            // Wire up react-native-view-shot here to capture and share this screen.
          }}
          onContinue={() => router.back()}
        />
        <ConfettiCannon ref={confettiRef} count={80} origin={{ x: 200, y: 0 }} autoStart={false} fadeOut />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <ScrollView contentContainerClassName="px-4 pt-4 pb-8" keyboardShouldPersistTaps="handled">
        <QuestionCard
          prompt={current.prompt}
          currentIndex={index}
          total={questions.length}
          streak={7}
          xp={score * 10}
        />

        <View className="gap-3 mt-5">
          {current.options.map((option, i) => (
            <AnswerOption
              key={option.id}
              index={i}
              text={option.text}
              state={getOptionState(option.id)}
              disabled={revealed}
              onPress={() => handleSelect(option.id)}
            />
          ))}
        </View>

        {revealed && (
          <View className="mt-5 bg-white rounded-2xl p-4 border border-surface-border">
            <Text className="text-ink/70 text-sm leading-5">{current.explanation}</Text>
          </View>
        )}
      </ScrollView>

      {revealed && (
        <View className="px-4 pb-6">
          <Button
            label={index + 1 >= questions.length ? "See results" : "Continue"}
            onPress={handleNext}
          />
        </View>
      )}
    </SafeAreaView>
  );
}