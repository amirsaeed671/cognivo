import type { ReactNode } from "react";
import { QuestionProgress } from "./QuestionProgress";

type QuestionCardProps = {
  prompt: string;
  currentIndex: number;
  total: number;
  streak?: number;
  xp?: number;
  children?: ReactNode; // extra content under the prompt, e.g. a visual pattern
};

export function QuestionCard({ prompt, currentIndex, total, streak, xp, children }: QuestionCardProps) {
  return (
    <div className="rounded-2xl border border-surface-border bg-surface-card p-5 md:p-6">
      <QuestionProgress currentIndex={currentIndex} total={total} streak={streak} xp={xp} />
      <h2 className="text-lg font-medium leading-6 text-ink md:text-xl md:leading-7">{prompt}</h2>
      {children}
    </div>
  );
}
