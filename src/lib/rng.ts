/**
 * Seeded random number generator (mulberry32).
 *
 * Math.random() can't be seeded, which is a problem for the daily challenge:
 * every user needs to see the exact same questions on a given day, which
 * means generation has to be deterministic from a seed (e.g. the date
 * string "2026-09-24") rather than truly random each time it runs.
 *
 * Usage:
 *   const rng = createRng("2026-09-24");
 *   rng.int(1, 10)       // deterministic pseudo-random int in [1, 10]
 *   rng.pick([a, b, c])  // deterministic pick from an array
 */

export type Rng = {
  next: () => number; // float in [0, 1)
  int: (min: number, max: number) => number; // inclusive int in [min, max]
  pick: <T>(arr: T[]) => T;
  shuffle: <T>(arr: T[]) => T[];
};

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash an arbitrary string seed (e.g. a date, or `${date}-${userId}`) into a 32-bit int. */
function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (Math.imul(31, h) + seed.charCodeAt(i)) | 0;
  }
  return h;
}

export function createRng(seed: string | number): Rng {
  const numericSeed = typeof seed === "string" ? hashSeed(seed) : seed;
  const next = mulberry32(numericSeed);

  const int = (min: number, max: number) =>
    Math.floor(next() * (max - min + 1)) + min;

  const pick = <T,>(arr: T[]): T => arr[int(0, arr.length - 1)];

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  return { next, int, pick, shuffle };
}