"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

import { QuizRunner } from "@/components/QuizRunner";
import { Button } from "@/components/ui/Button";
import { CloseButton } from "@/components/ui/CloseButton";
import { useDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Screen } from "@/components/ui/Screen";
import { LoadingScreen, MessageScreen } from "@/components/ui/ScreenState";
import { categoryInfo, colors } from "@/constants/theme";
import { buildRound, isGeneratedCategory } from "@/lib/freePlay";
import { shareChallenge } from "@/lib/challenge";
import { recordAnswer } from "@/lib/mistakes";
import { track } from "@/lib/analytics";
import { useUserId } from "@/lib/auth";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import type { AnswerRecord } from "@/lib/types";

export default function ChallengePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ChallengeScreen />
    </Suspense>
  );
}

/** Opened from a "challenge a friend" link: replays the sender's exact round. */
function ChallengeScreen() {
  const params = useParams<{ category: string; seed: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const dialog = useDialog();
  const userId = useUserId();
  const profile = useProfile();
  const submit = useSubmitFreePlay();
  const [phase, setPhase] = useState<"intro" | "playing" | "done">("intro");
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);

  const category = params.category ?? "";
  const seed = params.seed ?? "";
  const level = Math.min(5, Math.max(1, Number(search.get("l")) || 3));
  const theirScore = Number(search.get("s") ?? NaN);
  const theirTotal = Number(search.get("t")) || 5;
  const sender = (search.get("n") || "A friend").slice(0, 20);
  const info = categoryInfo(category);
  const valid = info && isGeneratedCategory(category) && /^[a-z0-9]{1,16}$/.test(seed);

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

  const questions = buildRound(category, seed, level);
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
      <Screen>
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
              seed,
              level,
              score,
              total: answers.length,
              name: profile.data?.username ?? "A friend",
              title: info.title,
            })
              .then((outcome) => {
                if (outcome === "copied") dialog.show({ title: "Link copied", message: "Send it back to settle the score." });
              })
              .catch(() => {})
          }
          continueLabel="Done"
          onContinue={() => router.replace("/")}
        />
      </Screen>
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
    <Screen className="px-6">
      <div className="mt-4">
        <CloseButton onPress={() => router.replace("/")} />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-reward-light">
          <Icon name="trophy" size={36} color={colors.rewardInk} />
        </div>
        <h1 className="mb-2 text-center text-2xl font-bold text-ink">{sender} challenged you!</h1>
        <p className="mb-6 text-center leading-5 text-ink/60">
          {hasTheirScore
            ? `They scored ${theirScore}/${theirTotal} on these ${questions.length} ${info.title.toLowerCase()} questions (level ${level}). Same questions, your turn.`
            : `${questions.length} ${info.title.toLowerCase()} questions at level ${level}.`}
        </p>
        <div className="w-full">
          <Button
            label="Accept challenge"
            onPress={() => setPhase("playing")}
            icon={<Icon name="flash" size={18} color="#FFFFFF" />}
          />
        </div>
      </div>
    </Screen>
  );
}
