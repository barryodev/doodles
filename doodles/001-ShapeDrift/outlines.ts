export interface Point {
  x: number;
  y: number;
}

/**
 * Every outline has this many points, so any shape can morph into any other by
 * moving each point to its partner. It divides evenly by 3, 4, 5 and 10, so
 * every corner of every shape gets a point of its own.
 */
export const POINT_COUNT = 120;

const FULL_TURN = 2 * Math.PI;

/** Returns the point at an angle in radians, clockwise from the top, at a distance from the centre. */
function pointAround(angle: number, distance: number): Point {
  return { x: distance * Math.sin(angle), y: -distance * Math.cos(angle) };
}

/** Returns the point part of the way from start to end, where progress runs from 0 to 1. */
function pointBetween(start: Point, end: Point, progress: number): Point {
  return {
    x: start.x + (end.x - start.x) * progress,
    y: start.y + (end.y - start.y) * progress,
  };
}

/** Spreads POINT_COUNT points along the straight sides that join the corners. */
function outlineThroughCorners(corners: Point[]): Point[] {
  const pointsPerSide = POINT_COUNT / corners.length;
  return corners.flatMap((corner, cornerIndex) => {
    const nextCorner = corners[(cornerIndex + 1) % corners.length]!;
    return Array.from({ length: pointsPerSide }, (_, pointIndex) =>
      pointBetween(corner, nextCorner, pointIndex / pointsPerSide),
    );
  });
}

/** Returns the outline of a shape with equal sides, whose corners are 1 from the centre. */
export function polygonOutline(cornerCount: number): Point[] {
  const corners = Array.from({ length: cornerCount }, (_, cornerIndex) =>
    pointAround((cornerIndex / cornerCount) * FULL_TURN, 1),
  );
  return outlineThroughCorners(corners);
}

/** Returns the outline of a five-pointed star, whose tips are 1 from the centre. */
export function starOutline(): Point[] {
  const innerCornerDistance = 0.45;
  const corners = Array.from({ length: 10 }, (_, cornerIndex) => {
    const isTip = cornerIndex % 2 === 0;
    const distance = isTip ? 1 : innerCornerDistance;
    return pointAround((cornerIndex / 10) * FULL_TURN, distance);
  });
  return outlineThroughCorners(corners);
}

export const SQUARE = polygonOutline(4);

/** Every shape the trail can turn into. */
export const ALL_OUTLINES: Point[][] = [
  SQUARE,
  polygonOutline(3),
  // With a corner at every point, the sides are too short to see.
  polygonOutline(POINT_COUNT),
  polygonOutline(5),
  starOutline(),
];

/** Returns the outline part of the way from start to target, where progress runs from 0 to 1. */
export function morphOutline(start: Point[], target: Point[], progress: number): Point[] {
  return start.map((point, pointIndex) => pointBetween(point, target[pointIndex]!, progress));
}
