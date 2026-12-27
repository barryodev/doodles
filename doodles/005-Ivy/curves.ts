/** A place in a drawing, as [across, down]. */
export type Point = [number, number];

/**
 * A shape written as a few points for a smooth line to pass through.
 * Each inner list is one smooth run. Runs meet at sharp corners, so each starts where the one before it ended.
 */
export type Runs = Point[][];

// How many straight pieces stand in for the curve between two neighbouring points.
const PIECES_PER_GAP = 10;

/** One coordinate of a Catmull-Rom curve, which passes through start and end and is steered by their neighbours. */
function curveBetween(before: number, start: number, end: number, after: number, progress: number): number {
  const startSlope = (end - before) / 2;
  const endSlope = (after - start) / 2;
  const squared = progress * progress;
  const cubed = squared * progress;
  return (
    start * (2 * cubed - 3 * squared + 1) +
    startSlope * (cubed - 2 * squared + progress) +
    end * (3 * squared - 2 * cubed) +
    endSlope * (cubed - squared)
  );
}

/** Turns a few points into many, along a smooth line that passes through all of them. */
export function smoothLine(points: Point[]): Point[] {
  const smooth: Point[] = [points[0]!];
  for (let pointNumber = 0; pointNumber < points.length - 1; pointNumber += 1) {
    const start = points[pointNumber]!;
    const end = points[pointNumber + 1]!;
    const before = points[pointNumber - 1] ?? start;
    const after = points[pointNumber + 2] ?? end;
    for (let piece = 1; piece <= PIECES_PER_GAP; piece += 1) {
      const progress = piece / PIECES_PER_GAP;
      smooth.push([
        curveBetween(before[0], start[0], end[0], after[0], progress),
        curveBetween(before[1], start[1], end[1], after[1], progress),
      ]);
    }
  }
  return smooth;
}

/** Smooths every run of a shape and joins them into one line. */
export function smoothRuns(runs: Runs): Point[] {
  return runs.flatMap((run) => smoothLine(run));
}

/** The length of a line, in the same units as its points. */
export function lengthOf(line: Point[]): number {
  let length = 0;
  for (let pointNumber = 1; pointNumber < line.length; pointNumber += 1) {
    const [across, down] = line[pointNumber]!;
    const [previousAcross, previousDown] = line[pointNumber - 1]!;
    length += Math.hypot(across - previousAcross, down - previousDown);
  }
  return length;
}

/** Whether a point is inside a closed shape, given as the line around it. */
export function isInside([across, down]: Point, outline: Point[]): boolean {
  // Walk right from the point: crossing the outline an odd number of times means it started inside.
  let inside = false;
  let previous = outline.at(-1)!;
  for (const current of outline) {
    const crossesThisRow = current[1] > down !== previous[1] > down;
    if (crossesThisRow) {
      const progress = (down - previous[1]) / (current[1] - previous[1]);
      const crossingAcross = previous[0] + (current[0] - previous[0]) * progress;
      if (crossingAcross > across) {
        inside = !inside;
      }
    }
    previous = current;
  }
  return inside;
}

/** Places along a line, evenly spaced. heading is the direction of travel there, in radians clockwise from right. */
export function walkAlong(line: Point[], gap: number): { at: Point; heading: number }[] {
  const places: { at: Point; heading: number }[] = [];
  let distanceToNext = gap / 2;
  for (let pointNumber = 1; pointNumber < line.length; pointNumber += 1) {
    const start = line[pointNumber - 1]!;
    const end = line[pointNumber]!;
    const pieceLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const heading = Math.atan2(end[1] - start[1], end[0] - start[0]);
    while (distanceToNext <= pieceLength && pieceLength > 0) {
      const progress = distanceToNext / pieceLength;
      const at: Point = [start[0] + (end[0] - start[0]) * progress, start[1] + (end[1] - start[1]) * progress];
      places.push({ at, heading });
      distanceToNext += gap;
    }
    distanceToNext -= pieceLength;
  }
  return places;
}
