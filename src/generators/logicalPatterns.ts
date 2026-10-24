/**
 * Logical reasoning question generator.
 *
 * Three pattern families, same deterministic-seed approach as
 * numericalSeries.ts:
 *   - letter_series    "what comes next" with letters — fixed steps of 2+,
 *                      backward series, growing steps, two interleaved
 *                      series. Never wraps past Z, and never trivial
 *                      A, B, C, D → E counting.
 *   - odd_one_out      given 4 numbers, which one breaks the shared rule
 *                      (primes, squares, multiples of 6 or 7) — rejecting
 *                      sets with a second defensible answer or a giveaway
 *                      odd/even split
 *   - coding_decoding  letter-shift ciphers: given one coded example,
 *                      apply the same rule to a new word; harder levels
 *                      reverse the word or alternate the shift direction
 */

import { createRng, type Rng } from "../lib/rng.ts";

export type GeneratedOption = { id: string; text: string };

export type GeneratedQuestion = {
  category: "logical";
  subtype: "letter_series" | "odd_one_out" | "coding_decoding";
  difficulty: number; // 1-5
  prompt: string;
  options: GeneratedOption[];
  correct_option_id: string;
  explanation: string;
  source: "generated";
  generator_key: "logicalPatterns";
  generator_seed: { seed: string; subtype: string };
};

type Built = { prompt: string; correctText: string; distractors: string[]; explanation: string };

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SERIES_LENGTH = 5;

// Words with no repeated letters, so ciphers stay unambiguous.
const WORDS_3 = [
  "CAT", "DOG", "SUN", "BAT", "RUN", "MAP", "PEN", "BOX", "CUP", "HAT",
  "JAM", "KEY", "LAP", "MUD", "NET", "OWL", "PIG", "RAT", "TAP", "WEB",
];
const WORDS_4 = [
  "MILK", "FORT", "WAND", "CRAB", "PLUM", "JUMP", "GOLD", "BRIM", "DUSK", "FERN",
  "SALT", "HUNT", "LAMP", "DRUM", "WOLF", "CORN", "SLIP", "BEAK", "MINT", "FROG",
];

const letter = (i: number) => ALPHABET[((i % 26) + 26) % 26];

function shiftWord(word: string, shift: number): string {
  return word
    .split("")
    .map((l) => letter(ALPHABET.indexOf(l) + shift))
    .join("");
}

/** Fills up to 3 distinct distractors that differ from the answer. */
function finalizeDistractors(rng: Rng, correct: string, candidates: string[], filler: () => string): string[] {
  const out: string[] = [];
  for (const c of candidates) {
    if (c !== correct && !out.includes(c)) out.push(c);
    if (out.length === 3) return out;
  }
  for (let guard = 0; out.length < 3 && guard < 200; guard++) {
    const f = filler();
    if (f !== correct && !out.includes(f)) out.push(f);
  }
  return out;
}

// ----------------------------------------------------------------------------
// letter_series
// ----------------------------------------------------------------------------
type LetterPattern = "fixed" | "backward" | "growing" | "interleaved";

const LETTER_PATTERNS: Record<number, LetterPattern[]> = {
  1: ["fixed"],
  2: ["fixed", "backward", "growing"],
  3: ["backward", "growing", "interleaved"],
  4: ["growing", "interleaved"],
  5: ["interleaved", "growing"],
};

function buildLetterSeries(rng: Rng, difficulty: number): Built {
  const pattern = rng.pick(LETTER_PATTERNS[difficulty]);
  let indices: number[];
  let next: number;
  let explanation: string;
  let wrongRule: number; // a plausible mistake, e.g. continuing with the last step

  if (pattern === "fixed" || pattern === "backward") {
    const step = rng.pick(difficulty <= 2 ? [2, 3, 4] : [3, 4, 5]);
    const dir = pattern === "backward" ? -1 : 1;
    const span = step * SERIES_LENGTH;
    const start = dir === 1 ? rng.int(0, 25 - span) : rng.int(span, 25);
    indices = Array.from({ length: SERIES_LENGTH }, (_, i) => start + dir * step * i);
    next = start + dir * step * SERIES_LENGTH;
    wrongRule = next + dir;
    explanation = `Each letter moves ${step} places ${dir === 1 ? "forward" : "backward"} in the alphabet.`;
  } else if (pattern === "growing") {
    const firstStep = rng.pick(difficulty <= 3 ? [1, 2] : [2, 3]);
    const steps = Array.from({ length: SERIES_LENGTH }, (_, i) => firstStep + i);
    const span = steps.reduce((a, b) => a + b, 0);
    const start = rng.int(0, 25 - span);
    indices = [start];
    for (let i = 0; i < SERIES_LENGTH - 1; i++) indices.push(indices[i] + steps[i]);
    next = indices[SERIES_LENGTH - 1] + steps[SERIES_LENGTH - 1];
    wrongRule = indices[SERIES_LENGTH - 1] + steps[SERIES_LENGTH - 2]; // repeats the last gap
    explanation = `The gaps grow by one each time: ${steps.map((s) => `+${s}`).join(", ")}.`;
  } else {
    // Two series woven together: odd positions go forward, even positions backward.
    const p = rng.pick([2, 3]);
    const q = rng.pick([1, 2, 3]);
    const a = rng.int(0, 25 - 2 * p);
    const b = rng.int(3 * q, 25);
    indices = [a, b, a + p, b - q, a + 2 * p];
    next = b - 2 * q;
    wrongRule = a + 3 * p; // continues the wrong strand
    explanation = `Two series alternate: ${letter(a)}, ${letter(a + p)}, ${letter(a + 2 * p)} moves +${p}; ${letter(b)}, ${letter(b - q)} moves −${q}, so next is ${letter(next)}.`;
  }

  const correctText = letter(next);
  const distractors = finalizeDistractors(
    rng,
    correctText,
    rng.shuffle([letter(next + 1), letter(next - 1), letter(wrongRule), letter(next + 2)]).filter(
      (l) => !indices.map(letter).includes(l)
    ),
    () => ALPHABET[rng.int(0, 25)]
  );

  return {
    prompt: `What comes next in the series? ${indices.map(letter).join(", ")}, ?`,
    correctText,
    distractors,
    explanation,
  };
}

// ----------------------------------------------------------------------------
// odd_one_out
// ----------------------------------------------------------------------------
type Rule =
  | "prime"
  | "perfect_square"
  | "multiple_of_7"
  | "multiple_of_6"
  | "multiple_of_3"
  | "even"
  | "multiple_of_5";

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

const RULES: Record<Rule, { test: (n: number) => boolean; label: string }> = {
  prime: { test: isPrime, label: "a prime number" },
  perfect_square: { test: (n) => Number.isInteger(Math.sqrt(n)), label: "a perfect square" },
  multiple_of_7: { test: (n) => n % 7 === 0, label: "a multiple of 7" },
  multiple_of_6: { test: (n) => n % 6 === 0, label: "a multiple of 6" },
  multiple_of_3: { test: (n) => n % 3 === 0, label: "a multiple of 3" },
  even: { test: (n) => n % 2 === 0, label: "an even number" },
  multiple_of_5: { test: (n) => n % 5 === 0, label: "a multiple of 5" },
};

// The rules a question can be built on; the rest only guard against giveaways.
const QUESTION_RULES: Rule[] = ["prime", "perfect_square", "multiple_of_7", "multiple_of_6"];
const GIVEAWAY_RULES: Rule[] = ["even", "multiple_of_5"];

/** The single number a rule isolates in a 3-vs-1 split, or null. */
function singleton(rule: Rule, numbers: number[]): number | null {
  const passing = numbers.filter(RULES[rule].test);
  const failing = numbers.filter((n) => !RULES[rule].test(n));
  if (passing.length === 1) return passing[0];
  if (failing.length === 1) return failing[0];
  return null;
}

/**
 * Rejects sets with two defensible answers (another rule isolates a
 * different number) and, where possible, sets an obvious rule like odd/even
 * already gives away — those would make the question trivially easy.
 */
function isAcceptable(rule: Rule, numbers: number[], outlier: number, strict: boolean): boolean {
  for (const other of Object.keys(RULES) as Rule[]) {
    if (other === rule) continue;
    const s = singleton(other, numbers);
    if (s !== null && s !== outlier) return false;
    if (strict && s !== null && GIVEAWAY_RULES.includes(other)) return false;
  }
  return true;
}

function buildOddOneOut(rng: Rng, difficulty: number): Built {
  const rule = rng.pick(QUESTION_RULES);
  const { test, label } = RULES[rule];
  const ceiling = difficulty <= 2 ? 60 : 100;

  let matching: number[] = [];
  let outlier = 0;
  for (let attempt = 0; ; attempt++) {
    matching = [];
    while (matching.length < 3) {
      const n = rng.int(2, ceiling);
      if (test(n) && !matching.includes(n)) matching.push(n);
    }
    do outlier = rng.int(2, ceiling);
    while (test(outlier) || matching.includes(outlier));
    // After many tries, settle for "unambiguous" even if a giveaway remains.
    if (isAcceptable(rule, [...matching, outlier], outlier, attempt < 300)) break;
  }

  const allNumbers = rng.shuffle([...matching, outlier]);
  return {
    prompt: `Which number does not belong? ${allNumbers.join(", ")}`,
    correctText: String(outlier),
    // The options ARE the four numbers in the prompt.
    distractors: matching.map(String),
    explanation: `Every other number is ${label}; ${outlier} is not.`,
  };
}

// ----------------------------------------------------------------------------
// coding_decoding
// ----------------------------------------------------------------------------
type CipherKind = "shift" | "reverse_shift" | "alternating";

function encode(word: string, kind: CipherKind, shift: number): string {
  if (kind === "reverse_shift") return shiftWord(word.split("").reverse().join(""), shift);
  if (kind === "alternating") {
    return word
      .split("")
      .map((l, i) => letter(ALPHABET.indexOf(l) + (i % 2 === 0 ? shift : -shift)))
      .join("");
  }
  return shiftWord(word, shift);
}

function buildCodingDecoding(rng: Rng, difficulty: number): Built {
  const kind: CipherKind =
    difficulty <= 2 ? "shift" : difficulty === 3 ? rng.pick(["shift", "reverse_shift"]) : rng.pick(["reverse_shift", "alternating"]);
  const shift = difficulty <= 2 ? rng.int(2, 4) : rng.int(3, 6);
  const words = difficulty <= 2 ? WORDS_3 : WORDS_4;
  const [exampleWord, targetWord] = rng.shuffle(words).slice(0, 2);
  const exampleCoded = encode(exampleWord, kind, shift);
  const correctCoded = encode(targetWord, kind, shift);

  const candidates = [
    encode(targetWord, kind, shift + 1),
    encode(targetWord, kind, shift - 1),
    encode(targetWord, kind, -shift),
    kind === "shift" ? encode(targetWord, "reverse_shift", shift) : shiftWord(targetWord, shift),
  ];
  const distractors = finalizeDistractors(rng, correctCoded, rng.shuffle(candidates), () =>
    encode(targetWord, kind, rng.int(1, 9))
  );

  const ruleText =
    kind === "shift"
      ? `each letter moves ${shift} places forward`
      : kind === "reverse_shift"
        ? `the word is reversed, then each letter moves ${shift} places forward`
        : `letters alternate between moving ${shift} forward and ${shift} backward`;

  return {
    prompt: `If ${exampleWord} is coded as ${exampleCoded}, how is ${targetWord} coded using the same rule?`,
    correctText: correctCoded,
    distractors,
    explanation: `In this code ${ruleText} (${exampleWord} → ${exampleCoded}), so ${targetWord} → ${correctCoded}.`,
  };
}

// ----------------------------------------------------------------------------
// public API
// ----------------------------------------------------------------------------
const SUBTYPES_BY_DIFFICULTY: Record<number, GeneratedQuestion["subtype"][]> = {
  1: ["letter_series", "odd_one_out", "coding_decoding"],
  2: ["letter_series", "odd_one_out", "coding_decoding"],
  3: ["letter_series", "odd_one_out", "coding_decoding"],
  4: ["letter_series", "odd_one_out", "coding_decoding"],
  5: ["letter_series", "coding_decoding"],
};

export function generateLogicalPatternQuestion(
  seed: string,
  difficulty: number = 2
): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const subtype = rng.pick(SUBTYPES_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<GeneratedQuestion["subtype"], (rng: Rng, difficulty: number) => Built> = {
    letter_series: buildLetterSeries,
    odd_one_out: buildOddOneOut,
    coding_decoding: buildCodingDecoding,
  };

  const { prompt, correctText, distractors, explanation } = builders[subtype](rng, clampedDifficulty);

  const allTexts = rng.shuffle([correctText, ...distractors.slice(0, 3)]);
  const optionIds = ["a", "b", "c", "d"];
  const options: GeneratedOption[] = allTexts.map((text, i) => ({
    id: optionIds[i],
    text,
  }));
  const correctOptionId = options[allTexts.indexOf(correctText)].id;

  return {
    category: "logical",
    subtype,
    difficulty: clampedDifficulty,
    prompt,
    options,
    correct_option_id: correctOptionId,
    explanation,
    source: "generated",
    generator_key: "logicalPatterns",
    generator_seed: { seed, subtype },
  };
}
