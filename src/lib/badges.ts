import type { MyStats, Profile } from "./types";

export type Badge = {
  id: string;
  emoji: string;
  title: string;
  description: string;
  progress: number; // 0..1
  unlocked: boolean;
};

type Rule = {
  id: string;
  emoji: string;
  title: string;
  description: string;
  current: (p: Profile, s: MyStats) => number;
  target: number;
};

const QUIZ_CATEGORIES = ["numerical", "logical", "verbal", "visual", "quantitative"];

const RULES: Rule[] = [
  { id: "first_daily", emoji: "🌱", title: "First steps", description: "Finish a daily challenge", current: (_, s) => s.totals.dailies, target: 1 },
  { id: "streak_7", emoji: "🔥", title: "On fire", description: "Reach a 7-day streak", current: (p) => p.longest_streak, target: 7 },
  { id: "streak_30", emoji: "☄️", title: "Unstoppable", description: "Reach a 30-day streak", current: (p) => p.longest_streak, target: 30 },
  { id: "streak_100", emoji: "🏛️", title: "Centurion", description: "Reach a 100-day streak", current: (p) => p.longest_streak, target: 100 },
  { id: "perfect_1", emoji: "💎", title: "Flawless", description: "Score 100% on a daily challenge", current: (_, s) => s.totals.perfect_dailies, target: 1 },
  { id: "perfect_10", emoji: "👑", title: "Perfectionist", description: "Ten perfect daily challenges", current: (_, s) => s.totals.perfect_dailies, target: 10 },
  {
    id: "polymath",
    emoji: "🧭",
    title: "Polymath",
    description: "Play every quiz category",
    current: (_, s) => QUIZ_CATEGORIES.filter((c) => (s.categories[c]?.sessions ?? 0) > 0).length,
    target: QUIZ_CATEGORIES.length,
  },
  { id: "correct_100", emoji: "🎯", title: "Century", description: "Answer 100 questions correctly", current: (_, s) => s.totals.correct, target: 100 },
  { id: "correct_1000", emoji: "🧠", title: "Big brain", description: "Answer 1,000 questions correctly", current: (_, s) => s.totals.correct, target: 1000 },
  { id: "sprint_20", emoji: "⚡", title: "Speed demon", description: "Solve 20 in one Math sprint", current: (_, s) => s.totals.best_sprint, target: 20 },
  { id: "memory_8", emoji: "🐘", title: "Elephant", description: "Clear level 8 in Memory grid", current: (_, s) => s.totals.best_memory, target: 8 },
  { id: "hour", emoji: "⏳", title: "Hour of power", description: "Train for 60 minutes in total", current: (_, s) => Math.floor(s.totals.seconds / 60), target: 60 },
];

export function computeBadges(profile: Profile, stats: MyStats): Badge[] {
  return RULES.map((r) => {
    const value = r.current(profile, stats);
    return {
      id: r.id,
      emoji: r.emoji,
      title: r.title,
      description: r.description,
      progress: Math.min(1, value / r.target),
      unlocked: value >= r.target,
    };
  });
}
