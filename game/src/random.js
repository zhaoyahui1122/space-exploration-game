// Repeatable randomness for VOIDCHART: a mulberry32 stream plus an FNV-1a
// string hash. Every sector is grown from a single seed, so a run can be
// replayed exactly and the staged screenshot scenes never drift.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;

  function draw() {
    state = (state + 0x6d2b79f5) >>> 0;
    let scrambled = state;
    scrambled = Math.imul(scrambled ^ (scrambled >>> 15), scrambled | 1);
    scrambled ^= scrambled + Math.imul(scrambled ^ (scrambled >>> 7), scrambled | 61);
    return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next: draw,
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

// FNV-1a walked over the string's UTF-16 code units, returned unsigned.
export function hashSeed(str) {
  let accumulator = 2166136261;
  let idx = 0;
  while (idx < str.length) {
    accumulator ^= str.charCodeAt(idx);
    accumulator = Math.imul(accumulator, 16777619);
    idx += 1;
  }
  return accumulator >>> 0;
}
