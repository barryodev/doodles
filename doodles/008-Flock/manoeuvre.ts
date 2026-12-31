import { Vector3 } from "three";

/**
 * Something one bird starts and the birds watching it copy, so that it spreads through the flock as a wave.
 *
 * number: goes up by one for each new manoeuvre. Birds only copy manoeuvres newer than their last one.
 * turnRate: how sharply to turn, in radians per second. Positive turns to the bird's left.
 * climbRate: how hard to pull up, in metres per second, per second. Negative pushes down.
 * rock: how far to lean one way and then the other, in radians. It shows more wing, which darkens the flock.
 * seconds: how long it lasts for each bird.
 */
export interface Manoeuvre {
  number: number;
  turnRate: number;
  climbRate: number;
  rock: number;
  seconds: number;
}

/**
 * What one bird is doing about manoeuvres.
 *
 * current: the last manoeuvre it started, which may be over. Null if it has never done one.
 * secondsIn: how long ago it started that manoeuvre.
 */
export interface Performance {
  current: Manoeuvre | null;
  secondsIn: number;
}

// How long a bird takes to copy its neighbour. Birds are under a metre apart, so this spreads a turn at about 15 metres
// a second. Real turns spread at 20 to 40.
export const COPYING_SECONDS = 0.05;

export function isPerforming(performance: Performance): boolean {
  return performance.current !== null && performance.secondsIn < performance.current.seconds;
}

/** Whether a bird should start copying another bird it is watching. */
export function shouldCopy(own: Performance, seen: Performance): boolean {
  if (!isPerforming(seen) || seen.secondsIn < COPYING_SECONDS) {
    return false;
  }
  return own.current === null || seen.current!.number > own.current.number;
}

/** How strongly a manoeuvre acts now, from 0 to 1. It builds up and dies away smoothly. */
export function manoeuvreStrength(performance: Performance): number {
  if (!isPerforming(performance)) {
    return 0;
  }
  const share = performance.secondsIn / performance.current!.seconds;
  return Math.sin(share * Math.PI) ** 2;
}

/** The extra lean from rocking, in radians: a lean one way, then the other. Positive leans to the bird's left. */
export function rockingLean(performance: Performance): number {
  if (!isPerforming(performance)) {
    return 0;
  }
  const share = performance.secondsIn / performance.current!.seconds;
  return performance.current!.rock * Math.sin(share * Math.PI * 2);
}

/** Adds the push of a manoeuvre to a bird's acceleration, which is changed. velocity is in metres per second. */
export function addManoeuvrePush(performance: Performance, velocity: Vector3, acceleration: Vector3): void {
  const strength = manoeuvreStrength(performance);
  if (strength === 0) {
    return;
  }
  const { turnRate, climbRate } = performance.current!;
  // The bird's left is (z, 0, -x), and pushing sideways by speed times turn rate gives exactly that turn rate.
  acceleration.x += velocity.z * turnRate * strength;
  acceleration.z -= velocity.x * turnRate * strength;
  acceleration.y += climbRate * strength;
}
