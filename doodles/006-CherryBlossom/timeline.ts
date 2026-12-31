import type { Look } from "./look";

/**
 * What to show at one moment.
 *
 * grownShare: how much of its growing the tree has done, from 0 for bare grass to 1 for full-grown.
 * bloomShare: how far the blossom has opened, from 0 for closed buds to 1 for full bloom.
 * fallingSeconds: time since petals began to fall. 0 until then.
 * greyShare: how much of the colour has drained, from 0 to 1.
 * opacity: 1 until the scene fades, then down to 0.
 */
export interface Moment {
  grownShare: number;
  bloomShare: number;
  fallingSeconds: number;
  greyShare: number;
  opacity: number;
  isOver: boolean;
}

// The sapling springs up out of the grass, then grows steadily. This much of its growing happens in the spring.
const SPROUT_SHARE = 0.1;
const SPROUT_SECONDS = 1.5;

/** Works out what to show this many seconds after the scene started. */
export function momentAt(seconds: number, look: Look): Moment {
  const growStart = look.grassSeconds + look.bareSeconds;
  const bloomStart = growStart + look.growSeconds;
  const fallStart = bloomStart + look.bloomSeconds + look.holdSeconds;
  const greyStart = fallStart + look.fallSeconds + look.settleSeconds;
  const fadeStart = greyStart + look.greySeconds;
  const pauseStart = fadeStart + look.fadeSeconds;
  return {
    grownShare: grownShareAt(seconds - growStart, look.growSeconds),
    bloomShare: shareDone(seconds, bloomStart, look.bloomSeconds),
    fallingSeconds: Math.max(0, seconds - fallStart),
    greyShare: easeInOut(shareDone(seconds, greyStart, look.greySeconds)),
    opacity: 1 - easeInOut(shareDone(seconds, fadeStart, look.fadeSeconds)),
    isOver: seconds >= pauseStart + look.pauseSeconds,
  };
}

/** How much of its growing the tree has done, this many seconds after the sapling appeared. */
function grownShareAt(seconds: number, growSeconds: number): number {
  const sprouted = easeInOut(shareDone(seconds, 0, SPROUT_SECONDS));
  const grownSteadily = shareDone(seconds, 0, growSeconds);
  return SPROUT_SHARE * sprouted + (1 - SPROUT_SHARE) * grownSteadily;
}

/** How much of a part is done, from 0 before it starts to 1 once it has ended. */
function shareDone(seconds: number, start: number, length: number): number {
  return Math.min(1, Math.max(0, (seconds - start) / length));
}

/** Turns steady progress from 0 to 1 into progress that starts and stops gently. */
function easeInOut(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}
