"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { formatDuration } from "@/lib/date";
import { colors } from "@/constants/theme";

type ResultSummaryProps = {
  score: number;
  total: number;
  xpEarned: number;
  streak: number;
  subtitle?: string;
  percentile?: number;
  rank?: number;
  timeTakenSeconds?: number | null;
  answers?: boolean[];
  onShare: () => void;
  onContinue: () => void;
  continueLabel?: string;
  secondaryActions?: { label: string; onPress: () => void; icon?: ReactNode }[];
};

function headline(pct: number): string {
  if (pct === 100) return "Flawless. Big brain energy 🧠";
  if (pct >= 80) return "Sharp work!";
  if (pct >= 60) return "Solid — your brain thanks you.";
  if (pct >= 40) return "Good workout. Tomorrow you'll crush it.";
  return "Every rep counts. Come back tomorrow!";
}

export function ResultSummary({
  score,
  total,
  xpEarned,
  streak,
  subtitle,
  percentile,
  rank,
  timeTakenSeconds,
  answers,
  onShare,
  onContinue,
  continueLabel = "Continue",
  secondaryActions = [],
}: ResultSummaryProps) {
  const pct = Math.round((score / Math.max(1, total)) * 100);

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-8">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", damping: 8 }}
        className="mb-6 flex h-28 w-28 items-center justify-center rounded-full border-4 border-brand-dark bg-brand"
      >
        <span className="text-3xl font-bold text-white">{pct}%</span>
      </motion.div>

      <h1 className="mb-1 text-xl font-semibold text-ink">
        {score} out of {total} correct
      </h1>
      <p className="mb-4 text-center text-sm text-ink/60" aria-live="polite">
        {subtitle ?? headline(pct)}
      </p>

      {answers && answers.length > 0 && (
        <div className="mb-5 flex flex-wrap justify-center gap-1.5" aria-label={`${answers.filter(Boolean).length} of ${answers.length} correct`}>
          {answers.map((correct, i) => (
            <div key={i} className={`h-6 w-6 rounded-md ${correct ? "bg-correct" : "bg-incorrect"}`} />
          ))}
        </div>
      )}

      <div className="mb-8 flex flex-wrap justify-center gap-2">
        <div className="flex items-center gap-1 rounded-full bg-reward-light px-4 py-2">
          <Icon name="flame" size={16} color={colors.rewardInk} />
          <span className="text-sm font-semibold text-reward-ink">{streak} day streak</span>
        </div>
        <div className="rounded-full bg-brand-light px-4 py-2">
          <span className="text-sm font-semibold text-brand-ink">+{xpEarned} XP</span>
        </div>
        {percentile !== undefined && (
          <div className="rounded-full border border-surface-border bg-surface-card px-4 py-2">
            <span className="text-sm font-semibold text-ink">Beat {percentile}% of players</span>
          </div>
        )}
        {rank !== undefined && (
          <div className="rounded-full border border-surface-border bg-surface-card px-4 py-2">
            <span className="text-sm font-semibold text-ink">#{rank} today</span>
          </div>
        )}
        {timeTakenSeconds != null && (
          <div className="rounded-full border border-surface-border bg-surface-card px-4 py-2">
            <span className="text-sm font-semibold text-ink">⏱ {formatDuration(timeTakenSeconds)}</span>
          </div>
        )}
      </div>

      <div className="flex w-full flex-col gap-3">
        <Button
          label="Share result"
          onPress={onShare}
          variant="secondary"
          icon={<Icon name="share-outline" size={18} color={colors.ink} />}
        />
        {secondaryActions.map((a) => (
          <Button key={a.label} label={a.label} onPress={a.onPress} variant="secondary" icon={a.icon} />
        ))}
        <Button label={continueLabel} onPress={onContinue} variant="primary" />
      </div>
    </div>
  );
}
