"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Icon } from "./Icon";

export type OptionState = "idle" | "selected" | "correct" | "incorrect" | "reveal-correct";

type AnswerOptionProps = {
  text: string;
  index: number; // used to stagger the entrance animation
  state: OptionState;
  onPress: () => void;
  disabled?: boolean;
  visual?: ReactNode; // drawn before the label, for visual pattern questions
};

const STATE_STYLES: Record<OptionState, { container: string; text: string }> = {
  idle: { container: "bg-surface-card border-surface-border", text: "text-ink" },
  selected: { container: "bg-brand-light border-brand", text: "text-brand-ink" },
  correct: { container: "bg-correct border-correct-dark", text: "text-white" },
  incorrect: { container: "bg-incorrect border-incorrect-dark", text: "text-white" },
  "reveal-correct": { container: "bg-correct/10 border-correct", text: "text-correct-dark" },
};

/**
 * A single quiz answer choice. Two animation layers:
 *  - outer: one-time entrance (slide up), staggered by `index`
 *  - inner: keyed by `state`, so it remounts and re-plays a small "pulse"
 *    whenever the state changes (idle → correct/incorrect)
 */
export function AnswerOption({ text, index, state, onPress, disabled, visual }: AnswerOptionProps) {
  const styles = STATE_STYLES[state];
  const isDimmed = disabled && state === "idle";
  const showCheck = state === "correct" || state === "reveal-correct";
  const showCross = state === "incorrect";

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.07 }}
    >
      <motion.div
        key={state}
        initial={{ scale: state === "idle" ? 1 : 1.05 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", damping: 10 }}
      >
        <button
          type="button"
          onClick={onPress}
          disabled={disabled}
          aria-label={`Answer ${text}${showCheck ? ", correct answer" : showCross ? ", wrong" : ""}`}
          aria-pressed={state !== "idle"}
          className={`flex w-full items-center justify-between rounded-2xl border-2 border-b-4 px-4 py-3.5 text-left transition-colors ${styles.container} ${isDimmed ? "opacity-50" : ""} ${disabled ? "" : "hover:border-brand/60"}`}
        >
          {visual ? <span className="mr-3">{visual}</span> : null}
          <span className={`flex-1 text-base font-medium ${styles.text}`}>{text}</span>
          {showCheck && (
            <span className="ml-2">
              <Icon name="checkmark" size={20} color={state === "correct" ? "#FFFFFF" : "#229954"} />
            </span>
          )}
          {showCross && (
            <span className="ml-2">
              <Icon name="close" size={20} color="#FFFFFF" />
            </span>
          )}
        </button>
      </motion.div>
    </motion.div>
  );
}
