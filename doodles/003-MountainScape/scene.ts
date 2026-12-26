import type { Look } from "./look";
import { createRidge, randomBetween, randomWave, type Ridge, type Wave } from "./ridges";
import { GREENEST_BLUE, GREENEST_YELLOW, SUNSETS, type Sunset } from "./sunsets";
import { planTimeline, type Timeline } from "./timeline";

/**
 * Everything random about one scene, chosen before it starts. Together with the
 * time, this decides every frame, so a scene can be redrawn at any moment or size.
 *
 * ridges: furthest first.
 * greenHue: its shade of green, as an angle on the colour wheel.
 * drips: the waves that make the edge of the poured paint uneven. Their heights add up to 1.
 * sunAcross: the centre of the sun, as a fraction of the screen's width.
 */
export interface Scene {
  ridges: Ridge[];
  sunset: Sunset;
  greenHue: number;
  drips: Wave[];
  sunAcross: number;
  timeline: Timeline;
}

/** Makes a random scene. Its sunset is never the previous one, which is null for the first scene. */
export function createScene(look: Look, previousSunset: Sunset | null): Scene {
  const ridgeCount = Math.floor(randomBetween(look.fewestRidges, look.mostRidges + 1));
  const ridges: Ridge[] = [];
  for (let ridgeNumber = 0; ridgeNumber < ridgeCount; ridgeNumber += 1) {
    ridges.push(createRidge(ridgeNumber / (ridgeCount - 1), look));
  }

  const freshSunsets = SUNSETS.filter((sunset) => sunset !== previousSunset);
  const sunset = freshSunsets[Math.floor(Math.random() * freshSunsets.length)]!;
  return {
    ridges,
    sunset,
    greenHue: randomBetween(GREENEST_YELLOW, GREENEST_BLUE),
    drips: [randomWave(0.6, 0.32), randomWave(0.4, 0.11)],
    sunAcross: randomBetween(0.28, 0.72),
    timeline: planTimeline(ridgeCount, look),
  };
}
