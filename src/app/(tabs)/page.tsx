"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TabPage } from "@/components/ui/TabPage";
import { colors } from "@/constants/theme";
import { effectiveStreak, useDailyChallenge, useMyStats, useProfile } from "@/lib/queries";
import { formatChallengeDate, timeUntilReset, utcToday } from "@/lib/date";

export default function HomeScreen() {
  const router = useRouter();
  const profile = useProfile();
  const daily = useDailyChallenge();
  const stats = useMyStats();

  const streak = effectiveStreak(profile.data);
  const freezes = profile.data?.streak_freezes ?? 0;
  const minutesThisMonth = Math.round((stats.data?.seconds_this_month ?? 0) / 60);
  const weekDays = stats.data?.this_week.days_active ?? 0;
  const result = daily.data?.result;
  const completed = Boolean(result);
  const ready = Boolean(daily.data?.challenge_id);
  const questionCount = daily.data?.questions?.length ?? 0;

  let challengeText: string;
  if (daily.isLoading) challengeText = "Loading today's set…";
  else if (completed && result) challengeText = `Done — ${result.score}/${result.total}. Next one in ${timeUntilReset()}.`;
  else if (ready) challengeText = `${questionCount} quick questions, mixed categories`;
  else challengeText = "Today's challenge is still being prepared — check back shortly.";

  return (
    <TabPage>
      <h1 className="mb-1 text-2xl font-bold text-ink md:text-3xl">Hey {profile.data?.username ?? "there"} 👋</h1>
      <p className="mb-6 text-sm text-ink/60">Swap a scroll for something that actually counts.</p>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center rounded-2xl bg-reward-light p-4">
          <Icon name="flame" size={22} color={colors.rewardInk} />
          <span className="mt-1 text-xl font-bold text-reward-ink">{streak}</span>
          <span className="text-xs text-reward-ink">day streak</span>
          {freezes > 0 && (
            <span
              className="mt-1 text-[10px] font-semibold text-reward-ink"
              aria-label={`${freezes} streak freeze${freezes > 1 ? "s" : ""} banked`}
            >
              🧊 ×{freezes} freeze{freezes > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex flex-col items-center rounded-2xl bg-brand-light p-4">
          <Icon name="sparkles" size={22} color={colors.brandInk} />
          <span className="mt-1 text-xl font-bold text-brand-ink">{profile.data?.total_xp ?? 0}</span>
          <span className="text-xs text-brand-ink">total XP</span>
        </div>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="rounded-3xl border-b-4 border-brand-dark bg-brand p-6 md:p-8"
        aria-label="Today's challenge"
      >
        <p className="mb-1 text-xs font-semibold tracking-wide text-white/80 uppercase">
          Today&apos;s challenge · {formatChallengeDate(utcToday())}
        </p>
        <p className="mb-4 text-lg font-semibold text-white md:text-xl">{challengeText}</p>
        <div className="md:max-w-xs">
          {daily.isError ? (
            <Button label="Retry" variant="secondary" onPress={() => daily.refetch()} />
          ) : (
            <Button
              label={completed ? "View result" : ready ? "Start challenge" : "Check again"}
              variant="secondary"
              disabled={daily.isLoading}
              onPress={() => (ready ? router.push("/quiz/daily") : daily.refetch())}
              icon={<Icon name={completed ? "stats-chart" : "play"} size={18} color={colors.ink} />}
            />
          )}
        </div>
        {!completed && streak > 0 && ready && (
          <p className="mt-3 text-center text-xs text-white/80 md:text-left">
            Finish it to keep your {streak}-day streak alive 🔥
          </p>
        )}
      </motion.section>

      <Link
        href="/stats"
        aria-label={`${minutesThisMonth} minutes trained this month. Open your brain stats.`}
        className="mt-6 flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-card p-4 transition-colors hover:border-brand/50"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light">
          <Icon name="pulse" size={22} color={colors.brandInk} />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-ink">{minutesThisMonth} min trained this month</p>
          <p className="mt-0.5 text-xs text-ink/60">
            {minutesThisMonth > 0
              ? `Time you didn't spend scrolling · active ${weekDays}/7 days this week`
              : "Every session counts toward time not spent scrolling"}
          </p>
        </div>
        <Icon name="chevron-forward" size={18} color={colors.muted} />
      </Link>

      <h2 className="mt-8 mb-3 text-base font-semibold text-ink">Or practice freely</h2>
      <Button
        label="Browse categories"
        variant="secondary"
        onPress={() => router.push("/play")}
        icon={<Icon name="grid-outline" size={18} color={colors.ink} />}
      />
    </TabPage>
  );
}
