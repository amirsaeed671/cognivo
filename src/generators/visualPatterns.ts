/**
 * Visual pattern question generator: "which tile comes next?"
 *
 * Questions are described as data (shape, count, rotation, fill, colour, or
 * dots on a 3×3 grid) and drawn by <VisualCellView>, so they stay
 * deterministic per seed like the other generators. Pattern families:
 *   - rotation        an arrow turns by a fixed angle each step
 *   - count_shape     the number of shapes grows/shrinks while the shape alternates
 *   - rotation_fill   a shape turns 90° while its fill alternates solid/outline
 *   - grid_walk       a dot walks around the edge of a 3×3 grid
 *   - grid_two        two dots walk the edge in opposite directions
 *   - multi_cycle     shape cycles every 3 steps while colour cycles every 2
 *   - rotation_accel  an arrow turns by 45°, then 90°, then 135°, …
 *
 * Distractors each break exactly one rule, and every candidate is compared
 * after accounting for rotational symmetry, so no two options look alike.
 */

import { createRng, type Rng } from "../lib/rng.ts";

export type ColorName = "purple" | "amber" | "green" | "red";
export type Shape = "arrow" | "triangle" | "square" | "ellipse" | "star" | "heart" | "diamond";

export type IconCell = {
  kind: "icons";
  shape: Shape;
  count: number; // 1-6
  rotation: number; // degrees, clockwise
  filled: boolean;
  color: ColorName;
};
export type GridCell = { kind: "grid"; dots: number[]; color: ColorName }; // positions 0-8, row-major
export type VisualCell = IconCell | GridCell;

/** sequence: the tiles shown before "?"; options: drawn in the same order as `options` ids. */
export type VisualPuzzle = { sequence: VisualCell[]; options: VisualCell[] };

export type GeneratedQuestion = {
  category: "visual";
  subtype: "rotation" | "count_shape" | "rotation_fill" | "grid_walk" | "grid_two" | "multi_cycle" | "rotation_accel";
  difficulty: number;
  prompt: string;
  options: { id: string; text: string }[];
  correct_option_id: string;
  explanation: string;
  visual: VisualPuzzle;
  source: "generated";
  generator_key: "visualPatterns";
  generator_seed: { seed: string; subtype: string };
};

const SEQUENCE_LENGTH = 4;
const COLORS: ColorName[] = ["purple", "amber", "green", "red"];
// Clockwise walk around the edge of a 3×3 grid (centre excluded).
const BORDER = [0, 1, 2, 5, 8, 7, 6, 3];

const mod = (n: number, m: number) => ((n % m) + m) % m;

const icon = (partial: Partial<IconCell> & Pick<IconCell, "shape">): IconCell => ({
  kind: "icons",
  count: 1,
  rotation: 0,
  filled: true,
  color: "purple",
  ...partial,
});

/** Identity of a cell as the eye sees it (rotation symmetry folded in). */
function visualKey(cell: VisualCell): string {
  if (cell.kind === "grid") return `g:${[...cell.dots].sort((a, b) => a - b).join(",")}:${cell.color}`;
  const symmetry: Record<Shape, number> = {
    arrow: 360,
    heart: 360,
    triangle: 120,
    square: 90,
    diamond: 360,
    ellipse: 180,
    star: 72,
  };
  const rot = mod(cell.rotation, symmetry[cell.shape]);
  return `i:${cell.shape}:${cell.count}:${rot}:${cell.filled}:${cell.color}`;
}

type Built = { sequence: VisualCell[]; answer: VisualCell; candidates: VisualCell[]; explanation: string };

function buildRotation(rng: Rng, difficulty: number): Built {
  const step = rng.pick(difficulty <= 1 ? [45, 90, -45] : [45, 135, -90, -135]);
  const start = rng.pick([0, 45, 90, 135, 180, 225, 270, 315]);
  const color = rng.pick(COLORS);
  const at = (i: number) => icon({ shape: "arrow", rotation: mod(start + step * i, 360), color });
  const answer = at(SEQUENCE_LENGTH);
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      at(SEQUENCE_LENGTH - 1), // no turn
      icon({ ...answer, rotation: mod(answer.rotation + 45, 360) }),
      icon({ ...answer, rotation: mod(answer.rotation - 45, 360) }),
      icon({ ...answer, rotation: mod(answer.rotation + 180, 360) }),
    ],
    explanation: `The arrow turns ${Math.abs(step)}° ${step > 0 ? "clockwise" : "anticlockwise"} each step.`,
  };
}

function buildCountShape(rng: Rng): Built {
  const [a, b] = rng.shuffle<Shape>(["square", "ellipse", "star", "heart", "diamond", "triangle"]).slice(0, 2);
  const growing = rng.next() < 0.6;
  const startCount = growing ? 1 : 6;
  const dir = growing ? 1 : -1;
  const color = rng.pick(COLORS);
  const at = (i: number) => icon({ shape: i % 2 === 0 ? a : b, count: startCount + dir * i, color });
  const answer = at(SEQUENCE_LENGTH);
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      icon({ ...answer, shape: b }), // right count, wrong shape
      icon({ ...answer, count: answer.count + dir }), // skipped a step
      icon({ ...answer, count: answer.count - dir }), // repeated the last count
      icon({ ...answer, shape: b, count: answer.count + dir }),
    ],
    explanation: `The number of shapes ${growing ? "goes up" : "goes down"} by one each step, and the shape alternates between ${a} and ${b}.`,
  };
}

function buildRotationFill(rng: Rng): Built {
  const shape = rng.pick<Shape>(["arrow", "triangle", "heart"]);
  const step = rng.pick([90, -90]);
  const start = rng.pick([0, 90, 180, 270]);
  const color = rng.pick(COLORS);
  const at = (i: number) =>
    icon({ shape, rotation: mod(start + step * i, 360), filled: i % 2 === 0, color });
  const answer = at(SEQUENCE_LENGTH);
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      icon({ ...answer, filled: !answer.filled }),
      icon({ ...answer, rotation: mod(answer.rotation + 180, 360) }),
      icon({ ...answer, rotation: mod(answer.rotation - step, 360), filled: !answer.filled }),
      icon({ ...answer, rotation: mod(answer.rotation + step, 360) }),
    ],
    explanation: `The shape turns 90° ${step > 0 ? "clockwise" : "anticlockwise"} each step while alternating between solid and outline.`,
  };
}

function buildGridWalk(rng: Rng): Built {
  const step = rng.pick([1, 2, 3, -1, -2]);
  const start = rng.int(0, 7);
  const color = rng.pick(COLORS);
  const at = (i: number): GridCell => ({ kind: "grid", dots: [BORDER[mod(start + step * i, 8)]], color });
  const answer = at(SEQUENCE_LENGTH);
  const pos = mod(start + step * SEQUENCE_LENGTH, 8);
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      { kind: "grid", dots: [BORDER[mod(pos + 1, 8)]], color },
      { kind: "grid", dots: [BORDER[mod(pos - 1, 8)]], color },
      { kind: "grid", dots: [BORDER[mod(pos - 2 * step, 8)]], color }, // walked the wrong way
      { kind: "grid", dots: [4], color },
    ],
    explanation: `The dot moves ${Math.abs(step)} square${Math.abs(step) > 1 ? "s" : ""} ${step > 0 ? "clockwise" : "anticlockwise"} around the edge each step.`,
  };
}

function buildGridTwo(rng: Rng): Built {
  for (;;) {
    const s1 = rng.pick([1, 2]);
    const s2 = -rng.pick([1, 2, 3]);
    const p1 = rng.int(0, 7);
    const p2 = rng.int(0, 7);
    const color = rng.pick(COLORS);
    const dotsAt = (i: number) => [BORDER[mod(p1 + s1 * i, 8)], BORDER[mod(p2 + s2 * i, 8)]];
    const frames = Array.from({ length: SEQUENCE_LENGTH + 1 }, (_, i) => dotsAt(i));
    // Two dots landing on the same square would hide one of them — resample.
    if (frames.some(([x, y]) => x === y)) continue;
    const at = (i: number): GridCell => ({ kind: "grid", dots: frames[i], color });
    const [n1, n2] = [mod(p1 + s1 * SEQUENCE_LENGTH, 8), mod(p2 + s2 * SEQUENCE_LENGTH, 8)];
    const grid = (a: number, b: number): GridCell => ({ kind: "grid", dots: [BORDER[a], BORDER[b]], color });
    return {
      sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
      answer: at(SEQUENCE_LENGTH),
      candidates: [
        grid(mod(n1 + 1, 8), n2),
        grid(n1, mod(n2 - 1, 8)),
        grid(mod(n1 - 2 * s1, 8), n2), // first dot reversed
        grid(n1, mod(n2 - 2 * s2, 8)), // second dot reversed
        grid(mod(n1 + 1, 8), mod(n2 + 1, 8)),
      ],
      explanation: `One dot moves ${s1} clockwise and the other ${-s2} anticlockwise around the edge each step.`,
    };
  }
}

function buildMultiCycle(rng: Rng, difficulty: number): Built {
  const shapes = rng.shuffle<Shape>(["square", "ellipse", "star", "heart", "diamond", "triangle"]).slice(0, 3);
  const colors = rng.shuffle(COLORS).slice(0, 2);
  const withFill = difficulty >= 5;
  const at = (i: number) =>
    icon({
      shape: shapes[i % 3],
      color: colors[i % 2],
      filled: withFill ? i % 4 < 2 : true,
      count: 1,
    });
  const answer = at(SEQUENCE_LENGTH);
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      icon({ ...answer, color: colors[1] }),
      icon({ ...answer, shape: shapes[2] }),
      icon({ ...answer, shape: shapes[0] }),
      icon({ ...answer, shape: shapes[2], color: colors[1] }),
      icon({ ...answer, filled: !answer.filled }),
    ],
    explanation: `The shape repeats every three steps (${shapes.join(" → ")}) while the colour alternates every step${withFill ? ", and the fill switches every two steps" : ""}.`,
  };
}

function buildRotationAccel(rng: Rng): Built {
  const start = rng.pick([0, 45, 90, 135, 180, 225, 270, 315]);
  const dir = rng.pick([1, -1]);
  const color = rng.pick(COLORS);
  // Cumulative turns: 0, 45, 135, 270, 450 (= +45, +90, +135, +180).
  const turns = [0, 45, 135, 270, 450];
  const at = (i: number) => icon({ shape: "arrow", rotation: mod(start + dir * turns[i], 360), color });
  const answer = at(SEQUENCE_LENGTH);
  const last = start + dir * turns[SEQUENCE_LENGTH - 1];
  return {
    sequence: Array.from({ length: SEQUENCE_LENGTH }, (_, i) => at(i)),
    answer,
    candidates: [
      icon({ ...answer, rotation: mod(last + dir * 135, 360) }), // repeated the last turn
      icon({ ...answer, rotation: mod(last + dir * 90, 360) }),
      icon({ ...answer, rotation: mod(last + dir * 225, 360) }),
      icon({ ...answer, rotation: mod(last, 360) }),
    ],
    explanation: `The arrow turns ${dir > 0 ? "clockwise" : "anticlockwise"} by 45° more each time: 45°, 90°, 135°, so next is 180°.`,
  };
}

const SUBTYPES_BY_DIFFICULTY: Record<number, GeneratedQuestion["subtype"][]> = {
  1: ["rotation", "count_shape"],
  2: ["rotation", "count_shape", "rotation_fill"],
  3: ["rotation_fill", "grid_walk", "multi_cycle"],
  4: ["grid_walk", "grid_two", "multi_cycle", "rotation_accel"],
  5: ["grid_two", "multi_cycle", "rotation_accel"],
};

export function generateVisualPatternQuestion(seed: string, difficulty: number = 2): GeneratedQuestion {
  const rng = createRng(seed);
  const clampedDifficulty = Math.min(5, Math.max(1, Math.round(difficulty)));
  const subtype = rng.pick(SUBTYPES_BY_DIFFICULTY[clampedDifficulty]);

  const builders: Record<GeneratedQuestion["subtype"], (rng: Rng, d: number) => Built> = {
    rotation: buildRotation,
    count_shape: buildCountShape,
    rotation_fill: buildRotationFill,
    grid_walk: buildGridWalk,
    grid_two: buildGridTwo,
    multi_cycle: buildMultiCycle,
    rotation_accel: buildRotationAccel,
  };
  const { sequence, answer, candidates, explanation } = builders[subtype](rng, clampedDifficulty);

  // Keep three distractors that look different from the answer and each other.
  const seen = new Set([visualKey(answer)]);
  const distractors: VisualCell[] = [];
  for (const c of rng.shuffle(candidates)) {
    if (c.kind === "icons" && (c.count < 1 || c.count > 6)) continue;
    const key = visualKey(c);
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(c);
    if (distractors.length === 3) break;
  }
  // Fallback: recolour the answer until three distinct options exist.
  for (const color of COLORS) {
    if (distractors.length === 3) break;
    const recoloured = { ...answer, color } as VisualCell;
    const key = visualKey(recoloured);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(recoloured);
    }
  }

  const cells = rng.shuffle([answer, ...distractors]);
  const labels = ["A", "B", "C", "D"];
  const optionIds = ["a", "b", "c", "d"];
  const options = cells.map((_, i) => ({ id: optionIds[i], text: labels[i] }));

  return {
    category: "visual",
    subtype,
    difficulty: clampedDifficulty,
    prompt: "Which tile comes next in the pattern?",
    options,
    correct_option_id: optionIds[cells.indexOf(answer)],
    explanation,
    visual: { sequence, options: cells },
    source: "generated",
    generator_key: "visualPatterns",
    generator_seed: { seed, subtype },
  };
}
