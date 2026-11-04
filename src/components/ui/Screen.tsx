import type { ReactNode } from "react";

/**
 * Full-height page shell for the focused flows (quizzes, games, results):
 * fills the viewport, respects the notch / home indicator, and keeps content
 * in a comfortable column on wide screens.
 */
export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className="pt-safe pb-safe flex min-h-dvh flex-col bg-surface">
      <div className={`mx-auto flex w-full max-w-xl flex-1 flex-col ${className}`}>{children}</div>
    </div>
  );
}
