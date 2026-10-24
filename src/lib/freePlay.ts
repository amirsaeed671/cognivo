import AsyncStorage from "@react-native-async-storage/async-storage";
import { generateNumericalSeriesQuestion } from "@/generators/numericalSeries";
import { generateLogicalPatternQuestion } from "@/generators/logicalPatterns";
import { generateQuantitativeQuestion } from "@/generators/quantitative";
import { generateVisualPatternQuestion } from "@/generators/visualPatterns";
import { createRng } from "./rng";
import { fetchUnseenQuestions } from "./queries";
import { difficultyFor, getLevel } from "./adaptive";
import { getDueMistakes } from "./mistakes";
import type { Category, Question } from "./types";

export const QUESTIONS_PER_SESSION = 5;

const generators = {
  numerical: generateNumericalSeriesQuestion,
  logical: generateLogicalPatternQuestion,
  quantitative: generateQuantitativeQuestion,
  visual: generateVisualPatternQuestion,
};

export type GeneratedCategory = keyof typeof generators;

export function isGeneratedCategory(category: string): category is GeneratedCategory {
  return category in generators;
}

/** A playable round. Generated rounds carry the seed + level that reproduce them exactly. */
export type Round = { questions: Question[]; seed?: string; level?: number };

/**
 * Deterministic round for a seed and level — the same inputs give the same
 * five questions on any device, which is what makes "challenge a friend"
 * links work.
 */
export function buildRound(category: GeneratedCategory, seed: string, level: number): Question[] {
  const generate = generators[category];
  return Array.from({ length: QUESTIONS_PER_SESSION }, (_, i) => {
    const q = generate(`${seed}-${i}`, difficultyFor(level, i));
    return {
      category,
      prompt: q.prompt,
      options: q.options,
      correct_option_id: q.correct_option_id,
      explanation: q.explanation,
      visual: "visual" in q ? q.visual : undefined,
    };
  });
}

/**
 * Per-user, per-category running counter, hashed into a short round seed.
 * Each user walks their own effectively endless, non-repeating stream (PRD
 * §7.3, "per-user hash of generator seeds for templated types") without
 * storing every question — and the seed is safe to share (no user id in it).
 */
async function nextRoundSeed(userId: string, category: Category): Promise<string> {
  const key = `freeplay-counter:${userId}:${category}`;
  let counter: number;
  try {
    counter = Number((await AsyncStorage.getItem(key)) ?? "0");
    await AsyncStorage.setItem(key, String(counter + 1));
  } catch {
    counter = Date.now(); // storage unavailable — fall back to a time-based seed
  }
  return createRng(`${userId}:${category}:${counter}`).int(0, 2 ** 40).toString(36);
}

/**
 * Builds one free-play round. Generated categories use the player's adaptive
 * level; verbal comes from the authored bank in Supabase; review serves
 * mistakes that are due.
 */
export async function loadFreePlayRound(userId: string, category: Category): Promise<Round> {
  if (category === "verbal") {
    return { questions: await fetchUnseenQuestions("verbal", QUESTIONS_PER_SESSION) };
  }
  if (category === "review") {
    return { questions: await getDueMistakes(userId, QUESTIONS_PER_SESSION) };
  }
  if (!isGeneratedCategory(category)) {
    throw new Error(`${category} isn't a quiz category`);
  }
  const [seed, level] = await Promise.all([nextRoundSeed(userId, category), getLevel(userId, category)]);
  return { questions: buildRound(category, seed, level), seed, level };
}
