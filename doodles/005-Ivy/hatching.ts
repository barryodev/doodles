import { walkAlong, type Point } from "./curves";

// Strokes lean this far from the edge they start on, and bend this much on the way, in radians.
const EDGE_LEAN = 0.6;
const STROKE_BEND = 0.35;
// Lengths of neighbouring strokes, as shares of the longest. The uneven order looks cut by hand.
const STROKE_SHARES = [1, 0.62, 0.85, 0.5, 0.94, 0.7, 0.56];

/** How long the stroke with this number is, as a share of the longest. */
export function strokeShare(strokeNumber: number): number {
  return STROKE_SHARES[strokeNumber % STROKE_SHARES.length]!;
}

/** Adds a stroke to a path, starting at a point and heading in a direction in radians, bending as it goes. */
export function addStroke(path: Path2D, start: Point, direction: number, length: number): void {
  const endDirection = direction + STROKE_BEND;
  const middleAcross = start[0] + (Math.cos(direction) * length) / 2;
  const middleDown = start[1] + (Math.sin(direction) * length) / 2;
  path.moveTo(...start);
  path.quadraticCurveTo(
    middleAcross,
    middleDown,
    middleAcross + (Math.cos(endDirection) * length) / 2,
    middleDown + (Math.sin(endDirection) * length) / 2,
  );
}

/** Whether a closed outline runs clockwise on screen. */
export function runsClockwise(outline: Point[]): boolean {
  let doubledArea = 0;
  let previous = outline.at(-1)!;
  for (const current of outline) {
    doubledArea += previous[0] * current[1] - current[0] * previous[1];
    previous = current;
  }
  return doubledArea > 0;
}

/**
 * Adds strokes that shade the lower edges of a closed shape, reaching inwards.
 * They are longest where the edge faces straight down, and missing where it faces up.
 *
 * gap: the distance between strokes. longest: the length of the longest strokes.
 * isBare: says which places on the edge to leave without a stroke.
 */
export function addLowerEdgeShading(
  path: Path2D,
  outline: Point[],
  gap: number,
  longest: number,
  isBare: (place: Point) => boolean,
): void {
  const inwardTurn = runsClockwise(outline) ? Math.PI / 2 : -Math.PI / 2;
  walkAlong(outline, gap).forEach(({ at, heading }, placeNumber) => {
    const inward = heading + inwardTurn;
    // 1 where the inside is straight above the edge, 0 where the edge is upright.
    const darkness = -Math.sin(inward);
    if (darkness > 0.05 && !isBare(at)) {
      addStroke(path, at, inward + EDGE_LEAN, longest * darkness * strokeShare(placeNumber));
    }
  });
}
