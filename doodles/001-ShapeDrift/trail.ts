import type { Look } from "./look";
import { ALL_OUTLINES, SQUARE, type Point } from "./outlines";

/** The visible drawing area, in pixels. */
export interface Area {
  width: number;
  height: number;
}

/**
 * The trail at one moment, which is everything needed to draw its newest shape.
 *
 * x, y: the centre of the shape, in pixels from the top left.
 * heading: the direction of travel, in radians clockwise from the right.
 * travelled: the distance along the trail, in radii. It drives every slow wave.
 * angle: how far the shape is rotated, in radians.
 * hue: the shape's place on the colour wheel, in degrees.
 * startOutline, targetOutline: the shapes being morphed from and to.
 * morphProgress: how far that morph has got, from 0 to 1.
 */
export interface Trail {
  x: number;
  y: number;
  heading: number;
  travelled: number;
  angle: number;
  hue: number;
  startOutline: Point[];
  targetOutline: Point[];
  morphProgress: number;
}

const FULL_TURN = 2 * Math.PI;

// How close to an edge, in radii, the trail starts to curve back.
const EDGE_MARGIN = 4;
// The sharpest turn away from an edge, in radians per radius travelled.
const EDGE_BEND = 0.9;
// The fastest that shapes rotate, in radians per radius travelled.
const SPIN = 0.25;
// Shapes grow and shrink by up to this fraction of the average radius.
const SIZE_VARIATION = 0.45;

/** Returns the average shape's radius in pixels, to suit the size of the screen. */
export function averageRadius(area: Area): number {
  return 0.06 * Math.min(area.width, area.height) + 8;
}

/**
 * Returns a value from -1 to 1 that wanders smoothly as distance grows.
 *
 * It averages three sine waves. Their lengths share no simple ratio, so the
 * pattern doesn't noticeably repeat.
 */
export function wanderingWave(distance: number): number {
  const longWave = Math.sin(distance / 9.7);
  const middleWave = Math.sin(distance / 5.3);
  const shortWave = Math.sin(distance / 3.1);
  return (longWave + middleWave + shortWave) / 3;
}

/** Returns the radius of the trail's newest shape, in pixels. */
export function shapeRadius(trail: Trail, area: Area): number {
  // Reading the wave from far away keeps the size out of step with the turns.
  const sizeWave = wanderingWave(trail.travelled + 500);
  return averageRadius(area) * (1 + SIZE_VARIATION * sizeWave);
}

/**
 * Returns how strongly one edge pushes the trail away: 0 at EDGE_MARGIN or
 * further, rising to 1 at the edge itself. distance is in radii.
 */
function edgePush(distance: number): number {
  const push = 1 - distance / EDGE_MARGIN;
  return Math.min(1, Math.max(0, push));
}

/** Returns the turn from one heading to another the short way round, from -PI to PI. */
function shortestTurn(fromHeading: number, toHeading: number): number {
  const difference = toHeading - fromHeading;
  return Math.atan2(Math.sin(difference), Math.cos(difference));
}

/**
 * Returns how sharply the trail bends right now, in radians per radius travelled.
 *
 * Out in the open it wanders. Near an edge, wandering gives way to turning
 * towards the open side.
 */
function currentBend(trail: Trail, area: Area, look: Look): number {
  const radius = averageRadius(area);
  const pushRight = edgePush(trail.x / radius) - edgePush((area.width - trail.x) / radius);
  const pushDown = edgePush(trail.y / radius) - edgePush((area.height - trail.y) / radius);
  const pushStrength = Math.min(1, Math.hypot(pushRight, pushDown));

  const wanderBend = look.bend * wanderingWave(trail.travelled);
  const inwardHeading = Math.atan2(pushDown, pushRight);
  const inwardBend = EDGE_BEND * (shortestTurn(trail.heading, inwardHeading) / Math.PI) * 2;

  return wanderBend * (1 - pushStrength) + inwardBend * pushStrength;
}

/** Picks a random shape that is different from the current one. */
function pickNextOutline(currentOutline: Point[]): Point[] {
  const otherOutlines = ALL_OUTLINES.filter((outline) => outline !== currentOutline);
  return otherOutlines[Math.floor(Math.random() * otherOutlines.length)]!;
}

/** Starts a trail with a square at a random place, angle, size and colour. */
export function startTrail(area: Area): Trail {
  return {
    x: area.width * (0.25 + 0.5 * Math.random()),
    y: area.height * (0.25 + 0.5 * Math.random()),
    heading: Math.random() * FULL_TURN,
    // Starting somewhere random on the waves makes every visit different.
    travelled: Math.random() * 10_000,
    angle: Math.random() * FULL_TURN,
    hue: Math.random() * 360,
    startOutline: SQUARE,
    targetOutline: ALL_OUTLINES[1]!,
    morphProgress: 0,
  };
}

/** Returns the trail moved on by one shape. */
export function stepTrail(trail: Trail, area: Area, look: Look): Trail {
  const heading = trail.heading + currentBend(trail, area, look) * look.spacing;
  const stepLength = look.spacing * averageRadius(area);
  const spin = SPIN * wanderingWave(trail.travelled + 1000);

  const moved: Trail = {
    ...trail,
    x: trail.x + Math.cos(heading) * stepLength,
    y: trail.y + Math.sin(heading) * stepLength,
    heading,
    travelled: trail.travelled + look.spacing,
    angle: trail.angle + spin * look.spacing,
    hue: (trail.hue + look.hueDrift * look.spacing) % 360,
    morphProgress: trail.morphProgress + look.spacing / look.morphLength,
  };

  if (moved.morphProgress < 1) {
    return moved;
  }
  return {
    ...moved,
    startOutline: trail.targetOutline,
    targetOutline: pickNextOutline(trail.targetOutline),
    morphProgress: 0,
  };
}
