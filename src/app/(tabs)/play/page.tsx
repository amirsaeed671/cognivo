"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";

import { useDialog } from "@/components/ui/Dialog";
import { Icon } from "@/components/ui/Icon";
import { TabPage } from "@/components/ui/TabPage";
import { CATEGORIES, MODES, colors, type CategoryInfo } from "@/constants/theme";
import { useHasFullAccess } from "@/lib/supporter";
import { useUserId } from "@/lib/auth";
import { getMistakeCounts } from "@/lib/mistakes";
import { getLevel } from "@/lib/adaptive";
import { isGeneratedCategory } from "@/lib/freePlay";

const GAME_ROUTES: Record<string, string> = {
  math_sprint: "/games/sprint",
  memory: "/games/memory",
};

export default function PlayScreen() {
  const router = useRouter();
  const dialog = useDialog();
  const userId = useUserId();
  const hasFullAccess = useHasFullAccess();

  // Both live in localStorage, so always re-read when the screen opens.
  const mistakes = useQuery({
    queryKey: ["mistake-counts", userId],
    staleTime: 0,
    queryFn: () => getMistakeCounts(userId),
  });
  const levels = useQuery({
    queryKey: ["levels", userId],
    staleTime: 0,
    queryFn: async () =>
      Object.fromEntries(
        await Promise.all(
          CATEGORIES.filter((c) => isGeneratedCategory(c.key)).map(
            async (c) => [c.key, await getLevel(userId, c.key)] as const
          )
        )
      ) as Record<string, number>,
  });

  const review = MODES.find((m) => m.key === "review")!;
  const games = MODES.filter((m) => m.key in GAME_ROUTES);
  const due = mistakes.data?.due ?? 0;
  const saved = mistakes.data?.saved ?? 0;

  return (
    <TabPage>
      <h1 className="mb-1 text-2xl font-bold text-ink md:text-3xl">Free play</h1>
      <p className="mb-5 text-sm text-ink/60">Five questions per round. Your level adapts: score 80%+ to level up.</p>

      {saved > 0 && (
        <div className="mb-5">
          <ModeRow
            item={review}
            index={0}
            onPress={() => router.push("/quiz/review")}
            right={
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${due > 0 ? "bg-incorrect text-white" : "bg-surface-border text-ink/60"}`}>
                {due > 0 ? `${due} due` : "none due"}
              </span>
            }
          />
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {CATEGORIES.map((category, i) => {
          const locked = category.supporterOnly && !hasFullAccess;
          const level = levels.data?.[category.key];
          return (
            <ModeRow
              key={category.key}
              item={category}
              index={i + 1}
              onPress={() => {
                if (locked) {
                  dialog.show({
                    title: `${category.title} is a Supporter category`,
                    message: "Unlock it (plus card themes and a badge) with a one-time Supporter purchase.",
                    actions: [
                      { text: "Not now", style: "cancel" },
                      { text: "See Supporter", onPress: () => router.push("/profile") },
                    ],
                  });
                  return;
                }
                router.push(`/quiz/${category.key}`);
              }}
              right={
                locked ? (
                  <span className="flex items-center gap-1 rounded-full bg-reward-light px-2.5 py-1">
                    <Icon name="star" size={12} color={colors.rewardInk} />
                    <span className="text-xs font-semibold text-reward-ink">Supporter</span>
                  </span>
                ) : level ? (
                  <span className="rounded-full bg-brand-light px-2.5 py-1 text-xs font-bold text-brand-ink" aria-label={`Level ${level}`}>
                    Lv {level}
                  </span>
                ) : undefined
              }
            />
          );
        })}
      </div>

      <h2 className="mt-8 mb-1 text-lg font-bold text-ink">Brain games</h2>
      <p className="mb-4 text-sm text-ink/60">Quick drills for speed and working memory.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {games.map((game, i) => (
          <ModeRow
            key={game.key}
            item={game}
            index={CATEGORIES.length + i + 1}
            onPress={() => router.push(GAME_ROUTES[game.key])}
          />
        ))}
      </div>
    </TabPage>
  );
}

function ModeRow({
  item,
  index,
  onPress,
  right,
}: {
  item: CategoryInfo;
  index: number;
  onPress: () => void;
  right?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.05 }}
    >
      <button
        type="button"
        onClick={onPress}
        aria-label={`${item.title}. ${item.blurb}`}
        className="flex w-full items-center gap-4 rounded-2xl border-2 border-b-4 border-surface-border bg-surface-card p-4 text-left transition-colors hover:border-brand/50 active:translate-y-0.5"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-light">
          <Icon name={item.icon} size={24} color={colors.brandInk} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-ink">{item.title}</p>
          <p className="mt-0.5 text-xs text-ink/60">{item.blurb}</p>
        </div>
        {right ?? <Icon name="chevron-forward" size={20} color={colors.muted} />}
      </button>
    </motion.div>
  );
}
