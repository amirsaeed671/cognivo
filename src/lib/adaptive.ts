import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Category } from "./types";

/**
 * Adaptive difficulty per category: keeps each player in the "hard but
 * doable" zone where practice actually trains. After each round the level
 * moves up on ≥ 80% accuracy and down on ≤ 40%, within 2 (moderate) … 5.
 */
export const MIN_LEVEL = 2;
export const MAX_LEVEL = 5;

const key = (userId: string, category: Category) => `level:${userId}:${category}`;

export async function getLevel(userId: string, category: Category): Promise<number> {
  try {
    const stored = Number(await AsyncStorage.getItem(key(userId, category)));
    if (stored >= MIN_LEVEL && stored <= MAX_LEVEL) return stored;
  } catch {}
  return MIN_LEVEL;
}

/** Returns the new level and how it changed, for the result screen. */
export async function recordRound(
  userId: string,
  category: Category,
  correct: number,
  total: number
): Promise<{ level: number; change: -1 | 0 | 1 }> {
  const current = await getLevel(userId, category);
  const accuracy = total > 0 ? correct / total : 0;
  let change: -1 | 0 | 1 = 0;
  if (accuracy >= 0.8 && current < MAX_LEVEL) change = 1;
  else if (accuracy <= 0.4 && current > MIN_LEVEL) change = -1;
  const level = current + change;
  await AsyncStorage.setItem(key(userId, category), String(level)).catch(() => {});
  return { level, change };
}

/** Per-question difficulty within a round: the level, nudged up for the last two. */
export function difficultyFor(level: number, index: number): number {
  return Math.min(MAX_LEVEL, level + (index >= 3 ? 1 : 0));
}
