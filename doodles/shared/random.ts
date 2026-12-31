/** Gives the next random number, from 0 up to but not including 1. */
export type Random = () => number;

/**
 * Makes a random number source that always gives the same numbers for the same seed.
 * A pattern can then be worked out again, for example when the window changes size.
 */
export function seededRandom(seed: number): Random {
  // This is the well-known "mulberry32" generator. The constants come from it.
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomBetween(random: Random, lowest: number, highest: number): number {
  return lowest + random() * (highest - lowest);
}

export function pickOne<Item>(random: Random, items: Item[]): Item {
  return items[Math.floor(random() * items.length)]!;
}
