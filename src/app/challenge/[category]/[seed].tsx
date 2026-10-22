import { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { QuizRunner } from "@/components/QuizRunner";
import { Button } from "@/components/ui/Button";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { MessageScreen } from "@/components/ui/ScreenState";
import { categoryInfo, useColors } from "@/constants/theme";
import { buildRound, isGeneratedCategory } from "@/lib/freePlay";
import { shareChallenge } from "@/lib/challenge";
import { recordAnswer } from "@/lib/mistakes";
import { track } from "@/lib/analytics";
import { useUserId } from "@/lib/auth";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import type { AnswerRecord } from "@/lib/types";

/** Opened from a "challenge a friend" link: replays the sender's exact round. */
export default function ChallengeScreen() {
  const params = useLocalSearchParams<{ category: string; seed: string; l?: string; s?: string; t?: string; n?: string }>();
  const router = useRouter();
  const colors = useColors();
  const userId = useUserId();
  const profile = useProfile();
  const submit = useSubmitFreePlay();
  const [phase, setPhase] = useState<"intro" | "playing" | "done">("intro");
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);

  const category = params.category ?? "";
  const level = Math.min(5, Math.max(1, Number(params.l) || 3));
  const theirScore = Number(params.s);
  const theirTotal = Number(params.t) || 5;
  const sender = (params.n ?? "A friend").slice(0, 20);
  const info = categoryInfo(category);
  const valid = info && isGeneratedCategory(category) && /^[a-z0-9]{1,16}$/.test(params.seed ?? "");

  useEffect(() => {
    if (valid) track("challenge_opened", { category });
  }, [valid, category]);

  if (!valid || !info) {
    return (
      <MessageScreen
        icon="link"
        title="This challenge link doesn't work"
        body="It may be from a newer version of Cognivo or was cut off when shared."
        actionLabel="Go home"
        onAction={() => router.replace("/")}
      />
    );
  }

  const questions = buildRound(category, params.seed!, level);
  const hasTheirScore = Number.isFinite(theirScore);

  if (phase === "done") {
    const score = answers.filter((a) => a.correct).length;
    const verdict = !hasTheirScore
      ? undefined
      : score > theirScore
        ? `You beat ${sender} (${score} vs ${theirScore})! 🏆`
        : score === theirScore
          ? `A tie with ${sender} — ${score} each. Rematch?`
          : `${sender} wins this one (${theirScore} vs ${score}). Send it back?`;
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <ResultSummary
          score={score}
          total={answers.length}
          xpEarned={submit.data?.xp_earned ?? score * 10}
          streak={submit.data?.streak ?? effectiveStreak(profile.data)}
          answers={answers.map((a) => a.correct)}
          subtitle={verdict}
          onShare={() =>
            shareChallenge({
              category,
              seed: params.seed!,
              level,
              score,
              total: answers.length,
              name: profile.data?.username ?? "A friend",
              title: info.title,
            }).catch(() => {})
          }
          continueLabel="Done"
          onContinue={() => router.replace("/")}
        />
      </SafeAreaView>
    );
  }

  if (phase === "playing") {
    return (
      <QuizRunner
        title={`Challenge · ${info.title}`}
        questions={questions}
        streak={effectiveStreak(profile.data)}
        onAnswer={(q, _o, correct) => recordAnswer(userId, q, correct).catch(() => {})}
        onFinish={(result, elapsedSeconds) => {
          const score = result.filter((a) => a.correct).length;
          setAnswers(result);
          setPhase("done");
          submit.mutate({ category, score, total: result.length, timeTakenSeconds: elapsedSeconds });
          track("challenge_complete", { category, score, their_score: hasTheirScore ? theirScore : null });
        }}
        onClose={() => router.replace("/")}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 px-6">
        <Pressable onPress={() => router.replace("/")} hitSlop={12} className="mt-2" accessibilityLabel="Close">
          <Ionicons name="close" size={26} color={colors.ink} />
        </Pressable>
        <View className="flex-1 items-center justify-center">
          <View className="w-20 h-20 rounded-full bg-reward-light items-center justify-center mb-5">
            <Ionicons name="trophy" size={36} color={colors.rewardInk} />
          </View>
          <Text className="text-ink text-2xl font-bold text-center mb-2">
            {sender} challenged you!
          </Text>
          <Text className="text-ink/60 text-center leading-5 mb-6">
            {hasTheirScore
              ? `They scored ${theirScore}/${theirTotal} on these ${questions.length} ${info.title.toLowerCase()} questions (level ${level}). Same questions, your turn.`
              : `${questions.length} ${info.title.toLowerCase()} questions at level ${level}.`}
          </Text>
          <View className="w-full">
            <Button
              label="Accept challenge"
              onPress={() => setPhase("playing")}
              icon={<Ionicons name="flash" size={18} color="#FFFFFF" />}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
