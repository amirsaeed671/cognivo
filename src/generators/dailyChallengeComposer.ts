/**
 * Composes the generated (numerical + logical) portion of a daily
 * challenge for a given date. Pure — no database or network calls — so it
 * can be imported unmodified by both the Supabase Edge Function (Deno) and
 * the local Node seeding script, which each handle their own DB I/O.
 *
 * The authored verbal question(s) are NOT included here since picking
 * those requires a database query (least-recently-used selection) — each
 * caller fetches those separately.
 */

import { generateNumericalSeriesQuestion } from "./numericalSeries.ts";
import { generateLogicalPatternQuestion } from "./logicalPatterns.ts";

export type ComposedQuestion =
  | ReturnType<typeof generateNumericalSeriesQuestion>
  | ReturnType<typeof generateLogicalPatternQuestion>;

/**
 * Returns 6 generated questions for the given date: 3 numerical + 3
 * logical, difficulty ramping 3 → 5 across each set so the challenge gets
 * harder as it goes.
 *
 * Seeded from the date string alone (not the user), so every user gets the
 * identical set of generated questions on a given day.
 */
/** Moderate → hard: the daily set should feel like a real workout. */
const DAILY_DIFFICULTIES = [3, 4, 5];

export function composeDailyGeneratedQuestions(dateStr: string): ComposedQuestion[] {
  const numerical = DAILY_DIFFICULTIES.map((difficulty, i) =>
    generateNumericalSeriesQuestion(`${dateStr}-numerical-${i}`, difficulty)
  );

  const logical = DAILY_DIFFICULTIES.map((difficulty, i) =>
    generateLogicalPatternQuestion(`${dateStr}-logical-${i}`, difficulty)
  );

  // Interleave rather than grouping by category, so the challenge alternates
  // numerical/logical instead of running all of one type then the other.
  const interleaved: ComposedQuestion[] = [];
  for (let i = 0; i < 3; i++) {
    interleaved.push(numerical[i], logical[i]);
  }
  return interleaved;
}