// Sunset Strikers — a tiny seeded random generator.
//
// The whole match can be replayed from one seed: screenshots use a
// fixed seed so the same scene renders the same way every time, and
// live play seeds from the clock so no two matches feel alike.

// mulberry32: small, fast, and good enough for a game.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from the generator.
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array.
export function randomPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A number in [min, max).
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}
