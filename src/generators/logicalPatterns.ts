/**
 * Logical reasoning question generator.
 *
 * Three pattern families, same deterministic-seed approach as
 * numericalSeries.ts:
 *   - letter_series    "what comes next" but with letters (wraps A-Z)
 *   - odd_one_out      given 4 numbers, which one breaks the shared rule
 *   - coding_decoding  simple shift-cipher: given one coded example,
 *                      apply the same shift to a new word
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

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SERIES_LENGTH = 5;

// Short, unique-letter words so shift ciphers stay unambiguous.
const CIPHER_WORDS = [
  "CAT", "DOG", "SUN", "BAT", "RUN", "MAP", "PEN", "BOX",
  "CUP", "HAT", "JAM", "KEY", "LAP", "MUD", "NET", "OWL",
  "PIG", "RAT", "TAP", "WEB",
];

function shiftLetter(letter: string, shift: number): string {
  const idx = ALPHABET.indexOf(letter);
  return ALPHABET[(idx + shift + 260) % 26]; // +260 keeps it positive for negative shifts
}

function shiftWord(word: string, shift: number): string {
  return word
    .split("")
    .map((l) => shiftLetter(l, shift))
    .join("");
}

// ----------------------------------------------------------------------------
// letter_series
// ----------------------------------------------------------------------------
function buildLetterSeries(rng: Rng, difficulty: number) {
  const step = difficulty <= 2 ? rng.pick([1, 2]) : rng.pick([2, 3, 4]);
  const startIdx = rng.int(0, 25);
  const letters = Array.from({ length: SERIES_LENGTH }, (_, i) =>
    ALPHABET[(startIdx + step * i + 260) % 26]
  );
  const next = ALPHABET[(startIdx + step * SERIES_LENGTH + 260) % 26];

  const distractorSet = new Set<string>();
  distractorSet.add(ALPHABET[(startIdx + step * SERIES_LENGTH + 1 + 260) % 26]); // off by one letter
  distractorSet.add(ALPHABET[(startIdx + step * SERIES_LENGTH - 1 + 260) % 26]);
  distractorSet.add(ALPHABET[(startIdx + (step + 1) * SERIES_LENGTH + 260) % 26]); // wrong step
  distractorSet.delete(next);

  const distractors = Array.from(distractorSet).slice(0, 3);
  while (distractors.length < 3) {
    const jitter = ALPHABET[rng.int(0, 25)];
    if (jitter !== next && !distractors.includes(jitter)) distractors.push(jitter);
  }

  return {
    prompt: `What comes next in the series? ${letters.join(", ")}, ?`,
    correctText: next,
    distractors,
    explanation: `Each letter moves ${step} place${step > 1 ? "s" : ""} forward in the alphabet.`,
  };
}

// ----------------------------------------------------------------------------
// odd_one_out
// ----------------------------------------------------------------------------
type OddOneOutRule = "multiples_of_3" | "even" | "perfect_square";

function ruleCheckers(): Record<OddOneOutRule, { test: (n: number) => boolean; label: string }> {
  return {
    multiples_of_3: { test: (n) => n % 3 === 0, label: "a multiple of 3" },
    even: { test: (n) => n % 2 === 0, label: "an even number" },
    perfect_square: {
      test: (n) => Number.isInteger(Math.sqrt(n)),
      label: "a perfect square",
    },
  };
}

/**
 * True if some other rule also splits the four numbers 3-vs-1 but singles
 * out a different number — e.g. 4, 16, 9, 8 under "even" (9 is odd) vs.
 * "perfect square" (8 isn't one). Such sets have two defensible answers.
 */
function isAmbiguous(rule: OddOneOutRule, numbers: number[], outlier: number): boolean {
  const checkers = ruleCheckers();
  return (Object.keys(checkers) as OddOneOutRule[]).some((other) => {
    if (other === rule) return false;
    const passing = numbers.filter(checkers[other].test);
    const failing = numbers.filter((n) => !checkers[other].test(n));
    const singleton = passing.length === 1 ? passing[0] : failing.length === 1 ? failing[0] : null;
    return singleton !== null && singleton !== outlier;
  });
}

function buildOddOneOut(rng: Rng, difficulty: number) {
  const rule = rng.pick<OddOneOutRule>(["multiples_of_3", "even", "perfect_square"]);
  const { test, label } = ruleCheckers()[rule];
  const ceiling = difficulty <= 2 ? 30 : 60;

  let matching: number[] = [];
  let outlier = 0;
  // Rejection-sample until the set has exactly one defensible answer.
  do {
    matching = [];
    while (matching.length < 3) {
      const n = rng.int(2, ceiling);
      if (test(n) && !matching.includes(n)) matching.push(n);
    }
    while (true) {
      const n = rng.int(2, ceiling);
      if (!test(n) && !matching.includes(n)) {
        outlier = n;
        break;
      }
    }
  } while (isAmbiguous(rule, [...matching, outlier], outlier));

  const allNumbers = rng.shuffle([...matching, outlier]);

  return {
    prompt: `Which number does not belong? ${allNumbers.join(", ")}`,
    correctText: String(outlier),
    // The "distractors" here are simply the other three real numbers shown —
    // no separate generation needed, the options ARE the numbers in the prompt.
    distractors: matching.map(String),
    explanation: `Every other number is ${label}; ${outlier} is not.`,
  };
}

// ----------------------------------------------------------------------------
// coding_decoding
// ----------------------------------------------------------------------------
function buildCodingDecoding(rng: Rng, difficulty: number) {
  const shift = difficulty <= 2 ? rng.int(1, 3) : rng.int(2, 5);
  const [exampleWord, targetWord] = rng.shuffle(CIPHER_WORDS).slice(0, 2);
  const exampleCoded = shiftWord(exampleWord, shift);
  const correctCoded = shiftWord(targetWord, shift);

  const distractors = [
    shiftWord(targetWord, shift + 1), // shifted by one too many
    shiftWord(targetWord, shift - 1 === 0 ? shift + 2 : shift - 1), // shifted by one too few
    shiftWord(targetWord, -shift), // shifted the wrong direction
  ].filter((d) => d !== correctCoded);

  return {
    prompt: `If ${exampleWord} is coded as ${exampleCoded}, how is ${targetWord} coded using the same rule?`,
    correctText: correctCoded,
    distractors: distractors.slice(0, 3),
    explanation: `Each letter is shifted forward by ${shift} place${shift > 1 ? "s" : ""} in the alphabet (${exampleWord} → ${exampleCoded}), so the same shift applied to ${targetWord} gives ${correctCoded}.`,
  };
}

// ----------------------------------------------------------------------------
// public API
// ----------------------------------------------------------------------------
const SUBTYPES_BY_DIFFICULTY: Record<number, GeneratedQuestion["subtype"][]> = {
  1: ["letter_series", "odd_one_out"],
  2: ["letter_series", "odd_one_out"],
  3: ["letter_series", "odd_one_out", "coding_decoding"],
  4: ["odd_one_out", "coding_decoding"],
  5: ["coding_decoding"],
};

export function generateLogicalPatternQuestion(
  seed: string,
  difficulty: number = 2
): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const subtype = rng.pick(SUBTYPES_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<GeneratedQuestion["subtype"], (rng: Rng, difficulty: number) => {
    prompt: string;
    correctText: string;
    distractors: string[];
    explanation: string;
  }> = {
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