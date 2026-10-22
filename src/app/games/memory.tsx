import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Pressable, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { Button } from "@/components/ui/Button";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { ShareSheet } from "@/components/ShareSheet";
import { CARD_THEMES, useColors, type CardThemeKey } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { useIsSupporter } from "@/lib/supporter";
import { track } from "@/lib/analytics";

/**
 * Memory grid: a working-memory drill. Tiles light up in sequence; repeat
 * the sequence by tapping. Each level adds a tile and speeds up; from level 6
 * the grid grows from 3×3 to 4×4. One mistake ends the run.
 */

type Phase = "ready" | "showing" | "input" | "done";

const gridSizeFor = (level: number) => (level >= 6 ? 4 : 3);
const secondsSince = (t: number) => Math.round((Date.now() - t) / 1000);
const sequenceLengthFor = (level: number) => level + 2;
const stepMsFor = (level: number) => Math.max(380, 750 - level * 35);

function randomSequence(length: number, cells: number): number[] {
  const seq: number[] = [];
  while (seq.length < length) {
    const c = Math.floor(Math.random() * cells);
    if (c !== seq[seq.length - 1]) seq.push(c); // no immediate repeats — they're invisible
  }
  return seq;
}

export default function MemoryScreen() {
  const router = useRouter();
  const colors = useColors();
  const userId = useUserId();
  const profile = useProfile();
  const isSupporter = useIsSupporter();
  const submit = useSubmitFreePlay();

  const [phase, setPhase] = useState<Phase>("ready");
  const [level, setLevel] = useState(1);
  const [sequence, setSequence] = useState<number[]>([]);
  const [lit, setLit] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const { width } = useWindowDimensions();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startedAt = useRef(0);

  const bestKey = `best:memory:${userId}`;
  const size = gridSizeFor(level);
  const completed = level - 1;

  useEffect(() => {
    AsyncStorage.getItem(bestKey)
      .then((v) => setBest(Number(v) || 0))
      .catch(() => {});
    return () => timers.current.forEach(clearTimeout);
  }, [bestKey]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  /** Plays the sequence for a level, then hands control to the player. */
  const playLevel = useCallback((nextLevel: number) => {
    const seq = randomSequence(sequenceLengthFor(nextLevel), gridSizeFor(nextLevel) ** 2);
    const step = stepMsFor(nextLevel);
    setLevel(nextLevel);
    setSequence(seq);
    setInputIndex(0);
    setWrongCell(null);
    setPhase("showing");
    seq.forEach((cell, i) => {
      later(() => setLit(cell), 600 + i * step);
      later(() => setLit(null), 600 + i * step + step * 0.7);
    });
    later(() => setPhase("input"), 600 + seq.length * step);
  }, []);

  const start = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    startedAt.current = Date.now();
    setNewBest(false);
    submit.reset();
    playLevel(1);
  };

  const finish = (levelsCompleted: number) => {
    setPhase("done");
    submit.mutate({
      category: "memory",
      score: levelsCompleted,
      total: Math.max(1, levelsCompleted),
      timeTakenSeconds: secondsSince(startedAt.current),
    });
    track("memory_complete", { levels: levelsCompleted });
    if (levelsCompleted > best) {
      setNewBest(true);
      setBest(levelsCompleted);
      AsyncStorage.setItem(bestKey, String(levelsCompleted)).catch(() => {});
    }
  };

  const tap = (cell: number) => {
    if (phase !== "input") return;
    if (cell !== sequence[inputIndex]) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setWrongCell(cell);
      setPhase("showing"); // lock input while we show the miss
      later(() => finish(level - 1), 900);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLit(cell);
    later(() => setLit(null), 160);
    if (inputIndex + 1 === sequence.length) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPhase("showing");
      later(() => playLevel(level + 1), 700);
    } else {
      setInputIndex((i) => i + 1);
    }
  };

  if (phase === "done") {
    const streak = submit.data?.streak ?? effectiveStreak(profile.data);
    const theme = (profile.data?.card_theme ?? "classic") as CardThemeKey;
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <ResultSummary
          score={completed}
          total={Math.max(1, completed)}
          xpEarned={submit.data?.xp_earned ?? completed * 10}
          streak={streak}
          subtitle={
            newBest
              ? `New best: level ${completed}! 🏆 That's a ${sequenceLengthFor(completed)}-tile sequence.`
              : `You cleared ${completed} level${completed === 1 ? "" : "s"} · best ${best}`
          }
          onShare={() => setShareOpen(true)}
          continueLabel="Play again"
          onContinue={start}
          secondaryActions={[{ label: "Back", onPress: () => router.back() }]}
        />
        <ShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          isSupporter={isSupporter}
          theme={theme in CARD_THEMES ? theme : "classic"}
          data={{
            title: `Memory grid · level ${completed}`,
            score: completed,
            total: Math.max(1, completed),
            streak,
            answers: Array.from({ length: Math.min(completed, 20) }, () => true),
            isSupporter,
          }}
        />
      </SafeAreaView>
    );
  }

  if (phase === "ready") {
    return (
      <SafeAreaView className="flex-1 bg-surface">
        <View className="flex-1 px-6">
          <Pressable onPress={() => router.back()} hitSlop={12} className="mt-2" accessibilityLabel="Close">
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
          <View className="flex-1 items-center justify-center">
            <View className="w-20 h-20 rounded-full bg-brand-light items-center justify-center mb-5">
              <Ionicons name="grid" size={36} color={colors.brandInk} />
            </View>
            <Text className="text-ink text-2xl font-bold mb-2">Memory grid</Text>
            <Text className="text-ink/60 text-center leading-5 mb-2">
              Watch the tiles light up, then tap them in the same order. Each level adds a tile and gets faster.
            </Text>
            {best > 0 && <Text className="text-reward-ink font-semibold mb-6">Best: level {best}</Text>}
            <View className="w-full mt-4">
              <Button label="Start" onPress={start} icon={<Ionicons name="play" size={18} color="#FFFFFF" />} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const gap = 10;
  const boardWidth = Math.min(340, width - 40);
  const cellSize = (boardWidth - gap * (size - 1)) / size;
  return (
    <SafeAreaView className="flex-1 bg-surface">
      <View className="flex-1 px-5">
        <View className="flex-row items-center justify-between mt-2">
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Quit">
            <Ionicons name="close" size={26} color={colors.ink} />
          </Pressable>
          <Text className="text-ink font-semibold">Level {level}</Text>
          <Text className="text-ink/60 text-sm w-12 text-right">
            {phase === "input" ? `${inputIndex}/${sequence.length}` : ""}
          </Text>
        </View>

        <View className="flex-1 items-center justify-center">
          <Text className="text-ink/70 font-medium mb-6" accessibilityLiveRegion="polite">
            {phase === "input" ? "Your turn — repeat the sequence" : wrongCell !== null ? "Not that one!" : "Watch carefully…"}
          </Text>
          <View style={{ width: boardWidth, flexDirection: "row", flexWrap: "wrap", gap }}>
            {Array.from({ length: size * size }, (_, cell) => {
              const isLit = lit === cell;
              const isWrong = wrongCell === cell;
              const isAnswer = wrongCell !== null && sequence[inputIndex] === cell;
              return (
                <Pressable
                  key={cell}
                  onPress={() => tap(cell)}
                  disabled={phase !== "input"}
                  accessibilityRole="button"
                  accessibilityLabel={`Tile ${Math.floor(cell / size) + 1}-${(cell % size) + 1}`}
                  style={{ width: cellSize, height: cellSize }}
                  className={`rounded-2xl border-2 border-b-4 ${
                    isWrong
                      ? "bg-incorrect border-incorrect-dark"
                      : isAnswer
                        ? "bg-correct border-correct-dark"
                        : isLit
                          ? "bg-brand border-brand-dark"
                          : "bg-surface-card border-surface-border"
                  }`}
                />
              );
            })}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}
