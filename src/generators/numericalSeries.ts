/**
 * Numerical series question generator.
 *
 * Produces "what comes next in this sequence" questions across several
 * pattern families. One generator function → effectively unlimited
 * non-repeating question instances, since the numbers are randomized per
 * call rather than pulled from a fixed bank.
 *
 * Difficulty starts at "moderate": there are no plain +1/+2 counting
 * series. Level 1 is a large-step arithmetic or alternating series; higher
 * levels use second-order differences, multiply-then-add, squares/cubes,
 * interleaved series and Fibonacci-like sums.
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

type PatternType =
  | "arithmetic"
  | "alternating"
  | "second_order"
  | "geometric"
  | "mult_add"
  | "squares"
  | "cubes"
  | "interleaved"
  | "fibonacci_like";

const PATTERNS_BY_DIFFICULTY: Record<number, PatternType[]> = {
  1: ["arithmetic", "alternating", "second_order"],
  2: ["alternating", "second_order", "geometric", "squares"],
  3: ["second_order", "mult_add", "squares", "interleaved"],
  4: ["mult_add", "interleaved", "fibonacci_like", "cubes"],
  5: ["mult_add", "fibonacci_like", "cubes", "interleaved"],
};

const SERIES_LENGTH = 5; // how many numbers shown before the "?"

type Built = { series: number[]; next: number; explanation: string };

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

function buildArithmetic(rng: Rng): Built {
  const start = rng.int(11, 99);
  const step = rng.int(7, 19) * rng.pick([1, 1, -1]);
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => start + step * i);
  return {
    series,
    next: start + step * SERIES_LENGTH,
    explanation: `Each number changes by ${signed(step)}.`,
  };
}

function buildAlternating(rng: Rng): Built {
  const start = rng.int(10, 40);
  const stepA = rng.int(6, 15);
  const stepB = -rng.int(3, stepA - 2);
  const series: number[] = [start];
  for (let i = 1; i < SERIES_LENGTH; i++) {
    series.push(series[i - 1] + (i % 2 === 1 ? stepA : stepB));
  }
  const next = series[SERIES_LENGTH - 1] + (SERIES_LENGTH % 2 === 1 ? stepA : stepB);
  return {
    series,
    next,
    explanation: `The steps alternate: ${signed(stepA)}, then ${signed(stepB)}.`,
  };
}

/** Differences grow by a constant: e.g. +3, +5, +7, +9 … */
function buildSecondOrder(rng: Rng, difficulty: number): Built {
  const start = rng.int(2, 30);
  const firstDiff = rng.int(2, 9);
  const growth = difficulty <= 1 ? rng.int(2, 3) : rng.int(2, 6);
  const series = [start];
  let diff = firstDiff;
  for (let i = 1; i < SERIES_LENGTH; i++) {
    series.push(series[i - 1] + diff);
    diff += growth;
  }
  const diffs = Array.from({ length: SERIES_LENGTH }, (_, i) => firstDiff + growth * i);
  return {
    series,
    next: series[SERIES_LENGTH - 1] + diff,
    explanation: `The differences grow by ${growth} each time: ${diffs.map(signed).join(", ")}.`,
  };
}

function buildGeometric(rng: Rng): Built {
  const start = rng.int(2, 9);
  const ratio = rng.pick([2, 3, 3]);
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => start * ratio ** i);
  return {
    series,
    next: start * ratio ** SERIES_LENGTH,
    explanation: `Each number is multiplied by ${ratio}.`,
  };
}

/** x → x × m + c, e.g. 3, 7, 15, 31 (×2 +1). */
function buildMultAdd(rng: Rng): Built {
  let m: number, c: number, start: number;
  // Resample until the series strictly grows (×2 −2 from 2 would repeat 2, 2, 2…).
  do {
    m = rng.pick([2, 2, 3]);
    c = rng.pick([-3, -2, -1, 1, 2, 3, 4]);
    start = rng.int(2, m === 3 ? 4 : 7);
  } while (start * (m - 1) + c <= 0);
  const series = [start];
  for (let i = 1; i < SERIES_LENGTH; i++) series.push(series[i - 1] * m + c);
  return {
    series,
    next: series[SERIES_LENGTH - 1] * m + c,
    explanation: `Each number is multiplied by ${m}, then ${c > 0 ? `${c} is added` : `${-c} is subtracted`}.`,
  };
}

/** Consecutive squares with a constant offset, e.g. 5, 10, 17, 26 (n² + 1). */
function buildSquares(rng: Rng): Built {
  const base = rng.int(2, 8);
  const offset = rng.pick([-3, -2, -1, 1, 2, 3, 5]);
  const f = (n: number) => n * n + offset;
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => f(base + i));
  return {
    series,
    next: f(base + SERIES_LENGTH),
    explanation: `These are consecutive squares ${offset > 0 ? "plus" : "minus"} ${Math.abs(offset)}: ${base}² ${signed(offset)}, ${base + 1}² ${signed(offset)}, …`,
  };
}

function buildCubes(rng: Rng): Built {
  const base = rng.int(1, 4);
  const offset = rng.pick([-2, -1, 0, 1, 2]);
  const f = (n: number) => n ** 3 + offset;
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) => f(base + i));
  return {
    series,
    next: f(base + SERIES_LENGTH),
    explanation:
      offset === 0
        ? `These are consecutive cubes: ${base}³, ${base + 1}³, …`
        : `These are consecutive cubes ${offset > 0 ? "plus" : "minus"} ${Math.abs(offset)}: ${base}³ ${signed(offset)}, ${base + 1}³ ${signed(offset)}, …`,
  };
}

/** Two series woven together; the next term continues the one at odd positions. */
function buildInterleaved(rng: Rng): Built {
  const a = rng.int(2, 20);
  const stepA = rng.int(3, 9);
  const b = rng.int(30, 70);
  const stepB = -rng.int(2, 7);
  const series = Array.from({ length: SERIES_LENGTH }, (_, i) =>
    i % 2 === 0 ? a + stepA * (i / 2) : b + stepB * ((i - 1) / 2)
  );
  const next = b + stepB * ((SERIES_LENGTH - 1) / 2);
  return {
    series,
    next,
    explanation: `Two series are interleaved: one goes ${signed(stepA)} (${a}, ${a + stepA}, …), the other ${signed(stepB)} (${b}, ${b + stepB}, …).`,
  };
}

function buildFibonacciLike(rng: Rng): Built {
  const a0 = rng.int(2, 9);
  const a1 = rng.int(2, 12);
  const series = [a0, a1];
  for (let i = 2; i < SERIES_LENGTH; i++) series.push(series[i - 1] + series[i - 2]);
  return {
    series,
    next: series[SERIES_LENGTH - 1] + series[SERIES_LENGTH - 2],
    explanation: `Each number is the sum of the two before it.`,
  };
}

function buildDistractors(rng: Rng, correct: number, series: number[]): number[] {
  const lastDelta = Math.max(2, Math.abs(series[series.length - 1] - series[series.length - 2]));
  const candidates = [
    correct + lastDelta,
    correct - lastDelta,
    series[series.length - 1] + lastDelta, // repeats the last step, ignoring the pattern
    correct + Math.max(1, Math.round(lastDelta / 2)),
    correct - Math.max(1, Math.round(lastDelta / 3)),
  ];
  const distractors: number[] = [];
  for (const c of rng.shuffle(candidates)) {
    if (c !== correct && !series.includes(c) && !distractors.includes(c)) distractors.push(c);
    if (distractors.length === 3) break;
  }
  while (distractors.length < 3) {
    const jitter = correct + rng.int(-lastDelta * 2 - 3, lastDelta * 2 + 3);
    if (jitter !== correct && !distractors.includes(jitter) && !series.includes(jitter)) {
      distractors.push(jitter);
    }
  }
  return distractors;
}

/**
 * Generate one numerical-series question.
 *
 * @param seed        Any string — use the plain date ("2026-09-24") for the
 *                     daily challenge so it's identical for every user, or
 *                     `${userId}-${category}-${counter}` for free play so
 *                     each user gets their own unique stream of questions.
 * @param difficulty   1 (moderate) to 5 (hardest). Controls which pattern
 *                     families are eligible.
 */
export function generateNumericalSeriesQuestion(
  seed: string,
  difficulty: number = 2
): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const patternType = rng.pick(PATTERNS_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<PatternType, (rng: Rng, difficulty: number) => Built> = {
    arithmetic: buildArithmetic,
    alternating: buildAlternating,
    second_order: buildSecondOrder,
    geometric: buildGeometric,
    mult_add: buildMultAdd,
    squares: buildSquares,
    cubes: buildCubes,
    interleaved: buildInterleaved,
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
