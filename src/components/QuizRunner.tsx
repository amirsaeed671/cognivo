"use client";

import { useEffect, useRef, useState } from "react";

import { QuestionCard } from "@/components/ui/QuestionCard";
import { AnswerOption, type OptionState } from "@/components/ui/AnswerOption";
import { Button } from "@/components/ui/Button";
import { CloseButton } from "@/components/ui/CloseButton";
import { useDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { VisualCellView, VisualSequence } from "@/components/VisualCellView";
import { colors } from "@/constants/theme";
import type { AnswerRecord, Question } from "@/lib/types";
import { reportQuestion, type ReportReason } from "@/lib/queries";
import { track } from "@/lib/analytics";
import { haptics } from "@/lib/haptics";

type QuizRunnerProps = {
  title: string;
  questions: Question[];
  streak?: number;
  onAnswer?: (question: Question, optionId: string, correct: boolean) => void;
  onFinish: (answers: AnswerRecord[], elapsedSeconds: number) => void;
  onClose: () => void;
};

const REPORT_REASONS: { label: string; reason: ReportReason }[] = [
  { label: "The answer is wrong", reason: "wrong_answer" },
  { label: "More than one answer works", reason: "ambiguous" },
  { label: "Typo or unclear wording", reason: "typo" },
  { label: "Too easy", reason: "too_easy" },
];

/**
 * The core question → answer → reveal → continue loop, shared by the daily
 * challenge and free play. Knows nothing about scoring persistence; it just
 * reports each answer and the full answer list when done. Keyboard: 1–4 (or
 * A–D) picks an option, Enter continues.
 */
export function QuizRunner({ title, questions, streak, onAnswer, onFinish, onClose }: QuizRunnerProps) {
  const dialog = useDialog();
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);

  const current = questions[index];
  const revealed = selectedId !== null;
  const score = answers.filter((a) => a.correct).length;
  const isLast = index + 1 >= questions.length;

  const getOptionState = (optionId: string): OptionState => {
    if (!revealed) return "idle";
    if (optionId === current.correct_option_id) {
      return optionId === selectedId ? "correct" : "reveal-correct";
    }
    return optionId === selectedId ? "incorrect" : "idle";
  };

  const handleSelect = (optionId: string) => {
    if (revealed) return;
    const correct = optionId === current.correct_option_id;
    setSelectedId(optionId);
    setAnswers((prev) => [...prev, { questionIndex: index, optionId, correct }]);
    if (correct) haptics.success();
    else haptics.error();
    onAnswer?.(current, optionId, correct);
  };

  const handleNext = () => {
    if (isLast) {
      onFinish(answers, Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
      return;
    }
    setIndex((i) => i + 1);
    setSelectedId(null);
    window.scrollTo({ top: 0 });
  };

  const promptReport = (question: Question) => {
    const send = (reason: ReportReason) =>
      reportQuestion(question, reason)
        .then(() => {
          track("question_reported", { reason, category: question.category });
          dialog.show({ title: "Thanks!", message: "We'll review this question." });
        })
        .catch((e: Error) => dialog.show({ title: "Couldn't send report", message: e.message }));
    dialog.show({
      title: "What's wrong with this question?",
      actions: [
        ...REPORT_REASONS.map((r) => ({ text: r.label, onPress: () => send(r.reason) })),
        { text: "Cancel", style: "cancel" as const },
      ],
    });
  };

  // Keyboard shortcuts for desktop players (re-bound each render so it sees current state).
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=alertdialog]")) return;
      if (!revealed) {
        const n = "1234".includes(e.key) ? Number(e.key) - 1 : "abcd".indexOf(e.key.toLowerCase());
        const option = e.key.length === 1 && n >= 0 ? current.options[n] : undefined;
        if (option) handleSelect(option.id);
      } else if (e.key === "Enter" && (e.target as HTMLElement | null)?.tagName !== "BUTTON") {
        handleNext();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });

  return (
    <Screen>
      <div className="flex items-center px-4 pt-3 pb-1">
        <CloseButton onPress={onClose} label="Quit" />
        <p className="flex-1 text-center font-semibold text-ink">{title}</p>
        <p className="w-10 text-right text-sm font-semibold text-ink/60">
          {index + 1}/{questions.length}
        </p>
      </div>

      <div className="flex-1 px-4 pt-3 pb-8">
        <QuestionCard
          key={index}
          prompt={current.prompt}
          currentIndex={index}
          total={questions.length}
          streak={streak}
          xp={score * 10}
        >
          {current.visual ? <VisualSequence cells={current.visual.sequence} /> : null}
        </QuestionCard>

        <div className="mt-5 flex flex-col gap-3" key={`options-${index}`}>
          {current.options.map((option, i) => (
            <AnswerOption
              key={option.id}
              index={i}
              text={option.text}
              state={getOptionState(option.id)}
              disabled={revealed}
              onPress={() => handleSelect(option.id)}
              visual={current.visual ? <VisualCellView cell={current.visual.options[i]} size={48} /> : undefined}
            />
          ))}
        </div>

        {revealed && current.explanation ? (
          <div className="mt-5 rounded-2xl border border-surface-border bg-surface-card p-4" aria-live="polite">
            <p className="mb-1 font-semibold text-ink">
              {selectedId === current.correct_option_id ? "Correct! 🎉" : "Not quite"}
            </p>
            <p className="text-sm leading-5 text-ink/70">{current.explanation}</p>
          </div>
        ) : null}

        {revealed && (
          <button
            type="button"
            onClick={() => promptReport(current)}
            className="mx-auto mt-4 flex items-center gap-1 p-1 hover:underline"
          >
            <Icon name="flag-outline" size={13} color={colors.muted} />
            <span className="text-xs text-ink/50">Report a problem with this question</span>
          </button>
        )}
      </div>

      {revealed && (
        <div className="sticky bottom-0 bg-gradient-to-t from-surface from-70% to-transparent px-4 pt-4 pb-4">
          <Button label={isLast ? "See results" : "Continue"} onPress={handleNext} />
        </div>
      )}
    </Screen>
  );
}
