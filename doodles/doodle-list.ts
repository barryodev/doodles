/**
 * One entry in public/doodles.json.
 *
 * name: the doodle's number and title, such as "001-ShapeDrift". It is also the
 *   doodle's folder name and its address on the site.
 * madeOn: the day it was made, written as YYYY-MM-DD.
 */
export interface Doodle {
  name: string;
  madeOn: string;
}

/** The doodles on either side of the one being viewed. */
export interface Neighbours {
  previous: Doodle;
  next: Doodle;
}

/** Downloads the list of published doodles, in the order the file has them. */
export async function fetchDoodles(): Promise<Doodle[]> {
  const response = await fetch("/doodles.json");
  if (!response.ok) {
    throw new Error(`doodles.json answered with status ${response.status}`);
  }
  return response.json();
}

/** Returns a copy of the doodles with the highest number first. */
export function sortNewestFirst(doodles: Doodle[]): Doodle[] {
  // Every number has three digits, so names sort correctly as plain text.
  return doodles.toSorted((first, second) => second.name.localeCompare(first.name));
}

/**
 * Finds the doodles before and after the one being viewed, looping round at
 * both ends of the list.
 *
 * doodles: every published doodle, in any order.
 * currentName: the name of the doodle being viewed.
 *
 * Returns null when there is nowhere else to go: the current doodle is the only
 * one, or it isn't in the list.
 */
export function findNeighbours(doodles: Doodle[], currentName: string): Neighbours | null {
  const oldestFirst = sortNewestFirst(doodles).toReversed();
  const currentPosition = oldestFirst.findIndex((doodle) => doodle.name === currentName);
  if (currentPosition === -1 || oldestFirst.length === 1) {
    return null;
  }

  // at(-1) is the last doodle, which loops << round from the first one.
  const previous = oldestFirst.at(currentPosition - 1)!;
  const nextPosition = (currentPosition + 1) % oldestFirst.length;
  const next = oldestFirst[nextPosition]!;
  return { previous, next };
}
