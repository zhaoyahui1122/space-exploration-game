// Deterministic pseudo-random helpers for VOIDCHART — one seeded stream.
//
// World generation draws everything from one seeded stream (mulberry32) so a
// given seed always builds the same sector. Gameplay effects (particles,
// audio noise) use Math.random instead and are deliberately not reproducible.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;

  // One mulberry32 step; every helper below consumes exactly one of these.
  function draw() {
    state = (state + 0x6d2b79f5) >>> 0;
    let scrambled = state;
    scrambled = Math.imul(scrambled ^ (scrambled >>> 15), scrambled | 1);
    scrambled ^= scrambled + Math.imul(scrambled ^ (scrambled >>> 7), scrambled | 61);
    return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next() {
      return draw();
    },
    range(low, high) {
      return low + (high - low) * draw();
    },
    int(low, high) {
      return Math.floor(low + draw() * (high - low + 1));
    },
    pick(items) {
      return items[Math.floor(draw() * items.length)];
    },
    chance(probability) {
      return draw() < probability;
    },
  };
}

// FNV-1a over UTF-16 code units; turns a seed word into a 32-bit seed.
export function hashSeed(str) {
  let accumulator = 2166136261;
  for (let i = 0; i < str.length; i++) {
    accumulator ^= str.charCodeAt(i);
    accumulator = Math.imul(accumulator, 16777619);
  }
  return accumulator >>> 0;
}
