import { MathUtils, Vector3 } from "three";

/**
 * The opening, which starts close to one bird and slowly pulls back to the whole flock.
 *
 * holdSeconds: how long to stay close to the bird.
 * pullBackSeconds: how long it then takes to reach the full view.
 */
export interface Opening {
  holdSeconds: number;
  pullBackSeconds: number;
}

/** How far through the pull-back the view is, from 0 (close to the bird) to 1 (the full view). It starts and ends gently. */
export function pullBackProgress(opening: Opening, secondsShown: number): number {
  const secondsPullingBack = secondsShown - opening.holdSeconds;
  return MathUtils.smoothstep(secondsPullingBack, 0, opening.pullBackSeconds);
}

/**
 * How wide a view to show, in metres.
 *
 * The width is multiplied by the same amount for each equal step of progress. Adding the same amount instead would
 * rush away from the bird, and then seem to crawl.
 */
export function openingWidth(closeWidth: number, fullWidth: number, progress: number): number {
  return closeWidth * (fullWidth / closeWidth) ** progress;
}

/**
 * Where to aim, from 0 (at the bird) to 1 (at the middle of the flock).
 *
 * It follows how wide the view is, so the aim only moves away from the bird once there is room to keep it in sight.
 */
export function aimShare(closeWidth: number, fullWidth: number, widthNow: number): number {
  return (widthNow - closeWidth) / (fullWidth - closeWidth);
}

// The star of the opening is one of this many birds nearest the watcher, so others mostly drift behind it, not in front.
const NEAREST_CANDIDATES = 40;

/**
 * Chooses the bird to open with: of the birds nearest the watcher, the one with the most open sky around it.
 *
 * places: where each bird is, in metres. There must be at least two.
 * watcherPlace: where the watcher stands, in metres.
 * Returns the bird's position in the list.
 */
export function chooseFirstBird(places: Vector3[], watcherPlace: Vector3): number {
  // Birds overlap when they are in nearly the same direction from the watcher, however far apart they really are.
  const directions = places.map((place) => place.clone().sub(watcherPlace).normalize());
  const birdNumbers = places.map((_, birdNumber) => birdNumber);
  const distances = places.map((place) => place.distanceTo(watcherPlace));
  const nearestFirst = birdNumbers.sort((one, other) => distances[one]! - distances[other]!);

  let bestBird = 0;
  let mostSky = 0;
  for (const birdNumber of nearestFirst.slice(0, NEAREST_CANDIDATES)) {
    const direction = directions[birdNumber]!;
    let sky = Infinity;
    directions.forEach((otherDirection, otherNumber) => {
      if (otherNumber !== birdNumber) {
        sky = Math.min(sky, direction.distanceToSquared(otherDirection));
      }
    });
    if (sky > mostSky) {
      mostSky = sky;
      bestBird = birdNumber;
    }
  }
  return bestBird;
}
