import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { MotiView } from "moti";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { Button } from "@/components/ui/Button";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { ShareSheet } from "@/components/ShareSheet";
import { CARD_THEMES, useColors, type CardThemeKey } from "@/constants/theme";
import { sprintProblem } from "@/generators/mentalMath";
import { useUserId } from "@/lib/auth";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { useIsSupporter } from "@/lib/supporter";
import { track } from "@/lib/analytics";

const SPRINT_SECONDS = 60;
const WRONG_PENALTY = 3;

type Phase = "ready" | "playing" | "done";

const secondsUntil = (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

export default function MathSprintScreen() {
  const router = useRouter();
  const colors = useColors();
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
    AsyncStorage.getItem(bestKey)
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
      AsyncStorage.setItem(bestKey, String(correct)).catch(() => {});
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
    Haptics.notificationAsync(
      correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error
    );
    resultsRef.current = [...resultsRef.current, correct];
    setResults(resultsRef.current);
    setFlash(correct ? "right" : "wrong");
    setTimeout(() => setFlash(null), 180);
    if (!correct) {
      deadline.current -= WRONG_PENALTY * 1000;
      tick();
    }
  };

  if (phase === "done") {
    const streak = submit.data?.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <ResultSummary
          score={solved}
          total={Math.max(1, results.length)}
          xpEarned={submit.data?.xp_earned ?? solved * 10}
          streak={streak}
          subtitle={newBest ? `New personal best: ${solved} in 60 seconds! 🏆` : `Personal best: ${best}`}
          onShare={() => setShareOpen(true)}
          continueLabel="Sprint again"
          onContinue={start}
          secondaryActions={[{ label: "Back", onPress: () => router.back() }]}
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
      </SafeAreaView>
    );
  }

  if (phase === "ready" || !problem) {
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <View className="flex-1 px-6">
          <Pressable onPress={() => router.back()} hitSlop={12} className="mt-2" accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
          <View className="flex-1 items-center justify-center">
            <View className="w-20 h-20 rounded-full bg-brand-light items-center justify-center mb-5">
              <Ionicons name="flash" size={38} color={colors.brandInk} />
            </View>
            <Text className="text-ink text-2xl font-bold mb-2">Math sprint</Text>
            <Text className="text-ink/60 text-center leading-5 mb-2">
              Solve as many as you can in 60 seconds. Problems get harder as you go; a wrong answer costs{" "}
              {WRONG_PENALTY} seconds.
            </Text>
            {best > 0 && <Text className="text-reward-ink font-semibold mb-6">Personal best: {best}</Text>}
            <View className="w-full mt-4">
              <Button label="Start" onPress={start} icon={<Ionicons name="play" size={18} color="#FFFFFF" />} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const urgent = timeLeft <= 10;
  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 px-5">
        <View className="flex-row items-center justify-between mt-2">
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Quit sprint">
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
          <View
            className={`flex-row items-center gap-1 rounded-full px-3 py-1 ${urgent ? "bg-incorrect" : "bg-brand-light"}`}
            accessibilityLabel={`${timeLeft} seconds left`}
          >
            <Ionicons name="timer-outline" size={16} color={urgent ? "#FFFFFF" : colors.brandInk} />
            <Text className={`font-bold ${urgent ? "text-white" : "text-brand-ink"}`}>{timeLeft}s</Text>
          </View>
          <Text className="text-ink font-bold w-12 text-right" accessibilityLabel={`${solved} solved`}>
            ✓ {solved}
          </Text>
        </View>

        <View className="h-1.5 bg-surface-border rounded-full mt-4 overflow-hidden">
          <View className="h-full bg-brand" style={{ width: `${(timeLeft / SPRINT_SECONDS) * 100}%` }} />
        </View>

        <View className="flex-1 items-center justify-center">
          <MotiView
            key={results.length}
            from={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "timing", duration: 150 }}
            className={`rounded-3xl px-8 py-10 w-full items-center border-2 ${
              flash === "wrong"
                ? "bg-incorrect/15 border-incorrect"
                : flash === "right"
                  ? "bg-correct/15 border-correct"
                  : "bg-surface-card border-surface-border"
            }`}
          >
            <Text className="text-ink text-5xl font-extrabold" accessibilityRole="header">
              {problem.prompt}
            </Text>
          </MotiView>
        </View>

        <View className="flex-row flex-wrap gap-3 mb-8">
          {problem.options.map((value) => (
            <Pressable
              key={`${results.length}-${value}`}
              onPress={() => answer(value)}
              accessibilityRole="button"
              accessibilityLabel={`Answer ${value}`}
              className="bg-surface-card border-2 border-b-4 border-surface-border rounded-2xl items-center justify-center py-5"
              style={{ width: "47%" }}
            >
              <Text className="text-ink text-2xl font-bold">{value}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}
