"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner } from "@/components/ui/Spinner";
import { CATEGORIES, categoryInfo, colors } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { computeBadges } from "@/lib/badges";
import { effectiveStreak, useMyStats, useProfile } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { track } from "@/lib/analytics";
import type { PeriodStats } from "@/lib/types";

const minutes = (seconds: number) => Math.round(seconds / 60);
const accuracy = (p: { correct: number; questions: number }) =>
  p.questions > 0 ? Math.round((100 * p.correct) / p.questions) : null;

export default function StatsScreen() {
  const userId = useUserId();
  const profile = useProfile();
  const stats = useMyStats();
  const [seenBadges, setSeenBadges] = useState<string[] | null>(null);

  const seenKey = `badges-seen:${userId}`;

  useEffect(() => {
    track("stats_viewed");
    storage
      .getItem(seenKey)
      .then((v) => setSeenBadges(v ? JSON.parse(v) : []))
      .catch(() => setSeenBadges([]));
  }, [seenKey]);

  const badges = profile.data && stats.data ? computeBadges(profile.data, stats.data) : [];
  const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);

  // Remember what's been seen so newly unlocked badges get a "New" tag once.
  useEffect(() => {
    if (seenBadges && unlockedIds.some((id) => !seenBadges.includes(id))) {
      storage.setItem(seenKey, JSON.stringify(unlockedIds)).catch(() => {});
    }
  }, [seenBadges, unlockedIds, seenKey]);

  let body;
  if (stats.isLoading || profile.isLoading) {
    body = (
      <div className="flex flex-1 items-center justify-center py-24">
        <Spinner color={colors.brand} />
      </div>
    );
  } else if (!stats.data || !profile.data) {
    body = (
      <div className="flex flex-col items-center gap-4 px-8 py-24">
        <p className="text-center text-ink/60">Couldn&apos;t load your stats.</p>
        <div className="w-48">
          <Button label="Retry" variant="secondary" onPress={() => stats.refetch()} />
        </div>
      </div>
    );
  } else {
    const s = stats.data;
    const thisWeek = s.this_week;
    const lastWeek = s.last_week;
    body = (
      <main className="mx-auto w-full max-w-2xl px-5 pt-4 pb-12 md:px-8">
        {/* Time reclaimed from scrolling */}
        <section className="mb-6 rounded-3xl border-b-4 border-brand-dark bg-brand p-6 md:p-8">
          <p className="text-xs font-semibold tracking-wide text-white/80 uppercase">This month</p>
          <p className="mt-1 text-4xl font-extrabold text-white">{minutes(s.seconds_this_month)} min</p>
          <p className="mt-1 text-white/90">
            of focused thinking instead of scrolling · {minutes(s.totals.seconds)} min all-time
          </p>
          <div className="mt-4 flex gap-6">
            <MiniStat label="streak" value={`🔥 ${effectiveStreak(profile.data)}`} />
            <MiniStat label="freezes" value={`🧊 ${profile.data.streak_freezes}`} />
            <MiniStat label="active days" value={String(s.totals.days_active)} />
          </div>
        </section>

        <div className="md:grid md:grid-cols-2 md:gap-6">
          {/* Weekly recap */}
          <section>
            <SectionTitle title="This week vs last week" />
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface-card p-4">
              <CompareRow label="Questions answered" now={thisWeek.questions} before={lastWeek.questions} />
              <CompareRow label="Accuracy" now={accuracy(thisWeek)} before={accuracy(lastWeek)} suffix="%" />
              <CompareRow label="Active days" now={thisWeek.days_active} before={lastWeek.days_active} suffix="/7" />
              <CompareRow label="Minutes trained" now={minutes(thisWeek.seconds)} before={minutes(lastWeek.seconds)} />
              <p className="mt-1 text-xs text-ink/60">{weekVerdict(thisWeek, lastWeek)}</p>
            </div>
          </section>

          {/* Skill profile */}
          <section>
            <SectionTitle title="Skill profile" subtitle="Accuracy over your last 10 rounds per category" />
            <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-surface-border bg-surface-card p-4">
              {[...CATEGORIES.map((c) => c.key), "daily", "review"].map((key) => {
                const c = s.categories[key];
                const title = key === "daily" ? "Daily challenge" : (categoryInfo(key)?.title ?? key);
                const pct = c?.recent_accuracy ?? null;
                return (
                  <div key={key} aria-label={`${title}: ${pct === null ? "not played yet" : `${pct}% accuracy`}`}>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-ink">{title}</span>
                      <span className="text-xs text-ink/60">
                        {pct === null ? "not played yet" : `${pct}% · ${c!.sessions} round${c!.sessions === 1 ? "" : "s"}`}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-surface-border">
                      <div
                        className={`h-full rounded-full ${pct !== null && pct >= 80 ? "bg-correct" : "bg-brand"}`}
                        style={{ width: `${pct ?? 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-3 pt-1">
                <PersonalBest icon="flash" label="Math sprint best" value={s.totals.best_sprint} />
                <PersonalBest icon="grid" label="Memory best level" value={s.totals.best_memory} />
              </div>
            </div>
          </section>
        </div>

        {/* Badges */}
        <SectionTitle title="Badges" subtitle={`${unlockedIds.length} of ${badges.length} unlocked`} />
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {badges.map((b) => {
            const isNew = b.unlocked && seenBadges !== null && !seenBadges.includes(b.id);
            return (
              <div
                key={b.id}
                aria-label={`${b.title}: ${b.description}. ${b.unlocked ? "Unlocked" : `${Math.round(b.progress * 100)}% there`}`}
                className={`relative flex flex-col items-center rounded-2xl border-2 p-3 ${
                  b.unlocked ? "border-reward bg-reward-light" : "border-surface-border bg-surface-card"
                }`}
              >
                {isNew && (
                  <span className="absolute -top-2 right-1 rounded-full bg-incorrect px-1.5 text-[9px] font-bold text-white">
                    NEW
                  </span>
                )}
                <span style={{ fontSize: 28, opacity: b.unlocked ? 1 : 0.3 }}>{b.emoji}</span>
                <span className={`mt-1 text-center text-xs font-bold ${b.unlocked ? "text-reward-ink" : "text-ink/60"}`}>
                  {b.title}
                </span>
                <span className="mt-0.5 line-clamp-2 text-center text-[10px] text-ink/50">{b.description}</span>
                {!b.unlocked && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface-border">
                    <div className="h-full bg-brand" style={{ width: `${b.progress * 100}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-surface">
      <PageHeader title="Your brain" fallback="/profile" />
      {body}
    </div>
  );
}

function PersonalBest({ icon, label, value }: { icon: "flash" | "grid"; label: string; value: number }) {
  return (
    <div className="flex flex-1 items-center gap-2 rounded-xl bg-brand-light p-3">
      <Icon name={icon} size={18} color={colors.brandInk} />
      <div>
        <p className="font-bold text-brand-ink">{value || "–"}</p>
        <p className="text-[10px] text-brand-ink/70">{label}</p>
      </div>
    </div>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-xs text-ink/60">{subtitle}</p> : null}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-lg font-bold text-white">{value}</p>
      <p className="text-[11px] text-white/70">{label}</p>
    </div>
  );
}

function CompareRow({
  label,
  now,
  before,
  suffix = "",
}: {
  label: string;
  now: number | null;
  before: number | null;
  suffix?: string;
}) {
  const up = now !== null && before !== null && now > before;
  const down = now !== null && before !== null && now < before;
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs text-ink/50">{before === null ? "–" : `${before}${suffix}`} →</span>
        <span className="font-bold text-ink">{now === null ? "–" : `${now}${suffix}`}</span>
        {up && <Icon name="trending-up" size={16} color={colors.correctDark} label="Up" />}
        {down && <Icon name="trending-down" size={16} color={colors.incorrect} label="Down" />}
      </div>
    </div>
  );
}

function weekVerdict(now: PeriodStats, before: PeriodStats): string {
  if (now.sessions === 0) return "No sessions yet this week — today's challenge is a great start.";
  if (now.questions > before.questions) return "You're training more than last week. Keep it up! 💪";
  if (now.days_active >= 5) return "Five-plus active days — this is how habits form.";
  return "Consistency beats intensity: a few minutes every day adds up.";
}
