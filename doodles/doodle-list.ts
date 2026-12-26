/**
 * One entry in public/doodles.json.
 *
 * folder: the doodle's folder name, which is also its address on the site.
 * title: the name shown to readers.
 * madeOn: the day it was made, written as YYYY-MM-DD.
 */
export interface Doodle {
  folder: string;
  title: string;
  madeOn: string;
}

/** Returns a copy of the doodles with the most recently made first. */
export function sortNewestFirst(doodles: Doodle[]): Doodle[] {
  // Dates written as YYYY-MM-DD sort correctly as plain text.
  return doodles.toSorted((first, second) => second.madeOn.localeCompare(first.madeOn));
}
