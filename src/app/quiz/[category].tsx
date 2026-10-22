import { useRef, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import ConfettiCannon from "react-native-confetti-cannon";

import { QuizRunner } from "@/components/QuizRunner";
import { ShareSheet } from "@/components/ShareSheet";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { CARD_THEMES, categoryInfo, type CardThemeKey } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { loadFreePlayQuestions } from "@/lib/freePlay";
import { effectiveStreak, recordQuestionShown, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { useHasFullAccess, useIsSupporter } from "@/lib/supporter";
import type { AnswerRecord } from "@/lib/types";

export default function FreePlayScreen() {
  const { category: rawCategory } = useLocalSearchParams<{ category: string }>();
  const info = categoryInfo(rawCategory ?? "");
  const router = useRouter();
  const userId = useUserId();
  const profile = useProfile();
  const isSupporter = useIsSupporter();
  const hasFullAccess = useHasFullAccess();
  const submit = useSubmitFreePlay();
  const confettiRef = useRef<ConfettiCannon>(null);

  // Bumped by "Play again" to load a fresh round.
  const [round, setRound] = useState(0);
  const [finished, setFinished] = useState<{ answers: AnswerRecord[] } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const questions = useQuery({
    queryKey: ["free-play", info?.key, round],
    enabled: Boolean(info),
    staleTime: Infinity,
    gcTime: 0,
    queryFn: () => loadFreePlayQuestions(userId, info!.key),
  });

  if (!info) {
    return <MessageScreen title="Unknown category" actionLabel="Back" onAction={() => router.back()} />;
  }
  if (info.supporterOnly && !hasFullAccess) {
    return (
      <MessageScreen
        icon="star"
        title={`${info.title} is for Supporters`}
        body="Unlock it with a one-time Supporter purchase on your Profile."
        actionLabel="Go to Profile"
        onAction={() => router.replace("/profile")}
      />
    );
  }
  if (questions.isLoading) return <LoadingScreen label="Generating your round…" />;
  if (questions.isError || !questions.data) {
    return (
      <MessageScreen
        icon="cloud-offline"
        title="Couldn't load questions"
        body={(questions.error as Error | null)?.message}
        actionLabel="Try again"
        onAction={() => questions.refetch()}
      />
    );
  }
  if (questions.data.length === 0) {
    return (
      <MessageScreen
        icon="library"
        title="No questions yet"
        body="The question bank for this category is empty. Run the Supabase migrations to seed it."
        actionLabel="Back"
        onAction={() => router.back()}
      />
    );
  }

  if (finished) {
    const score = finished.answers.filter((a) => a.correct).length;
    const total = finished.answers.length;
    const streak = submit.data?.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <ResultSummary
          score={score}
          total={total}
          xpEarned={submit.data?.xp_earned ?? score * 10}
          streak={streak}
          answers={finished.answers.map((a) => a.correct)}
          subtitle={submit.isError ? "Couldn't save this round — XP wasn't added." : undefined}
          onShare={() => setShareOpen(true)}
          continueLabel="Play again"
          onContinue={() => {
            setFinished(null);
            submit.reset();
            setRound((r) => r + 1);
          }}
          secondaryAction={{ label: "Back to categories", onPress: () => router.back() }}
        />
        <ShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          isSupporter={isSupporter}
          theme={theme in CARD_THEMES ? theme : "classic"}
          data={{
            title: `${info.title} practice`,
            score,
            total,
            streak,
            answers: finished.answers.map((a) => a.correct),
            isSupporter,
          }}
        />
        <View pointerEvents="none" className="absolute inset-0">
          <ConfettiCannon ref={confettiRef} count={70} origin={{ x: 200, y: -20 }} autoStart={false} fadeOut />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <QuizRunner
      key={round}
      title={`${info.title} practice`}
      questions={questions.data}
      streak={effectiveStreak(profile.data)}
      onAnswer={(q, _optionId, correct) => {
        if (q.id) recordQuestionShown(q.id, correct);
      }}
      onFinish={(answers, elapsedSeconds) => {
        const score = answers.filter((a) => a.correct).length;
        setFinished({ answers });
        if (score >= Math.ceil(answers.length * 0.6)) {
          setTimeout(() => confettiRef.current?.start(), 300);
        }
        submit.mutate({
          category: info.key,
          score,
          total: answers.length,
          timeTakenSeconds: elapsedSeconds,
        });
      }}
      onClose={() => router.back()}
    />
  );
}
