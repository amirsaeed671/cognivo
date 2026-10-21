import AsyncStorage from "@react-native-async-storage/async-storage";
import { generateNumericalSeriesQuestion } from "@/generators/numericalSeries";
import { generateLogicalPatternQuestion } from "@/generators/logicalPatterns";
import { generateQuantitativeQuestion } from "@/generators/quantitative";
import { fetchUnseenQuestions } from "./queries";
import type { Category, Question } from "./types";

export const QUESTIONS_PER_SESSION = 5;

const generators = {
  numerical: generateNumericalSeriesQuestion,
  logical: generateLogicalPatternQuestion,
  quantitative: generateQuantitativeQuestion,
};

/**
 * Per-user, per-category running counter. Generated questions are seeded
 * with `${userId}-${category}-${counter}`, so each user walks their own
 * effectively endless, non-repeating stream (PRD §7.3, "per-user hash of
 * generator seeds for templated types") without storing every question.
 */
async function nextSeedCounter(userId: string, category: Category): Promise<number> {
  const key = `freeplay-counter:${userId}:${category}`;
  try {
    const current = Number((await AsyncStorage.getItem(key)) ?? "0");
    await AsyncStorage.setItem(key, String(current + QUESTIONS_PER_SESSION));
    return current;
  } catch {
    return Date.now(); // storage unavailable — fall back to a time-based seed
  }
}

/**
 * Builds one free-play session. Numerical, logical and quantitative are
 * generated on-device; verbal comes from the authored bank in Supabase.
 * Difficulty ramps up within a session.
 */
export async function loadFreePlayQuestions(userId: string, category: Category): Promise<Question[]> {
  if (category === "verbal") {
    return fetchUnseenQuestions("verbal", QUESTIONS_PER_SESSION);
  }

  const generate = generators[category];
  const counter = await nextSeedCounter(userId, category);
  return Array.from({ length: QUESTIONS_PER_SESSION }, (_, i) => {
    const difficulty = Math.min(5, 1 + Math.floor(i / 2) + Math.floor(counter / 50));
    const q = generate(`${userId}-${category}-${counter + i}`, difficulty);
    return {
      category,
      prompt: q.prompt,
      options: q.options,
      correct_option_id: q.correct_option_id,
      explanation: q.explanation,
    };
  });
}
