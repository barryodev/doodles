import type { Look } from "./look";

/** One part of the animation. Both times are in seconds from the start of the pattern. */
export interface Stage {
  start: number;
  end: number;
}

/**
 * What to show at one moment.
 *
 * growthSeconds: how far to grow the pattern, in seconds from its start. It runs backwards while the ivy retreats.
 * shadeLeft: how much of the shading to keep, from 1 for all of it to 0 for none.
 * isRetreating: whether the shading has gone and the outlines are being pulled back.
 */
export interface Moment {
  growthSeconds: number;
  shadeLeft: number;
  isRetreating: boolean;
  isOver: boolean;
}

/** When the outline of something this far along a strand is drawn, from 0 at its root to 1 at its end. */
export function outlineStage(group: number, along: number, look: Look): Stage {
  // Leave time for the last leaf before the group's time is up.
  const strandEnd = look.strandSeconds - look.leafSeconds;
  const start = group * look.strandSeconds + along * strandEnd;
  return { start, end: start + look.leafSeconds };
}

/** When the same thing is shaded, which is while the next group of strands is being drawn. */
export function shadeStage(group: number, along: number, look: Look): Stage {
  const start = (group + 1) * look.strandSeconds + along * (look.strandSeconds - look.shadeSeconds);
  return { start, end: start + look.shadeSeconds };
}

/** How long the pattern takes to grow, shading included. */
export function growthLength(groupCount: number, look: Look): number {
  return (groupCount + 1) * look.strandSeconds;
}

/** Works out what to show this many seconds after the pattern started. */
export function momentAt(seconds: number, groupCount: number, look: Look): Moment {
  const grown = growthLength(groupCount, look);
  const drain = { start: grown + look.holdSeconds, end: grown + look.holdSeconds + look.drainSeconds };
  const retreat = { start: drain.end, end: drain.end + look.retreatSeconds };
  return {
    growthSeconds: Math.min(seconds, grown) * (1 - easeInOut(progressOf(retreat, seconds))),
    shadeLeft: 1 - easeInOut(progressOf(drain, seconds)),
    isRetreating: seconds >= drain.end,
    isOver: seconds >= retreat.end + look.pauseSeconds,
  };
}

/** How much of a stage is done at this moment, from 0 before it starts to 1 once it has ended. */
export function progressOf(stage: Stage, seconds: number): number {
  const progress = (seconds - stage.start) / (stage.end - stage.start);
  return Math.min(1, Math.max(0, progress));
}

/** Turns steady progress from 0 to 1 into progress that starts and stops gently. */
export function easeInOut(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}
