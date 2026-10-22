/**
 * Mental arithmetic problems for the 60-second Math sprint.
 *
 * Difficulty climbs with the number already solved in the sprint, so a
 * strong run moves from two-digit addition to multiplication, division,
 * percentages and squares. Seeded like the other generators, so a sprint can
 * be replayed exactly.
 */

import { createRng, type Rng } from "../lib/rng.ts";

export type SprintProblem = {
  prompt: string; // e.g. "47 + 38"
  options: number[]; // 4 distinct answers, shuffled
  answer: number;
};

type Built = { prompt: string; answer: number };

function addSub(rng: Rng): Built {
  const a = rng.int(23, 89);
  const b = rng.int(14, 69);
  return rng.next() < 0.5 ? { prompt: `${a} + ${b}`, answer: a + b } : { prompt: `${a + b} − ${b}`, answer: a };
}

function multiplyDivide(rng: Rng): Built {
  const a = rng.int(3, 12);
  const b = rng.int(6, 15);
  return rng.next() < 0.6 ? { prompt: `${a} × ${b}`, answer: a * b } : { prompt: `${a * b} ÷ ${a}`, answer: b };
}

function hard(rng: Rng): Built {
  switch (rng.int(0, 3)) {
    case 0: {
      const a = rng.int(13, 49);
      const b = rng.int(3, 9);
      return { prompt: `${a} × ${b}`, answer: a * b };
    }
    case 1: {
      const pct = rng.pick([15, 25, 35, 45, 75]);
      const base = rng.int(2, 16) * 20;
      return { prompt: `${pct}% of ${base}`, answer: (pct * base) / 100 };
    }
    case 2: {
      const n = rng.int(11, 25);
      return { prompt: `${n}²`, answer: n * n };
    }
    default: {
      // a > b always, so the answer (and every distractor) stays positive.
      const a = rng.int(220, 480);
      const b = rng.int(65, 199);
      return { prompt: `${a} − ${b}`, answer: a - b };
    }
  }
}

/** Near-miss distractors: off by one, off by ten, swapped digits. */
function distractors(rng: Rng, answer: number): number[] {
  const swapped = Number(String(answer).split("").reverse().join(""));
  const pool = [answer + 1, answer - 1, answer + 10, answer - 10, answer + 2, swapped];
  const out: number[] = [];
  for (const c of rng.shuffle(pool)) {
    if (c !== answer && c >= 0 && !out.includes(c)) out.push(c);
    if (out.length === 3) break;
  }
  for (let k = 1; out.length < 3; k++) {
    // Deterministic fallback that always terminates: answer+3, answer+4, …
    const c = answer + 2 + k;
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

/** The `index`-th problem of a sprint; `solved` (correct so far) sets the tier. */
export function sprintProblem(seed: string, index: number, solved: number): SprintProblem {
  const rng = createRng(`${seed}-${index}`);
  const built = solved < 5 ? addSub(rng) : solved < 12 ? (rng.next() < 0.7 ? multiplyDivide(rng) : addSub(rng)) : hard(rng);
  return {
    prompt: built.prompt,
    answer: built.answer,
    options: rng.shuffle([built.answer, ...distractors(rng, built.answer)]),
  };
}
