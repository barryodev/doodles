import type { Look } from "./look";

/** One part of the animation. Both times are in seconds from the start of the scene. */
export interface Stage {
  start: number;
  end: number;
}

/**
 * When everything in one scene happens.
 *
 * lines, pours: one stage for each ridge, furthest first.
 * drain: the fade to black and white.
 * grey: the fade from black and white to plain grey. The scene is over when it ends.
 */
export interface Timeline {
  lines: Stage[];
  pours: Stage[];
  sunLine: Stage;
  sunPour: Stage;
  sky: Stage;
  drain: Stage;
  grey: Stage;
}

/** The stage that lasts this many seconds and begins at start. */
function stageFrom(start: number, seconds: number): Stage {
  return { start, end: start + seconds };
}

/** Works out when each part of a scene with this many ridges happens. */
export function planTimeline(ridgeCount: number, look: Look): Timeline {
  const secondsPerRidge = look.lineSeconds + look.pourSeconds - look.overlapSeconds;
  const lines: Stage[] = [];
  const pours: Stage[] = [];
  for (let ridgeNumber = 0; ridgeNumber < ridgeCount; ridgeNumber += 1) {
    const line = stageFrom(ridgeNumber * secondsPerRidge, look.lineSeconds);
    lines.push(line);
    pours.push(stageFrom(line.end, look.pourSeconds));
  }

  const sunLine = stageFrom(ridgeCount * secondsPerRidge, look.sunSeconds / 2);
  const sunPour = stageFrom(sunLine.end, look.sunSeconds / 2);
  const sky = stageFrom(sunPour.end, look.skySeconds);
  const drain = stageFrom(sky.end + look.holdSeconds, look.drainSeconds);
  const grey = stageFrom(drain.end, look.greySeconds);
  return { lines, pours, sunLine, sunPour, sky, drain, grey };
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
