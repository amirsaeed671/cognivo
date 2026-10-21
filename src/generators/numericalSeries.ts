/**
 * Numerical series question generator.
 *
 * Produces "what comes next in this sequence" questions across a few
 * pattern families (arithmetic, geometric, alternating, Fibonacci-like).
 * One generator function → effectively unlimited non-repeating question
 * instances, since the numbers are randomized per call rather than pulled
 * from a fixed bank.
 *
 * Call `generateNumericalSeriesQuestion(seed, difficulty)` to get one
 * question shaped to match the `questions` table (see database-schema.sql).
 * Pass the same seed twice and you get the exact same question back —
 * that's what lets the daily challenge generate once server-side and be
 * identical for every user.
 */

import { createRng, type Rng } from "../lib/rng.ts";

export type GeneratedOption = { id: string; text: string };

export type GeneratedQuestion = {
  category: "numerical";
  subtype: "number_series";
  difficulty: number; // 1-5
  prompt: string;
  options: GeneratedOption[];
  correct_option_id: string;
  explanation: string;
  source: "generated";
  generator_key: "numericalSeries";
  generator_seed: { seed: string; patternType: string };
};

type PatternType = "arithmetic" | "geometric" | "alternating" | "fibonacci_like";

const PATTERNS_BY_DIFFICULTY: Record<number, PatternType[]> = {
  1: ["arithmetic"],
  2: ["arithmetic", "alternating"],
  3: ["arithmetic", "alternating", "geometric"],
  4: ["geometric", "alternating", "fibonacci_like"],
  5: ["geometric", "fibonacci_like"],
};

const SERIES_LENGTH = 5; // how many numbers shown before the "?"

/** Difficulty controls the magnitude/step size of numbers used. */
function magnitudeRange(difficulty: number): { min: number; max: number } {
  switch (difficulty) {
    case 1:
      return { min: 1, max: 9 };
    case 2:
      return { min: 2, max: 15 };
    case 3:
      return { min: 3, max: 25 };
    case 4:
      return { min: 2, max: 12 }; // geometric/fibonacci grow fast, keep base small
    default:
      return { min: 2, max: 8 };
  }
}

function buildArithmetic(rng: Rng, difficulty: number) {
  const { min, max } = magnitudeRange(difficulty);
  const start = rng.int(min, max * 3);
  const step = rng.int(min, max) * rng.pick([1, 1, -1]); // mostly increasing, sometimes decreasing
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => start + step * i);
  const next = start + step * SERIES_LENGTH;
  return {
    series,
    next,
    explanation: `Each number increases by ${step > 0 ? "+" : ""}${step} from the one before it.`,
  };
}

function buildGeometric(rng: Rng, difficulty: number) {
  const { min, max } = magnitudeRange(difficulty);
  const start = rng.int(min, max);
  const ratio = rng.pick([2, 3, 2, 2]); // keep ratios modest so numbers don't explode
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => start * Math.pow(ratio, i));
  const next = start * Math.pow(ratio, SERIES_LENGTH);
  return {
    series,
    next,
    explanation: `Each number is multiplied by ${ratio} to get the next one.`,
  };
}

function buildAlternating(rng: Rng, difficulty: number) {
  const { min, max } = magnitudeRange(difficulty);
  const start = rng.int(min, max * 2);
  const stepA = rng.int(min, max);
  const stepB = rng.int(min, max) * -1;
  const series: number[] = [start];
  for (let i = 1; i < SERIES_LENGTH; i++) {
    const step = i % 2 === 1 ? stepA : stepB;
    series.push(series[i - 1] + step);
  }
  const nextStep = SERIES_LENGTH % 2 === 1 ? stepA : stepB;
  const next = series[SERIES_LENGTH - 1] + nextStep;
  return {
    series,
    next,
    explanation: `The pattern alternates between adding ${stepA} and subtracting ${Math.abs(stepB)}.`,
  };
}

function buildFibonacciLike(rng: Rng, difficulty: number) {
  const { min, max } = magnitudeRange(difficulty);
  const a0 = rng.int(min, max);
  const a1 = rng.int(min, max);
  const series = [a0, a1];
  for (let i = 2; i < SERIES_LENGTH; i++) {
    series.push(series[i - 1] + series[i - 2]);
  }
  const next = series[SERIES_LENGTH - 1] + series[SERIES_LENGTH - 2];
  return {
    series,
    next,
    explanation: `Each number is the sum of the two numbers before it.`,
  };
}

function buildDistractors(rng: Rng, correct: number, series: number[]): number[] {
  const lastDelta = Math.max(1, Math.abs(series[series.length - 1] - series[series.length - 2] || 1));
  const candidates = new Set<number>();

  // Plausible near-miss distractors: off by a small delta, or the wrong
  // operation applied once (e.g. subtracted instead of added).
  candidates.add(correct + lastDelta);
  candidates.add(correct - lastDelta);
  candidates.add(correct + Math.max(1, Math.round(lastDelta / 2)));

  const distractors: number[] = [];
  for (const c of candidates) {
    if (c !== correct && !series.includes(c)) distractors.push(c);
  }

  // Top up with small random jitter if we don't have enough unique distractors.
  while (distractors.length < 3) {
    const jitter = correct + rng.int(-lastDelta * 2 - 1, lastDelta * 2 + 1);
    if (jitter !== correct && !distractors.includes(jitter) && !series.includes(jitter)) {
      distractors.push(jitter);
    }
  }

  return distractors.slice(0, 3);
}

/**
 * Generate one numerical-series question.
 *
 * @param seed        Any string — use the plain date ("2026-09-24") for the
 *                     daily challenge so it's identical for every user, or
 *                     `${date}-${userId}-${counter}` for free play so each
 *                     user gets their own unique stream of questions.
 * @param difficulty   1 (easiest) to 5 (hardest). Controls both number
 *                     magnitude and which pattern types are eligible.
 */
export function generateNumericalSeriesQuestion(
  seed: string,
  difficulty: number = 2
): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const patternType = rng.pick(PATTERNS_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<PatternType, (rng: Rng, difficulty: number) => { series: number[]; next: number; explanation: string }> = {
    arithmetic: buildArithmetic,
    geometric: buildGeometric,
    alternating: buildAlternating,
    fibonacci_like: buildFibonacciLike,
  };

  const { series, next, explanation } = builders[patternType](rng, clampedDifficulty);
  const distractors = buildDistractors(rng, next, series);

  const allOptions = rng.shuffle([next, ...distractors]);
  const optionIds = ["a", "b", "c", "d"];
  const options: GeneratedOption[] = allOptions.map((value, i) => ({
    id: optionIds[i],
    text: String(value),
  }));
  const correctOptionId = options[allOptions.indexOf(next)].id;

  return {
    category: "numerical",
    subtype: "number_series",
    difficulty: clampedDifficulty,
    prompt: `What comes next in the series? ${series.join(", ")}, ?`,
    options,
    correct_option_id: correctOptionId,
    explanation,
    source: "generated",
    generator_key: "numericalSeries",
    generator_seed: { seed, patternType },
  };
}

/**
 * Example usage — generating the numerical portion of a daily challenge.
 * (You'd combine this with a logicalPatterns generator and an authored
 * verbal question, per the PRD's mixed-category daily challenge.)
 *
 *   const today = "2026-09-24";
 *   const dailyNumericalQuestions = [1, 2, 3].map((i) =>
 *     generateNumericalSeriesQuestion(`${today}-numerical-${i}`, 2)
 *   );
 *
 * For free play, seed with the user's id and a running counter instead of
 * the date, so each user gets their own unlimited, non-repeating stream:
 *
 *   generateNumericalSeriesQuestion(`${userId}-${attemptCounter}`, userDifficulty)
 */