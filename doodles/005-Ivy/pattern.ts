import { blockAnimal, placeAnimal, type PlacedAnimal } from "./animal-shape";
import type { AnimalKind } from "./animals";
import { growIvy, type Ivy } from "./ivy";
import { OpenSpace } from "./open-space";
import { seededRandom, type Random } from "../shared/random";

/** Half a panel is this wide, in panel units. The right half mirrors the left. */
export const HALF_WIDTH = 100;

/**
 * Everything random about one print. It covers the left half of a panel, with [0, 0] at the top left.
 * The seed, height and previousKind it was made from always give the same pattern.
 */
export interface Pattern {
  seed: number;
  previousKind: AnimalKind | null;
  animal: PlacedAnimal;
  ivy: Ivy;
  groupCount: number;
}

// A gap with more room than this between the strands would look bald.
const BALD_ROOM = 16;
const MOST_ATTEMPTS = 12;

/** Makes one pattern, which may turn out to have bald patches. */
function tryPattern(random: Random, panelHeight: number, previousKind: AnimalKind | null): { animal: PlacedAnimal; ivy: Ivy } {
  const space = new OpenSpace(HALF_WIDTH, panelHeight);
  const animal = placeAnimal(random, panelHeight, previousKind);
  blockAnimal(space, animal);
  return { animal, ivy: growIvy(space, random, panelHeight) };
}

/** panelHeight is in panel units. previousKind is the last pattern's animal, or null for the first pattern. */
export function createPattern(seed: number, panelHeight: number, previousKind: AnimalKind | null): Pattern {
  const random = seededRandom(seed);
  let best = tryPattern(random, panelHeight, previousKind);
  for (let attempt = 1; attempt < MOST_ATTEMPTS && best.ivy.barestRoom > BALD_ROOM; attempt += 1) {
    const next = tryPattern(random, panelHeight, previousKind);
    if (next.ivy.barestRoom < best.ivy.barestRoom) {
      best = next;
    }
  }
  const groupCount = Math.max(...best.ivy.strands.map((strand) => strand.group)) + 1;
  return { seed, previousKind, ...best, groupCount };
}
