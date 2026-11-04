"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { QuizRunner } from "@/components/QuizRunner";
import { ShareSheet } from "@/components/ShareSheet";
import { fireConfetti } from "@/components/confetti";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Screen } from "@/components/ui/Screen";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { CARD_THEMES, type CardThemeKey } from "@/constants/theme";
import {
  effectiveStreak,
  useDailyChallenge,
  useProfile,
  useStartDailyChallenge,
  useSubmitDailyChallenge,
} from "@/lib/queries";
import { formatChallengeDate } from "@/lib/date";
import { track } from "@/lib/analytics";
import { recordAnswer } from "@/lib/mistakes";
import { useUserId } from "@/lib/auth";
import { useGoBack } from "@/lib/navigation";
import { storage } from "@/lib/storage";
import { useIsSupporter } from "@/lib/supporter";
import type { AnswerRecord, DailyResult } from "@/lib/types";

const answersKey = (date: string) => `daily-answers:${date}`;

export default function DailyChallengeScreen() {
  const router = useRouter();
  const goBack = useGoBack("/");
  const userId = useUserId();
  const daily = useDailyChallenge();
  const profile = useProfile();
  const isSupporter = useIsSupporter();
  const startChallenge = useStartDailyChallenge();
  const submit = useSubmitDailyChallenge();

  const [pendingAnswers, setPendingAnswers] = useState<AnswerRecord[] | null>(null);
  const [freshResult, setFreshResult] = useState<DailyResult | null>(null);
  const [answerGrid, setAnswerGrid] = useState<boolean[]>([]);
  const [shareOpen, setShareOpen] = useState(false);

  const challenge = daily.data;
  const questions = challenge?.questions ?? [];
  const result = freshResult ?? challenge?.result ?? null;
  const date = challenge?.challenge_date ?? "";

  // Start the server-side clock once, when an unplayed challenge is opened.
  const started = useRef(false);
  useEffect(() => {
    if (challenge?.challenge_id && !challenge.result && !started.current) {
      started.current = true;
      startChallenge.mutate(challenge.challenge_id);
      track("daily_start");
    }
  }, [challenge, startChallenge]);

  // Restore the emoji grid for a challenge finished in an earlier session.
  useEffect(() => {
    if (!date || freshResult) return;
    storage
      .getItem(answersKey(date))
      .then((raw) => raw && setAnswerGrid(JSON.parse(raw)))
      .catch(() => {});
  }, [date, freshResult]);

  const submitAnswers = (answers: AnswerRecord[]) => {
    if (!challenge?.challenge_id) return;
    setPendingAnswers(answers);
    const grid = answers.map((a) => a.correct);
    setAnswerGrid(grid);
    storage.setItem(answersKey(challenge.challenge_date), JSON.stringify(grid)).catch(() => {});

    submit.mutate(
      {
        challengeId: challenge.challenge_id,
        answers: answers.map((a) => ({ question_id: questions[a.questionIndex].id, option_id: a.optionId })),
      },
      {
        onSuccess: (res) => {
          setFreshResult(res);
          track("daily_complete", { score: res.score, total: res.total, freezes_used: res.freezes_used ?? 0 });
          if (res.score >= Math.ceil(res.total * 0.6)) setTimeout(() => fireConfetti(90), 300);
        },
      }
    );
  };

  if (daily.isLoading) return <LoadingScreen label="Fetching today's challenge…" />;

  if (daily.isError) {
    return (
      <MessageScreen
        icon="cloud-offline"
        title="Couldn't load the challenge"
        body={(daily.error as Error).message}
        actionLabel="Try again"
        onAction={() => daily.refetch()}
        secondaryLabel="Back"
        onSecondary={goBack}
      />
    );
  }

  if (!challenge?.challenge_id || questions.length === 0) {
    return (
      <MessageScreen
        icon="hourglass"
        title="Not ready yet"
        body="Today's challenge is still being prepared. Try free play in the meantime!"
        actionLabel="Check again"
        onAction={() => daily.refetch()}
        secondaryLabel="Back"
        onSecondary={goBack}
      />
    );
  }

  if (result) {
    const streak = result.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    return (
      <Screen>
        <ResultSummary
          score={result.score}
          total={result.total}
          xpEarned={result.xp_earned ?? result.score * 10}
          streak={streak}
          percentile={result.percentile}
          rank={result.rank}
          timeTakenSeconds={result.time_taken_seconds}
          answers={answerGrid}
          subtitle={
            freshResult
              ? freshResult.freezes_used
                ? `🧊 ${freshResult.freezes_used === 1 ? "A streak freeze" : `${freshResult.freezes_used} streak freezes`} covered your missed day${freshResult.freezes_used > 1 ? "s" : ""} — streak saved!`
                : undefined
              : "You've already played today. New challenge at midnight UTC."
          }
          onShare={() => setShareOpen(true)}
          continueLabel="Done"
          onContinue={() => router.replace("/")}
          secondaryActions={[{ label: "See leaderboard", onPress: () => router.replace("/leaderboard") }]}
        />
        <ShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          isSupporter={isSupporter}
          theme={theme in CARD_THEMES ? theme : "classic"}
          data={{
            title: `Daily Challenge · ${formatChallengeDate(challenge.challenge_date)}`,
            score: result.score,
            total: result.total,
            streak,
            percentile: result.percentile,
            answers: answerGrid,
            isSupporter,
          }}
        />
      </Screen>
    );
  }

  if (pendingAnswers) {
    if (submit.isError) {
      return (
        <MessageScreen
          icon="cloud-offline"
          title="Couldn't submit your answers"
          body={(submit.error as Error).message}
          actionLabel="Try again"
          onAction={() => submitAnswers(pendingAnswers)}
        />
      );
    }
    return <LoadingScreen label="Scoring your answers…" />;
  }

  return (
    <QuizRunner
      title="Daily Challenge"
      questions={questions}
      streak={effectiveStreak(profile.data)}
      onAnswer={(q, _optionId, correct) => recordAnswer(userId, q, correct)}
      onFinish={(answers) => submitAnswers(answers)}
      onClose={goBack}
    />
  );
}
