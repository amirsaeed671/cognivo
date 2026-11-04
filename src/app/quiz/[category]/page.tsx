"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { QuizRunner } from "@/components/QuizRunner";
import { ShareSheet } from "@/components/ShareSheet";
import { fireConfetti } from "@/components/confetti";
import { useDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Screen } from "@/components/ui/Screen";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { CARD_THEMES, categoryInfo, colors, type CardThemeKey } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { isGeneratedCategory, loadFreePlayRound } from "@/lib/freePlay";
import { recordRound } from "@/lib/adaptive";
import { recordAnswer } from "@/lib/mistakes";
import { shareChallenge } from "@/lib/challenge";
import { track } from "@/lib/analytics";
import { useGoBack } from "@/lib/navigation";
import { effectiveStreak, recordQuestionShown, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { useHasFullAccess, useIsSupporter } from "@/lib/supporter";
import type { AnswerRecord } from "@/lib/types";

type Finished = { answers: AnswerRecord[]; levelNote?: string };

export default function FreePlayScreen() {
  const { category: rawCategory } = useParams<{ category: string }>();
  const info = categoryInfo(rawCategory ?? "");
  const router = useRouter();
  const goBack = useGoBack("/play");
  const dialog = useDialog();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const isSupporter = useIsSupporter();
  const hasFullAccess = useHasFullAccess();
  const submit = useSubmitFreePlay();

  // Bumped by "Play again" to load a fresh round.
  const [roundNumber, setRoundNumber] = useState(0);
  const [finished, setFinished] = useState<Finished | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const round = useQuery({
    queryKey: ["free-play", info?.key, roundNumber],
    enabled: Boolean(info),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: () => loadFreePlayRound(userId, info!.key),
  });

  if (!info) {
    return <MessageScreen title="Unknown category" actionLabel="Back" onAction={goBack} />;
  }
  const isReview = info.key === "review";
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
  if (round.isLoading) return <LoadingScreen label="Generating your round…" />;
  if (round.isError || !round.data) {
    return (
      <MessageScreen
        icon="cloud-offline"
        title="Couldn't load questions"
        body={(round.error as Error | null)?.message}
        actionLabel="Try again"
        onAction={() => round.refetch()}
      />
    );
  }
  if (round.data.questions.length === 0) {
    return isReview ? (
      <MessageScreen
        icon="checkmark-done-circle"
        title="Nothing to review"
        body="No missed questions are due right now. Wrong answers come back here after a day, then 3 days, then a week — until they stick."
        actionLabel="Back"
        onAction={goBack}
      />
    ) : (
      <MessageScreen
        icon="library"
        title="No questions yet"
        body="The question bank for this category is empty. Run the Supabase migrations to seed it."
        actionLabel="Back"
        onAction={goBack}
      />
    );
  }

  const { questions, seed, level } = round.data;
  const title = isReview ? info.title : `${info.title}${level ? ` · Level ${level}` : ""}`;

  if (finished) {
    const score = finished.answers.filter((a) => a.correct).length;
    const total = finished.answers.length;
    const streak = submit.data?.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    const canChallenge = seed && level && isGeneratedCategory(info.key);
    return (
      <Screen>
        <ResultSummary
          score={score}
          total={total}
          xpEarned={submit.data?.xp_earned ?? score * 10}
          streak={streak}
          answers={finished.answers.map((a) => a.correct)}
          subtitle={submit.isError ? "Couldn't save this round — XP wasn't added." : finished.levelNote}
          onShare={() => setShareOpen(true)}
          continueLabel={isReview ? "Done" : "Play again"}
          onContinue={() => {
            if (isReview) return goBack();
            setFinished(null);
            submit.reset();
            setRoundNumber((r) => r + 1);
          }}
          secondaryActions={[
            ...(canChallenge
              ? [
                  {
                    label: "Challenge a friend",
                    icon: <Icon name="people" size={18} color={colors.ink} />,
                    onPress: () =>
                      shareChallenge({
                        category: info.key as Parameters<typeof shareChallenge>[0]["category"],
                        seed: seed!,
                        level: level!,
                        score,
                        total,
                        name: profile.data?.username ?? "A friend",
                        title: info.title,
                      })
                        .then((outcome) => {
                          if (outcome === "copied")
                            dialog.show({ title: "Link copied", message: "Send it to a friend — they'll get the same 5 questions." });
                        })
                        .catch(() => {}),
                  },
                ]
              : []),
            ...(isReview ? [] : [{ label: "Back to categories", onPress: () => router.replace("/play") }]),
          ]}
        />
        <ShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          isSupporter={isSupporter}
          theme={theme in CARD_THEMES ? theme : "classic"}
          data={{
            title: isReview ? "Mistake review" : `${info.title} practice`,
            score,
            total,
            streak,
            answers: finished.answers.map((a) => a.correct),
            isSupporter,
          }}
        />
      </Screen>
    );
  }

  return (
    <QuizRunner
      key={roundNumber}
      title={title}
      questions={questions}
      streak={effectiveStreak(profile.data)}
      onAnswer={(q, _optionId, correct) => {
        if (q.id) recordQuestionShown(q.id, correct);
        // Free play saves misses; in review mode this moves questions between boxes.
        recordAnswer(userId, q, correct).catch(() => {});
      }}
      onFinish={async (answers, elapsedSeconds) => {
        const score = answers.filter((a) => a.correct).length;
        let levelNote: string | undefined;
        if (!isReview && isGeneratedCategory(info.key)) {
          const { level: next, change } = await recordRound(userId, info.key, score, answers.length);
          if (change > 0) levelNote = `Level up! ${info.title} is now level ${next} ⬆️`;
          else if (change < 0) levelNote = `Eased to level ${next} — rebuild and climb back up.`;
        }
        setFinished({ answers, levelNote });
        queryClient.invalidateQueries({ queryKey: ["mistake-counts"] });
        queryClient.invalidateQueries({ queryKey: ["levels"] });
        if (score >= Math.ceil(answers.length * 0.6)) setTimeout(() => fireConfetti(70), 300);
        submit.mutate({
          category: info.key,
          score,
          total: answers.length,
          timeTakenSeconds: elapsedSeconds,
        });
        track(isReview ? "review_complete" : "free_play_complete", {
          category: info.key,
          score,
          total: answers.length,
          level: level ?? null,
        });
      }}
      onClose={goBack}
    />
  );
}
