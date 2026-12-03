// Seeded random numbers for Wordvine: the game uses one small generator so
// screenshot scenes (?shot=...) can replay the exact same game every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one item from an array with a generator, or null when it is empty.
export function pick(rng, items) {
  if (items.length === 0) return null;
  return items[Math.floor(rng() * items.length)];
}

// A fresh generator from a number, a string, or nothing (time-based).
export function makeRng(seed) {
  if (typeof seed === 'number') return mulberry32(seed);
  if (typeof seed === 'string') {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return mulberry32(h);
  }
  return mulberry32((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
}
