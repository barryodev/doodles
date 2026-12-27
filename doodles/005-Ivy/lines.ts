import { lengthOf, type Point } from "./curves";

/** A line ready to draw. length is in the same units as its points. */
export interface DrawnLine {
  path: Path2D;
  length: number;
}

export function toDrawnLine(points: Point[]): DrawnLine {
  const path = new Path2D();
  for (const point of points) {
    path.lineTo(...point);
  }
  return { path, length: lengthOf(points) };
}

/** Draws the first part of a line, from 0 for none of it to 1 for all of it. */
export function strokePart(context: CanvasRenderingContext2D, line: DrawnLine, progress: number): void {
  if (progress <= 0) {
    return;
  }
  if (progress < 1) {
    context.setLineDash([line.length * progress, line.length + 1]);
  }
  context.stroke(line.path);
  context.setLineDash([]);
}
