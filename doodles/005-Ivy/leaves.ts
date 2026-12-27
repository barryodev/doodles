import { smoothLine, smoothRuns, walkAlong, type Point, type Runs } from "./curves";
import { addStroke, strokeShare } from "./hatching";

/**
 * The right half of an upright ivy leaf. The left half mirrors it.
 * The stem joins at [0, 0] and the tip is about 98 above that, so most points are negative.
 *
 * edge: from the stem to the tip. sideVeins: from the middle of the leaf outwards.
 */
interface LeafShape {
  edge: Runs;
  sideVeins: Point[][];
}

export const LEAF_SHAPES: LeafShape[] = [
  // Five sharp points, like a young ivy leaf.
  {
    edge: [
      [[0, 0], [10, 12], [28, 14], [48, 4]],
      [[48, 4], [40, -8], [33, -22]],
      [[33, -22], [47, -34], [60, -52]],
      [[60, -52], [40, -50], [23, -54]],
      [[23, -54], [17, -76], [0, -98]],
    ],
    sideVeins: [[[0, -2], [20, 2], [42, 3]], [[0, -8], [22, -26], [52, -47]]],
  },
  // Three broad points with a rounded base.
  {
    edge: [
      [[0, 0], [12, 14], [34, 12], [48, -6], [56, -34]],
      [[56, -34], [40, -38], [28, -48]],
      [[28, -48], [22, -72], [0, -98]],
    ],
    sideVeins: [[[0, -2], [18, 2], [36, -2]], [[0, -10], [22, -22], [48, -32]]],
  },
  // A long middle point, with narrow side points.
  {
    edge: [
      [[0, 0], [10, 14], [26, 16], [42, 10]],
      [[42, 10], [32, -4], [26, -16]],
      [[26, -16], [42, -24], [58, -38]],
      [[58, -38], [36, -42], [18, -46]],
      [[18, -46], [18, -72], [0, -102]],
    ],
    sideVeins: [[[0, -2], [18, 4], [36, 8]], [[0, -8], [22, -20], [50, -35]]],
  },
];

const MIDDLE_VEIN: Point[] = [[0, 0], [1, -44], [0, -88]];
// How far shading strokes lean away from their vein, in radians.
const VEIN_LEAN = 0.65;
const VEIN_STROKE_LENGTH = 17;

/** A circle around a leaf, in the units of its drawing. Points stick out a little, so that neighbours interlock. */
export const LEAF_CENTRE: Point = [0, -42];
export const LEAF_RADIUS = 54;
/** Far enough from the stem to reach every part of a leaf. */
export const LEAF_REACH = 112;

function mirror(points: Point[]): Point[] {
  return points.map(([across, down]) => [-across, down]);
}

/** The line around a whole leaf, starting and ending at the stem. */
export function leafOutline(shape: LeafShape): Point[] {
  const right = smoothRuns(shape.edge);
  return [...right, ...mirror(right).reverse()];
}

export function leafVeins(shape: LeafShape): Point[][] {
  return [MIDDLE_VEIN, ...shape.sideVeins, ...shape.sideVeins.map(mirror)].map(smoothLine);
}

/**
 * Strokes fanning out from the veins, towards their tips.
 *
 * gap: the distance between strokes.
 * shadedSide: 1 if the leaf's right side is in shadow, or -1 for its left. The other side gets fewer, shorter strokes.
 */
export function leafShading(shape: LeafShape, gap: number, shadedSide: 1 | -1): Path2D {
  const path = new Path2D();
  for (const vein of leafVeins(shape)) {
    walkAlong(vein, gap).forEach(({ at, heading }, placeNumber) => {
      const length = VEIN_STROKE_LENGTH * strokeShare(placeNumber);
      addStroke(path, at, heading + VEIN_LEAN * shadedSide, length);
      if (placeNumber % 2 === 0) {
        addStroke(path, at, heading - VEIN_LEAN * shadedSide, length * 0.6);
      }
    });
  }
  return path;
}
