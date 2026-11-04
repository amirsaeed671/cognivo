"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

import { Button } from "@/components/ui/Button";
import { CloseButton } from "@/components/ui/CloseButton";
import { Icon } from "@/components/ui/Icon";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Screen } from "@/components/ui/Screen";
import { ShareSheet } from "@/components/ShareSheet";
import { CARD_THEMES, colors, type CardThemeKey } from "@/constants/theme";
import { sprintProblem } from "@/generators/mentalMath";
import { useUserId } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { useGoBack } from "@/lib/navigation";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { useIsSupporter } from "@/lib/supporter";
import { track } from "@/lib/analytics";

const SPRINT_SECONDS = 60;
const WRONG_PENALTY = 3;

type Phase = "ready" | "playing" | "done";

const secondsUntil = (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

export default function MathSprintScreen() {
  const goBack = useGoBack("/play");
  const userId = useUserId();
  const profile = useProfile();
  const isSupporter = useIsSupporter();
  const submit = useSubmitFreePlay();

  const [phase, setPhase] = useState<Phase>("ready");
  const [seed, setSeed] = useState("");
  const [timeLeft, setTimeLeft] = useState(SPRINT_SECONDS);
  const [results, setResults] = useState<boolean[]>([]);
  const [flash, setFlash] = useState<"right" | "wrong" | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // The clock is a deadline; wrong answers pull it closer. Refs let the
  // timer callback finish the sprint with the latest results.
  const deadline = useRef(0);
  const resultsRef = useRef<boolean[]>([]);
  const finishedRef = useRef(false);

  const bestKey = `best:sprint:${userId}`;
  const solved = results.filter(Boolean).length;
  const problem = seed ? sprintProblem(seed, results.length, solved) : null;

  useEffect(() => {
    storage
      .getItem(bestKey)
      .then((v) => setBest(Number(v) || 0))
      .catch(() => {});
  }, [bestKey]);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const done = resultsRef.current;
    const correct = done.filter(Boolean).length;
    const attempted = Math.max(1, done.length);
    setTimeLeft(0);
    setPhase("done");
    submit.mutate({ category: "math_sprint", score: correct, total: attempted, timeTakenSeconds: SPRINT_SECONDS });
    track("sprint_complete", { solved: correct, attempted });
    if (correct > best) {
      setNewBest(true);
      setBest(correct);
      storage.setItem(bestKey, String(correct)).catch(() => {});
    }
  };

  /** Seconds until the deadline, or finishes the sprint when it has passed. */
  const tick = () => {
    const left = secondsUntil(deadline.current);
    if (left <= 0) finish();
    else setTimeLeft(left);
  };

  // Countdown while playing (the callback, not the effect body, updates state).
  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  });

  const start = () => {
    finishedRef.current = false;
    resultsRef.current = [];
    deadline.current = Date.now() + SPRINT_SECONDS * 1000;
    setSeed(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
    setResults([]);
    setTimeLeft(SPRINT_SECONDS);
    setNewBest(false);
    submit.reset();
    setPhase("playing");
  };

  const answer = (value: number) => {
    if (!problem || phase !== "playing") return;
    const correct = value === problem.answer;
    if (correct) haptics.success();
    else haptics.error();
    resultsRef.current = [...resultsRef.current, correct];
    setResults(resultsRef.current);
    setFlash(correct ? "right" : "wrong");
    setTimeout(() => setFlash(null), 180);
    if (!correct) {
      deadline.current -= WRONG_PENALTY * 1000;
      tick();
    }
  };

  // Desktop: keys 1–4 pick the answer in that position.
  useEffect(() => {
    if (phase !== "playing" || !problem) return;
    const onKey = (e: KeyboardEvent) => {
      const i = "1234".indexOf(e.key);
      if (i >= 0 && problem.options[i] !== undefined) answer(problem.options[i]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (phase === "done") {
    const streak = submit.data?.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    return (
      <Screen>
        <ResultSummary
          score={solved}
          total={Math.max(1, results.length)}
          xpEarned={submit.data?.xp_earned ?? solved * 10}
          streak={streak}
          subtitle={newBest ? `New personal best: ${solved} in 60 seconds! 🏆` : `Personal best: ${best}`}
          onShare={() => setShareOpen(true)}
          continueLabel="Sprint again"
          onContinue={start}
          secondaryActions={[{ label: "Back", onPress: goBack }]}
        />
        <ShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          isSupporter={isSupporter}
          theme={theme in CARD_THEMES ? theme : "classic"}
          data={{
            title: "Math sprint · 60 seconds",
            score: solved,
            total: Math.max(1, results.length),
            streak,
            answers: results.slice(0, 30),
            isSupporter,
          }}
        />
      </Screen>
    );
  }

  if (phase === "ready" || !problem) {
    return (
      <Screen className="px-6">
        <div className="mt-4">
          <CloseButton onPress={goBack} />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-brand-light">
            <Icon name="flash" size={38} color={colors.brandInk} />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-ink">Math sprint</h1>
          <p className="mb-2 text-center leading-5 text-ink/60">
            Solve as many as you can in 60 seconds. Problems get harder as you go; a wrong answer costs {WRONG_PENALTY}{" "}
            seconds.
          </p>
          {best > 0 && <p className="mb-6 font-semibold text-reward-ink">Personal best: {best}</p>}
          <div className="mt-4 w-full">
            <Button label="Start" onPress={start} icon={<Icon name="play" size={18} color="#FFFFFF" />} />
          </div>
        </div>
      </Screen>
    );
  }

  const urgent = timeLeft <= 10;
  return (
    <Screen className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <CloseButton onPress={goBack} label="Quit sprint" />
        <div
          className={`flex items-center gap-1 rounded-full px-3 py-1 ${urgent ? "bg-incorrect" : "bg-brand-light"}`}
          aria-label={`${timeLeft} seconds left`}
        >
          <Icon name="timer-outline" size={16} color={urgent ? "#FFFFFF" : colors.brandInk} />
          <span className={`font-bold tabular-nums ${urgent ? "text-white" : "text-brand-ink"}`}>{timeLeft}s</span>
        </div>
        <span className="w-12 text-right font-bold text-ink" aria-label={`${solved} solved`}>
          ✓ {solved}
        </span>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-border">
        <div className="h-full bg-brand transition-[width] duration-200" style={{ width: `${(timeLeft / SPRINT_SECONDS) * 100}%` }} />
      </div>

      <div className="flex flex-1 items-center justify-center py-8">
        <motion.div
          key={results.length}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.15 }}
          className={`flex w-full items-center justify-center rounded-3xl border-2 px-8 py-10 ${
            flash === "wrong"
              ? "border-incorrect bg-incorrect/15"
              : flash === "right"
                ? "border-correct bg-correct/15"
                : "border-surface-border bg-surface-card"
          }`}
        >
          <h1 className="text-5xl font-extrabold text-ink tabular-nums">{problem.prompt}</h1>
        </motion.div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3">
        {problem.options.map((value) => (
          <button
            key={`${results.length}-${value}`}
            type="button"
            onClick={() => answer(value)}
            aria-label={`Answer ${value}`}
            className="flex items-center justify-center rounded-2xl border-2 border-b-4 border-surface-border bg-surface-card py-5 transition-colors hover:border-brand/50 active:translate-y-0.5"
          >
            <span className="text-2xl font-bold text-ink tabular-nums">{value}</span>
          </button>
        ))}
      </div>
    </Screen>
  );
}
