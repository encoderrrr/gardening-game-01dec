// A small seeded random generator, so a ?seed=N game always plays the same
// way and a screenshot scene is reproducible.

export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return {
    /** A float in [0, 1). */
    next() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** true with the given probability. */
    chance(p) {
      return this.next() < p;
    },
    /** One element of an array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
