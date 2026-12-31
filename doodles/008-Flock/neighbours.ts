/** How many of the nearest birds each bird watches. Real starlings watch six or seven, however far away they are. */
export const WATCHED_BIRDS = 7;

// Reused for every search, so that thousands of searches a second don't leave rubbish for the browser to clear away.
const nearestDistances = new Float64Array(WATCHED_BIRDS);

/**
 * Finds the nearest birds to one bird, by comparing it with every other.
 *
 * birdNumber: the bird that is looking.
 * places: x, y and z for each bird in turn, in metres. There must be more than WATCHED_BIRDS birds.
 * watched: the answer goes here, as WATCHED_BIRDS bird numbers for each bird in turn. Only this bird's share changes.
 */
export function findWatchedBirds(birdNumber: number, places: Float32Array, watched: Uint16Array): void {
  const birdCount = places.length / 3;
  const firstSlot = birdNumber * WATCHED_BIRDS;
  const lastRank = WATCHED_BIRDS - 1;
  const ownX = places[birdNumber * 3]!;
  const ownY = places[birdNumber * 3 + 1]!;
  const ownZ = places[birdNumber * 3 + 2]!;
  nearestDistances.fill(Infinity);

  for (let other = 0; other < birdCount; other++) {
    if (other === birdNumber) {
      continue;
    }
    const acrossX = places[other * 3]! - ownX;
    const acrossY = places[other * 3 + 1]! - ownY;
    const acrossZ = places[other * 3 + 2]! - ownZ;
    // Squared distances sort in the same order, and save working out a square root.
    const squaredDistance = acrossX * acrossX + acrossY * acrossY + acrossZ * acrossZ;
    if (squaredDistance >= nearestDistances[lastRank]!) {
      continue;
    }
    // Shuffle the further birds along by one, to make room in the right place.
    let rank = lastRank;
    while (rank > 0 && nearestDistances[rank - 1]! > squaredDistance) {
      nearestDistances[rank] = nearestDistances[rank - 1]!;
      watched[firstSlot + rank] = watched[firstSlot + rank - 1]!;
      rank--;
    }
    nearestDistances[rank] = squaredDistance;
    watched[firstSlot + rank] = other;
  }
}
