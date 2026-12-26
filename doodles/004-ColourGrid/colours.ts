import type { Look } from "./look";

/**
 * A point on the rainbow field of a colour picker.
 *
 * hue: how far across the field, in degrees. The field repeats every 360 degrees, so any number works.
 * lightness: how far up the field, from 0 for black to 100 for white.
 */
export interface FieldPoint {
  hue: number;
  lightness: number;
}

/** A cubic Bezier curve. It runs from start to end, and is pulled towards the two points between them. */
export interface Curve {
  start: FieldPoint;
  firstPull: FieldPoint;
  secondPull: FieldPoint;
  end: FieldPoint;
}

// How far across the field a curve travels, in degrees. Shorter ones would look like a single colour.
const SHORTEST_TRAVEL = 110;
const LONGEST_TRAVEL = 300;

function randomBetween(lowest: number, highest: number): number {
  return lowest + Math.random() * (highest - lowest);
}

/** Draws a random curve across the field, going either way, between the look's darkest and lightest. */
export function randomCurve(look: Look): Curve {
  const startHue = randomBetween(0, 360);
  const directionAcross = Math.random() < 0.5 ? -1 : 1;
  const endHue = startHue + directionAcross * randomBetween(SHORTEST_TRAVEL, LONGEST_TRAVEL);
  const randomLightness = (): number => randomBetween(look.darkest, look.lightest);
  return {
    start: { hue: startHue, lightness: randomLightness() },
    firstPull: { hue: randomBetween(startHue, endHue), lightness: randomLightness() },
    secondPull: { hue: randomBetween(startHue, endHue), lightness: randomLightness() },
    end: { hue: endHue, lightness: randomLightness() },
  };
}

/** Finds the point part of the way along a curve, where progress runs from 0 at its start to 1 at its end. */
export function pointOnCurve(curve: Curve, progress: number): FieldPoint {
  // The standard cubic Bezier formula: a weighted average of the four points. The weights always add up to 1.
  const remaining = 1 - progress;
  const startWeight = remaining ** 3;
  const firstPullWeight = 3 * remaining ** 2 * progress;
  const secondPullWeight = 3 * remaining * progress ** 2;
  const endWeight = progress ** 3;

  const blend = (start: number, firstPull: number, secondPull: number, end: number): number =>
    start * startWeight + firstPull * firstPullWeight + secondPull * secondPullWeight + end * endWeight;

  const { start, firstPull, secondPull, end } = curve;
  return {
    hue: blend(start.hue, firstPull.hue, secondPull.hue, end.hue),
    lightness: blend(start.lightness, firstPull.lightness, secondPull.lightness, end.lightness),
  };
}

/** Picks this many evenly spaced colours along a curve, as CSS colours. The count must be at least 2. */
export function coloursAlong(curve: Curve, count: number, look: Look): string[] {
  const colours: string[] = [];
  for (let position = 0; position < count; position += 1) {
    const point = pointOnCurve(curve, position / (count - 1));
    colours.push(`hsl(${point.hue} ${look.saturation}% ${point.lightness}%)`);
  }
  return colours;
}
