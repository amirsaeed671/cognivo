"use client";

import { Icon } from "./Icon";
import { colors } from "@/constants/theme";
import { useGoBack } from "@/lib/navigation";

/** Header with a back button for pushed pages (stats, account, privacy). */
export function PageHeader({ title, fallback = "/" }: { title: string; fallback?: string }) {
  const goBack = useGoBack(fallback);
  return (
    <header className="pt-safe sticky top-0 z-10 border-b border-surface-border/60 bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-2xl items-center gap-2 px-3">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back"
          className="rounded-full p-2 transition-colors hover:bg-surface-border/60"
        >
          <Icon name="arrow-back" size={22} color={colors.ink} />
        </button>
        <h1 className="text-lg font-semibold text-ink">{title}</h1>
      </div>
    </header>
  );
}
