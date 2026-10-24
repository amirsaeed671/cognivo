import { useEffect, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { CATEGORIES, categoryInfo, useColors } from "@/constants/theme";
import { useUserId } from "@/lib/auth";
import { computeBadges } from "@/lib/badges";
import { effectiveStreak, useMyStats, useProfile } from "@/lib/queries";
import { track } from "@/lib/analytics";
import type { PeriodStats } from "@/lib/types";

const minutes = (seconds: number) => Math.round(seconds / 60);
const accuracy = (p: { correct: number; questions: number }) =>
  p.questions > 0 ? Math.round((100 * p.correct) / p.questions) : null;

export default function StatsScreen() {
  const colors = useColors();
  const userId = useUserId();
  const profile = useProfile();
  const stats = useMyStats();
  const [seenBadges, setSeenBadges] = useState<string[] | null>(null);

  const seenKey = `badges-seen:${userId}`;

  useEffect(() => {
    track("stats_viewed");
    AsyncStorage.getItem(seenKey)
      .then((v) => setSeenBadges(v ? JSON.parse(v) : []))
      .catch(() => setSeenBadges([]));
  }, [seenKey]);

  const badges = profile.data && stats.data ? computeBadges(profile.data, stats.data) : [];
  const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);

  // Remember what's been seen so newly unlocked badges get a "New" tag once.
  useEffect(() => {
    if (seenBadges && unlockedIds.some((id) => !seenBadges.includes(id))) {
      AsyncStorage.setItem(seenKey, JSON.stringify(unlockedIds)).catch(() => {});
    }
  }, [seenBadges, unlockedIds, seenKey]);

  if (stats.isLoading || profile.isLoading) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }
  if (!stats.data || !profile.data) {
    return (
      <View className="flex-1 bg-surface items-center justify-center px-8">
        <Text className="text-ink/60 text-center">Couldn&apos;t load your stats. Pull down to retry.</Text>
      </View>
    );
  }

  const s = stats.data;
  const thisWeek = s.this_week;
  const lastWeek = s.last_week;

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentContainerClassName="px-5 pt-4 pb-12"
      refreshControl={<RefreshControl refreshing={stats.isRefetching} onRefresh={() => stats.refetch()} />}
    >
      {/* Time reclaimed from scrolling */}
      <View className="bg-brand rounded-3xl p-6 border-b-4 border-brand-dark mb-6">
        <Text className="text-white/80 text-xs font-semibold uppercase tracking-wide">This month</Text>
        <Text className="text-white text-4xl font-extrabold mt-1">{minutes(s.seconds_this_month)} min</Text>
        <Text className="text-white/90 mt-1">
          of focused thinking instead of scrolling · {minutes(s.totals.seconds)} min all-time
        </Text>
        <View className="flex-row gap-4 mt-4">
          <MiniStat label="streak" value={`🔥 ${effectiveStreak(profile.data)}`} />
          <MiniStat label="freezes" value={`🧊 ${profile.data.streak_freezes}`} />
          <MiniStat label="active days" value={String(s.totals.days_active)} />
        </View>
      </View>

      {/* Weekly recap */}
      <SectionTitle title="This week vs last week" />
      <View className="bg-surface-card rounded-2xl border border-surface-border p-4 mb-6 gap-3">
        <CompareRow label="Questions answered" now={thisWeek.questions} before={lastWeek.questions} />
        <CompareRow label="Accuracy" now={accuracy(thisWeek)} before={accuracy(lastWeek)} suffix="%" />
        <CompareRow label="Active days" now={thisWeek.days_active} before={lastWeek.days_active} suffix="/7" />
        <CompareRow label="Minutes trained" now={minutes(thisWeek.seconds)} before={minutes(lastWeek.seconds)} />
        <Text className="text-ink/60 text-xs mt-1">{weekVerdict(thisWeek, lastWeek)}</Text>
      </View>

      {/* Skill profile */}
      <SectionTitle title="Skill profile" subtitle="Accuracy over your last 10 rounds per category" />
      <View className="bg-surface-card rounded-2xl border border-surface-border p-4 mb-6 gap-4">
        {[...CATEGORIES.map((c) => c.key), "daily", "review"].map((key) => {
          const c = s.categories[key];
          const title = key === "daily" ? "Daily challenge" : (categoryInfo(key)?.title ?? key);
          const pct = c?.recent_accuracy ?? null;
          return (
            <View key={key} accessibilityLabel={`${title}: ${pct === null ? "not played yet" : `${pct}% accuracy`}`}>
              <View className="flex-row justify-between mb-1">
                <Text className="text-ink font-medium">{title}</Text>
                <Text className="text-ink/60 text-xs">
                  {pct === null ? "not played yet" : `${pct}% · ${c!.sessions} round${c!.sessions === 1 ? "" : "s"}`}
                </Text>
              </View>
              <View className="h-2.5 rounded-full bg-surface-border overflow-hidden">
                <View
                  className={`h-full rounded-full ${pct !== null && pct >= 80 ? "bg-correct" : "bg-brand"}`}
                  style={{ width: `${pct ?? 0}%` }}
                />
              </View>
            </View>
          );
        })}
        <View className="flex-row gap-3 pt-1">
          <PersonalBest icon="flash" label="Math sprint best" value={s.totals.best_sprint} />
          <PersonalBest icon="grid" label="Memory best level" value={s.totals.best_memory} />
        </View>
      </View>

      {/* Badges */}
      <SectionTitle title="Badges" subtitle={`${unlockedIds.length} of ${badges.length} unlocked`} />
      <View className="flex-row flex-wrap gap-3">
        {badges.map((b) => {
          const isNew = b.unlocked && seenBadges !== null && !seenBadges.includes(b.id);
          return (
            <View
              key={b.id}
              accessibilityLabel={`${b.title}: ${b.description}. ${b.unlocked ? "Unlocked" : `${Math.round(b.progress * 100)}% there`}`}
              className={`rounded-2xl p-3 border-2 items-center ${
                b.unlocked ? "bg-reward-light border-reward" : "bg-surface-card border-surface-border"
              }`}
              style={{ width: "30.5%" }}
            >
              {isNew && (
                <View className="absolute -top-2 right-1 bg-incorrect rounded-full px-1.5">
                  <Text className="text-white text-[9px] font-bold">NEW</Text>
                </View>
              )}
              <Text style={{ fontSize: 28, opacity: b.unlocked ? 1 : 0.3 }}>{b.emoji}</Text>
              <Text className={`text-xs font-bold text-center mt-1 ${b.unlocked ? "text-reward-ink" : "text-ink/60"}`}>
                {b.title}
              </Text>
              <Text className="text-[10px] text-ink/50 text-center mt-0.5" numberOfLines={2}>
                {b.description}
              </Text>
              {!b.unlocked && (
                <View className="h-1 w-full rounded-full bg-surface-border mt-2 overflow-hidden">
                  <View className="h-full bg-brand" style={{ width: `${b.progress * 100}%` }} />
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function PersonalBest({ icon, label, value }: { icon: "flash" | "grid"; label: string; value: number }) {
  const colors = useColors();
  return (
    <View className="flex-1 flex-row items-center gap-2 bg-brand-light rounded-xl p-3">
      <Ionicons name={icon} size={18} color={colors.brandInk} />
      <View>
        <Text className="text-brand-ink font-bold">{value || "–"}</Text>
        <Text className="text-brand-ink/70 text-[10px]">{label}</Text>
      </View>
    </View>
  );
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View className="mb-3">
      <Text className="text-ink text-lg font-bold">{title}</Text>
      {subtitle ? <Text className="text-ink/60 text-xs mt-0.5">{subtitle}</Text> : null}
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="text-white text-lg font-bold">{value}</Text>
      <Text className="text-white/70 text-[11px]">{label}</Text>
    </View>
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
  const colors = useColors();
  const up = now !== null && before !== null && now > before;
  const down = now !== null && before !== null && now < before;
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-ink">{label}</Text>
      <View className="flex-row items-center gap-2">
        <Text className="text-ink/50 text-xs">{before === null ? "–" : `${before}${suffix}`} →</Text>
        <Text className="text-ink font-bold">{now === null ? "–" : `${now}${suffix}`}</Text>
        {up && <Ionicons name="trending-up" size={16} color={colors.correctDark} />}
        {down && <Ionicons name="trending-down" size={16} color={colors.incorrect} />}
      </View>
    </View>
  );
}

function weekVerdict(now: PeriodStats, before: PeriodStats): string {
  if (now.sessions === 0) return "No sessions yet this week — today's challenge is a great start.";
  if (now.questions > before.questions) return "You're training more than last week. Keep it up! 💪";
  if (now.days_active >= 5) return "Five-plus active days — this is how habits form.";
  return "Consistency beats intensity: a few minutes every day adds up.";
}
