"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { CloseButton } from "@/components/ui/CloseButton";
import { Icon } from "@/components/ui/Icon";
import { ResultSummary } from "@/components/ui/ResultSummary";
import { Screen } from "@/components/ui/Screen";
import { ShareSheet } from "@/components/ShareSheet";
import { CARD_THEMES, colors, type CardThemeKey } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { haptics } from "@/lib/haptics";
import { useGoBack } from "@/lib/navigation";
import { effectiveStreak, useProfile, useSubmitFreePlay } from "@/lib/queries";
import { storage } from "@/lib/storage";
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
  const goBack = useGoBack("/play");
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
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startedAt = useRef(0);

  const bestKey = `best:memory:${userId}`;
  const size = gridSizeFor(level);
  const completed = level - 1;

  useEffect(() => {
    storage
      .getItem(bestKey)
      .then((v) => setBest(Number(v) || 0))
      .catch(() => {});
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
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
    timers.current.length = 0;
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
      storage.setItem(bestKey, String(levelsCompleted)).catch(() => {});
    }
  };

  const tap = (cell: number) => {
    if (phase !== "input") return;
    if (cell !== sequence[inputIndex]) {
      haptics.error();
      setWrongCell(cell);
      setPhase("showing"); // lock input while we show the miss
      later(() => finish(level - 1), 900);
      return;
    }
    haptics.light();
    setLit(cell);
    later(() => setLit(null), 160);
    if (inputIndex + 1 === sequence.length) {
      haptics.success();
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
      <Screen>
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
          secondaryActions={[{ label: "Back", onPress: goBack }]}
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
      </Screen>
    );
  }

  if (phase === "ready") {
    return (
      <Screen className="px-6">
        <div className="mt-4">
          <CloseButton onPress={goBack} />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-brand-light">
            <Icon name="grid" size={36} color={colors.brandInk} />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-ink">Memory grid</h1>
          <p className="mb-2 text-center leading-5 text-ink/60">
            Watch the tiles light up, then tap them in the same order. Each level adds a tile and gets faster.
          </p>
          {best > 0 && <p className="mb-6 font-semibold text-reward-ink">Best: level {best}</p>}
          <div className="mt-4 w-full">
            <Button label="Start" onPress={start} icon={<Icon name="play" size={18} color="#FFFFFF" />} />
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="px-5">
      <div className="mt-4 flex items-center justify-between">
        <CloseButton onPress={goBack} label="Quit" />
        <span className="font-semibold text-ink">Level {level}</span>
        <span className="w-12 text-right text-sm text-ink/60">
          {phase === "input" ? `${inputIndex}/${sequence.length}` : ""}
        </span>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-8">
        <p className="mb-6 font-medium text-ink/70" aria-live="polite">
          {phase === "input" ? "Your turn — repeat the sequence" : wrongCell !== null ? "Not that one!" : "Watch carefully…"}
        </p>
        <div
          className="grid w-full max-w-[min(420px,calc(100dvh-14rem))] gap-2.5"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size * size }, (_, cell) => {
            const isLit = lit === cell;
            const isWrong = wrongCell === cell;
            const isAnswer = wrongCell !== null && sequence[inputIndex] === cell;
            return (
              <button
                key={cell}
                type="button"
                onPointerDown={(e) => {
                  // Respond on press, not release — fast sequences need it.
                  e.preventDefault();
                  tap(cell);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    tap(cell);
                  }
                }}
                disabled={phase !== "input"}
                aria-label={`Tile ${Math.floor(cell / size) + 1}-${(cell % size) + 1}`}
                className={`aspect-square touch-manipulation rounded-2xl border-2 border-b-4 transition-colors duration-75 ${
                  isWrong
                    ? "border-incorrect-dark bg-incorrect"
                    : isAnswer
                      ? "border-correct-dark bg-correct"
                      : isLit
                        ? "border-brand-dark bg-brand"
                        : "border-surface-border bg-surface-card"
                }`}
              />
            );
          })}
        </div>
      </div>
    </Screen>
  );
}
