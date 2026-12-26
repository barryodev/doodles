import type { Look } from "./look";

/**
 * Ridges are measured in scene units, so one scene can be drawn on any screen.
 * One unit is the side of a square with the same area as the screen. Positions
 * across run from the centre of the screen, and heights go up from the ridge's
 * baseline. Narrow screens show the middle of the ridge and wide ones show more.
 */
export interface Point {
  across: number;
  up: number;
}

/**
 * One smooth wave. Hills, woods and dripping paint are all a few of these added together.
 *
 * height: from the middle of the wave to its top.
 * length: from one top to the next, in scene units.
 * shift: how far along the wave starts, as a fraction of its length.
 */
export interface Wave {
  height: number;
  length: number;
  shift: number;
}

/**
 * One line of hills with its trees.
 *
 * nearness: 0 for the furthest ridge, 1 for the nearest.
 * baseline: how far down the screen it sits, from 0 at the top to 1 at the bottom.
 * hills: the waves that make the ground, without the trees.
 * tallestTree: no tree is taller than this, in scene units.
 * outline: the pencil line, from left to right, over the ground and round every tree.
 */
export interface Ridge {
  nearness: number;
  baseline: number;
  hills: Wave[];
  tallestTree: number;
  outline: Point[];
}

// Ridges reach this far to each side of the centre, which covers very wide screens.
export const RIDGE_REACH = 1.5;

const FURTHEST_BASELINE = 0.52;
const NEAREST_BASELINE = 0.93;
// The distance between points on open ground, in scene units.
const GROUND_STEP = 0.01;
// Trees grow where the woods wave is above this. The wave runs from -1 to 1.
const WOODS_EDGE = -0.35;
// The chance of a lone tree at each step across open ground.
const LONE_TREE_CHANCE = 0.03;

/** A random number between two others. */
export function randomBetween(lowest: number, highest: number): number {
  return lowest + Math.random() * (highest - lowest);
}

/** The number that is this fraction of the way from start to end. */
export function blend(start: number, end: number, fraction: number): number {
  return start + (end - start) * fraction;
}

/** A wave of this height and roughly this length, starting at a random point. */
export function randomWave(height: number, length: number): Wave {
  return { height, length: length * randomBetween(0.8, 1.25), shift: Math.random() };
}

/** The height of all the waves added together at one position across. */
export function heightOfWaves(waves: Wave[], across: number): number {
  let total = 0;
  for (const wave of waves) {
    total += wave.height * Math.sin(2 * Math.PI * (across / wave.length + wave.shift));
  }
  return total;
}

/**
 * The outline of one pine, from the left of its trunk, up over the tip and down the right.
 *
 * trunk: where it meets the ground.
 * height, width: its full size, in scene units.
 * branchLayers: how many times the branches jut out on each side.
 */
export function pineOutline(trunk: Point, height: number, width: number, branchLayers: number): Point[] {
  const leftSide: Point[] = [{ across: -width * 0.06, up: 0 }];
  for (let layer = 0; layer < branchLayers; layer += 1) {
    const layerBottom = blend(0.12, 1, layer / branchLayers);
    const nextLayerBottom = blend(0.12, 1, (layer + 1) / branchLayers);
    const branchReach = (width / 2) * (1 - layer / branchLayers);
    leftSide.push({ across: -branchReach, up: height * layerBottom });
    // Tuck back in towards the trunk, just above where the next branches start.
    if (layer < branchLayers - 1) {
      leftSide.push({ across: -branchReach * 0.45, up: height * blend(layerBottom, nextLayerBottom, 1.1) });
    }
  }
  const tip = { across: 0, up: height };
  const rightSide = leftSide.map((point) => ({ across: -point.across, up: point.up })).reverse();

  return [...leftSide, tip, ...rightSide].map((point) => ({
    across: trunk.across + point.across,
    up: trunk.up + point.up,
  }));
}

/** Walks along the hills from left to right, planting woods and leaving clearings. */
function drawOutline(hills: Wave[], nearness: number, tallestTree: number): Point[] {
  const woods = [randomWave(0.65, blend(0.35, 0.8, nearness)), randomWave(0.35, 0.17)];
  const branchLayers = Math.round(blend(2, 7, nearness));
  const outline: Point[] = [];
  let across = -RIDGE_REACH;

  while (across <= RIDGE_REACH) {
    const ground = { across, up: heightOfWaves(hills, across) };
    const thickness = heightOfWaves(woods, across) - WOODS_EDGE;
    const isInWoods = thickness > 0;

    if (isInWoods || Math.random() < LONE_TREE_CHANCE) {
      // Trees are smaller at the edge of a wood, so it tapers into the clearing.
      const shelter = Math.min(1, 0.5 + Math.max(0, thickness));
      const height = tallestTree * shelter * randomBetween(0.55, 1);
      const width = height * randomBetween(0.38, 0.5);
      outline.push(...pineOutline(ground, height, width, branchLayers));
      across += width * randomBetween(0.6, 1.1);
    } else {
      outline.push(ground);
      across += GROUND_STEP;
    }
  }
  return outline;
}

/** Makes a random ridge. Nearness is 0 for the furthest and 1 for the nearest. */
export function createRidge(nearness: number, look: Look): Ridge {
  const hills = [
    randomWave(blend(0.035, 0.045, nearness), blend(0.75, 1.3, nearness)),
    randomWave(blend(0.018, 0.02, nearness), blend(0.33, 0.55, nearness)),
    randomWave(0.005, 0.14),
  ];
  // Squaring keeps the middle ridges' trees small, as distance does in real life.
  const tallestTree = blend(look.farTreeHeight, look.nearTreeHeight, nearness ** 2);
  return {
    nearness,
    baseline: blend(FURTHEST_BASELINE, NEAREST_BASELINE, nearness ** 1.15),
    hills,
    tallestTree,
    outline: drawOutline(hills, nearness, tallestTree),
  };
}
