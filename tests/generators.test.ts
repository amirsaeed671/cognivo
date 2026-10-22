/**
 * Property tests for the question generators: every seed must produce a
 * well-formed, unambiguous question at a moderate-or-harder level.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { generateNumericalSeriesQuestion } from "../src/generators/numericalSeries.ts";
import { generateLogicalPatternQuestion } from "../src/generators/logicalPatterns.ts";
import { generateQuantitativeQuestion } from "../src/generators/quantitative.ts";
import { generateVisualPatternQuestion, type VisualCell } from "../src/generators/visualPatterns.ts";
import { composeDailyGeneratedQuestions } from "../src/generators/dailyChallengeComposer.ts";
import { sprintProblem } from "../src/generators/mentalMath.ts";

const SEEDS_PER_LEVEL = 600;

type Q = { prompt: string; options: { id: string; text: string }[]; correct_option_id: string };

function assertWellFormed(q: Q, label: string) {
  const texts = q.options.map((o) => o.text);
  assert.equal(q.options.length, 4, `${label}: 4 options`);
  assert.equal(new Set(texts).size, 4, `${label}: distinct options ${texts.join("|")}`);
  assert.ok(q.options.some((o) => o.id === q.correct_option_id), `${label}: answer present`);
  assert.ok(!texts.some((t) => /NaN|undefined|Infinity/.test(t)), `${label}: no NaN`);
}

const textGenerators = {
  numerical: generateNumericalSeriesQuestion,
  logical: generateLogicalPatternQuestion,
  quantitative: generateQuantitativeQuestion,
};

for (const [name, generate] of Object.entries(textGenerators)) {
  test(`${name}: well-formed at every level`, () => {
    for (let d = 1; d <= 5; d++) {
      for (let i = 0; i < SEEDS_PER_LEVEL; i++) assertWellFormed(generate(`t-${name}-${d}-${i}`, d), `${name} d${d} #${i}`);
    }
  });

  test(`${name}: deterministic per seed`, () => {
    assert.deepEqual(generate("same-seed", 3), generate("same-seed", 3));
  });
}

test("numerical: no trivial constant-step series", () => {
  for (let d = 1; d <= 5; d++) {
    for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
      const q = generateNumericalSeriesQuestion(`triv-${d}-${i}`, d);
      const nums = q.prompt.split("? ")[1].replace(", ?", "").split(", ").map(Number);
      const diffs = nums.slice(1).map((v, k) => v - nums[k]);
      const constant = diffs.every((x) => x === diffs[0]);
      assert.ok(!(constant && Math.abs(diffs[0]) < 7), `easy series: ${q.prompt}`);
    }
  }
});

test("logical: letter series never +1 counting and never wraps", () => {
  for (let d = 1; d <= 5; d++) {
    for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
      const q = generateLogicalPatternQuestion(`letters-${d}-${i}`, d);
      if (q.subtype !== "letter_series") continue;
      const idx = q.prompt.split("? ")[1].replace(", ?", "").split(", ").map((l) => l.charCodeAt(0) - 65);
      const diffs = idx.slice(1).map((v, k) => v - idx[k]);
      assert.ok(!diffs.every((x) => x === 1), `trivial: ${q.prompt}`);
      assert.ok(idx.every((v) => v >= 0 && v < 26), `wrapped: ${q.prompt}`);
    }
  }
});

test("logical: odd-one-out has a single answer", () => {
  const checks: Record<string, (n: number) => boolean> = {
    prime: (n) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, k) => k + 2).every((k) => n % k),
    square: (n) => Number.isInteger(Math.sqrt(n)),
    m7: (n) => n % 7 === 0,
    m6: (n) => n % 6 === 0,
    m3: (n) => n % 3 === 0,
    even: (n) => n % 2 === 0,
    m5: (n) => n % 5 === 0,
  };
  for (let i = 0; i < 2000; i++) {
    const q = generateLogicalPatternQuestion(`ooo-${i}`, 1 + (i % 4));
    if (q.subtype !== "odd_one_out") continue;
    const answer = Number(q.options.find((o) => o.id === q.correct_option_id)!.text);
    const nums = q.options.map((o) => Number(o.text));
    for (const [rule, f] of Object.entries(checks)) {
      const pass = nums.filter(f);
      const fail = nums.filter((n) => !f(n));
      const single = pass.length === 1 ? pass[0] : fail.length === 1 ? fail[0] : null;
      assert.ok(single === null || single === answer, `${rule} also isolates ${single} in ${nums}`);
    }
  }
});

const SYMMETRY: Record<string, number> = { arrow: 360, heart: 360, triangle: 120, square: 90, diamond: 360, ellipse: 180, star: 72 };
const looks = (c: VisualCell) =>
  c.kind === "grid"
    ? `g${[...c.dots].sort().join(",")}${c.color}`
    : `${c.shape}${c.count}${((c.rotation % SYMMETRY[c.shape]) + SYMMETRY[c.shape]) % SYMMETRY[c.shape]}${c.filled}${c.color}`;

test("visual: four visibly different options, valid tiles", () => {
  for (let d = 1; d <= 5; d++) {
    for (let i = 0; i < SEEDS_PER_LEVEL; i++) {
      const q = generateVisualPatternQuestion(`vis-${d}-${i}`, d);
      assertWellFormed(q, `visual d${d}`);
      assert.equal(q.visual.sequence.length, 4);
      assert.equal(new Set(q.visual.options.map(looks)).size, 4, `look-alike options (${q.subtype})`);
      for (const c of [...q.visual.sequence, ...q.visual.options]) {
        if (c.kind === "icons") assert.ok(c.count >= 1 && c.count <= 6);
        else assert.ok(c.dots.every((p) => p >= 0 && p <= 8));
      }
    }
  }
});

test("daily composer: 6 questions ramping 3 → 5, identical per date", () => {
  const a = composeDailyGeneratedQuestions("2026-10-23");
  assert.equal(a.length, 6);
  assert.deepEqual(a.map((q) => q.difficulty), [3, 3, 4, 4, 5, 5]);
  assert.deepEqual(a, composeDailyGeneratedQuestions("2026-10-23"));
});

test("math sprint: answer among 4 distinct non-negative options", () => {
  for (let i = 0; i < 3000; i++) {
    const p = sprintProblem("sprint-test", i, i % 20);
    assert.equal(new Set(p.options).size, 4);
    assert.ok(p.options.includes(p.answer));
    assert.ok(p.options.every((o) => Number.isInteger(o) && o >= 0), `${p.prompt}: ${p.options}`);
  }
});
