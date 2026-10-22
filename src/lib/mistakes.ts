import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Question } from "./types";

/**
 * Mistake review with spaced repetition (a simple Leitner box system).
 *
 * Every wrong answer — daily, free play, any category — is saved on-device
 * with the full question (generated ones have no database row). A review
 * round serves the ones that are due; answering correctly moves a question
 * up a box (seen again after 1 → 3 → 7 days) and retires it after the last
 * box; answering wrong drops it back to box 0 for tomorrow.
 */

const BOX_INTERVAL_DAYS = [1, 3, 7];
const MAX_SAVED = 60;
const DAY_MS = 86_400_000;

type Entry = { key: string; question: Question; box: number; due: number; misses: number };

const storageKey = (userId: string) => `mistakes:${userId}`;

/** Same question → same key, so repeats update one entry instead of piling up. */
function questionKey(q: Question): string {
  return q.id ?? `${q.category}|${q.prompt}|${q.options.map((o) => o.text).join("|")}|${JSON.stringify(q.visual ?? "")}`;
}

async function load(userId: string): Promise<Entry[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(storageKey(userId))) ?? "[]") as Entry[];
  } catch {
    return [];
  }
}

async function save(userId: string, entries: Entry[]) {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(entries.slice(-MAX_SAVED))).catch(() => {});
}

// Writes are serialized so rapid answers can't overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

/** Call after every answer. Wrong answers are saved; review answers move between boxes. */
export function recordAnswer(userId: string, question: Question, correct: boolean): Promise<void> {
  return serialized(async () => {
    const entries = await load(userId);
    const key = questionKey(question);
    const idx = entries.findIndex((e) => e.key === key);
    const now = Date.now();

    if (idx === -1) {
      if (!correct) entries.push({ key, question, box: 0, due: now + DAY_MS, misses: 1 });
    } else if (correct) {
      const next = entries[idx].box + 1;
      if (next >= BOX_INTERVAL_DAYS.length) entries.splice(idx, 1); // learned
      else entries[idx] = { ...entries[idx], box: next, due: now + BOX_INTERVAL_DAYS[next] * DAY_MS };
    } else {
      entries[idx] = { ...entries[idx], box: 0, due: now + DAY_MS, misses: entries[idx].misses + 1 };
    }
    await save(userId, entries);
  });
}

/** Questions due for review now, most-missed first. */
export async function getDueMistakes(userId: string, limit = 5): Promise<Question[]> {
  const now = Date.now();
  return (await load(userId))
    .filter((e) => e.due <= now)
    .sort((a, b) => b.misses - a.misses || a.due - b.due)
    .slice(0, limit)
    .map((e) => e.question);
}

export async function getMistakeCounts(userId: string): Promise<{ due: number; saved: number }> {
  const entries = await load(userId);
  const now = Date.now();
  return { due: entries.filter((e) => e.due <= now).length, saved: entries.length };
}
