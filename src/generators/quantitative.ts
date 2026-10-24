/**
 * Quantitative aptitude question generator (supporter-only category).
 *
 * Classic placement-test word problems with parameters chosen so every
 * answer is a whole number:
 *   - percentage      X% of Y
 *   - speed           distance / time → average speed
 *   - profit          cost price + profit % → selling price
 *   - work            two people working together
 *   - ratio           split an amount in a:b, find the larger share
 */

import { createRng, type Rng } from "../lib/rng.ts";

export type GeneratedOption = { id: string; text: string };

export type GeneratedQuestion = {
  category: "quantitative";
  subtype: "percentage" | "speed" | "profit" | "work" | "ratio";
  difficulty: number; // 1-5
  prompt: string;
  options: GeneratedOption[];
  correct_option_id: string;
  explanation: string;
  source: "generated";
  generator_key: "quantitative";
  generator_seed: { seed: string; subtype: string };
};

type Built = { prompt: string; answer: number; unit: string; explanation: string };

function buildPercentage(rng: Rng, difficulty: number): Built {
  const pct = difficulty <= 2 ? rng.pick([15, 30, 35, 45, 65]) : rng.pick([55, 65, 85, 115, 135, 145]);
  const base = rng.int(difficulty <= 2 ? 6 : 12, difficulty <= 2 ? 30 : 60) * 20;
  const answer = (pct * base) / 100;
  return {
    prompt: `What is ${pct}% of ${base}?`,
    answer,
    unit: "",
    explanation: `${pct}% of ${base} = ${base} × ${pct} ÷ 100 = ${answer}.`,
  };
}

function buildSpeed(rng: Rng, difficulty: number): Built {
  const speed = rng.int(difficulty <= 2 ? 7 : 9, difficulty <= 2 ? 14 : 21) * 6;
  const hours = rng.pick(difficulty <= 2 ? [3, 4, 5] : [4, 5, 6, 7]);
  const distance = speed * hours;
  return {
    prompt: `A train covers ${distance} km in ${hours} hours. What is its average speed?`,
    answer: speed,
    unit: " km/h",
    explanation: `Speed = distance ÷ time = ${distance} ÷ ${hours} = ${speed} km/h.`,
  };
}

function buildProfit(rng: Rng, difficulty: number): Built {
  const cost = rng.int(difficulty <= 2 ? 5 : 8, difficulty <= 2 ? 15 : 30) * 20;
  const pct = rng.pick(difficulty <= 2 ? [15, 25, 35] : [35, 45, 55, 65]);
  const answer = cost + (cost * pct) / 100;
  return {
    prompt: `A shopkeeper buys an item for $${cost} and sells it at a ${pct}% profit. What is the selling price?`,
    answer,
    unit: "",
    explanation: `Profit = ${pct}% of $${cost} = $${(cost * pct) / 100}, so the selling price is $${cost} + $${(cost * pct) / 100} = $${answer}.`,
  };
}

// (a, b) pairs whose combined time ab / (a + b) is a whole number of days.
const WORK_PAIRS: [number, number][] = [
  [3, 6], [4, 12], [6, 12], [10, 15], [12, 24], [20, 30], [6, 30], [12, 36], [15, 30], [18, 36],
];

function buildWork(rng: Rng): Built {
  const [a, b] = rng.pick(WORK_PAIRS);
  const answer = (a * b) / (a + b);
  return {
    prompt: `Asha can finish a job in ${a} days and Ben can finish it in ${b} days. How many days will it take if they work together?`,
    answer,
    unit: " days",
    explanation: `Together they do 1/${a} + 1/${b} = ${a + b}/${a * b} of the job per day, so it takes ${a * b} ÷ ${a + b} = ${answer} days.`,
  };
}

function buildRatio(rng: Rng, difficulty: number): Built {
  const [x, y] = rng.pick(difficulty <= 2 ? [[2, 3], [3, 4], [3, 5]] : [[4, 7], [5, 8], [5, 9], [7, 11]]);
  const unit = rng.int(difficulty <= 2 ? 12 : 15, difficulty <= 2 ? 40 : 60);
  const total = (x + y) * unit;
  const answer = y * unit;
  return {
    prompt: `$${total} is shared between two friends in the ratio ${x}:${y}. How much does the friend with the larger share get?`,
    answer,
    unit: "",
    explanation: `There are ${x} + ${y} = ${x + y} parts, each worth $${total} ÷ ${x + y} = $${unit}. The larger share is ${y} × $${unit} = $${answer}.`,
  };
}

const SUBTYPES_BY_DIFFICULTY: Record<number, GeneratedQuestion["subtype"][]> = {
  1: ["percentage", "speed"],
  2: ["percentage", "speed", "ratio"],
  3: ["percentage", "profit", "ratio", "speed"],
  4: ["profit", "work", "ratio"],
  5: ["work", "profit"],
};

function buildDistractors(rng: Rng, answer: number): number[] {
  const step = Math.max(1, Math.round(answer * 0.1));
  const picks = new Set<number>();
  for (const c of [answer + step, answer - step, answer + step * 2, answer - Math.max(1, Math.round(step / 2))]) {
    if (c > 0 && c !== answer) picks.add(c);
    if (picks.size === 3) break;
  }
  while (picks.size < 3) {
    const jitter = answer + rng.int(-step * 3, step * 3);
    if (jitter > 0 && jitter !== answer) picks.add(jitter);
  }
  return Array.from(picks);
}

export function generateQuantitativeQuestion(seed: string, difficulty: number = 2): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const subtype = rng.pick(SUBTYPES_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<GeneratedQuestion["subtype"], (rng: Rng, difficulty: number) => Built> = {
    percentage: buildPercentage,
    speed: buildSpeed,
    profit: buildProfit,
    work: buildWork,
    ratio: buildRatio,
  };

  const { prompt, answer, unit, explanation } = builders[subtype](rng, clampedDifficulty);
  const money = subtype === "profit" || subtype === "ratio";
  const format = (n: number) => (money ? `$${n}` : `${n}${unit}`);

  const values = rng.shuffle([answer, ...buildDistractors(rng, answer)]);
  const optionIds = ["a", "b", "c", "d"];
  const options = values.map((v, i) => ({ id: optionIds[i], text: format(v) }));

  return {
    category: "quantitative",
    subtype,
    difficulty: clampedDifficulty,
    prompt,
    options,
    correct_option_id: options[values.indexOf(answer)].id,
    explanation,
    source: "generated",
    generator_key: "quantitative",
    generator_seed: { seed, subtype },
  };
}
