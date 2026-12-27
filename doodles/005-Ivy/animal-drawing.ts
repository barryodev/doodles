import type { Marking, PlacedAnimal } from "./animal-shape";
import type { Pose } from "./animals";
import { isInside, walkAlong, type Point } from "./curves";
import { addLowerEdgeShading, strokeShare } from "./hatching";
import { strokePart, toDrawnLine, type DrawnLine } from "./lines";
import type { Look } from "./look";

/** A closed part of an animal, with the shading and markings inside it. */
interface ShadedPart {
  outline: DrawnLine;
  shading: Path2D;
}

/** An animal turned into paths, in the units of its 200 by 200 box. */
export interface AnimalPaths {
  animal: PlacedAnimal;
  farParts: ShadedPart[];
  branches: DrawnLine[];
  body: ShadedPart;
  nearParts: ShadedPart[];
  lines: DrawnLine[];
  faceLines: DrawnLine[];
}

// Antlers are drawn as a wide pale line with a narrower olive one inside it.
const ANTLER_WIDTH = 6.5;
const MARKING_GAP = 13;
// Markings are missing this close to the eye, and reach full size this far away.
const BARE_FACE_RADIUS = 20;
const FULL_MARKING_RADIUS = 48;
// Anything smaller than this share of full size would look like a stray speck.
const SMALLEST_MARKING = 0.45;
// Shading strokes this close to the eye would look like a beard, so they are left out.
const BARE_CHIN_RADIUS = 38;
// The longest shading strokes on the body and on smaller parts.
const BODY_STROKE_LENGTH = 20;
const PART_STROKE_LENGTH = 9;
// Markings are missing this far above a shaded lower edge.
const BARE_EDGE_DEPTH = 13;
const EYE_LENGTH = 9;
const EYE_HEIGHT = 6;

/** The edge of a five-petalled flower centred on [0, 0]. */
function flowerPath(): Path2D {
  const flower = new Path2D();
  const pointCount = 40;
  for (let pointNumber = 0; pointNumber < pointCount; pointNumber += 1) {
    const angle = (pointNumber / pointCount) * Math.PI * 2;
    // Five round petals, with a sharp notch between each pair.
    const radius = 2.2 + 2.5 * Math.abs(Math.cos(angle * 2.5));
    flower.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  flower.closePath();
  return flower;
}

/** A small pointed leaf centred on [0, 0], leaning to the right, with a vein up from its stem. An ivy leaf is too fussy at this size. */
function leafPath(): Path2D {
  const upright = new Path2D();
  upright.moveTo(0, 4.5);
  upright.quadraticCurveTo(-6, 0, 0, -5);
  upright.quadraticCurveTo(6, 0, 0, 4.5);
  upright.moveTo(0, 6.5);
  upright.lineTo(0, -1.5);

  const leaning = new Path2D();
  // Leaning further would line the leaves up with their diagonal neighbours, and join them into chains.
  leaning.addPath(upright, new DOMMatrix().rotate(12));
  return leaning;
}

/** The shape of one marking centred on [0, 0]. */
function markingPath(marking: Marking): Path2D {
  if (marking === "flowers") {
    return flowerPath();
  }
  if (marking === "leaves") {
    return leafPath();
  }
  const spot = new Path2D();
  spot.ellipse(0, 0, 3.2, 2.3, -0.4, 0, Math.PI * 2);
  return spot;
}

/** How big a marking is at this distance from the eye, from 0 for missing to 1 for full size. */
function markingSize(distance: number): number {
  const size = (distance - BARE_FACE_RADIUS) / (FULL_MARKING_RADIUS - BARE_FACE_RADIUS);
  return Math.min(1, Math.max(0, size));
}

/** Adds rows of markings that shrink towards the face and stop above the shaded lower edges. */
function addMarkings(path: Path2D, marking: Marking, eye: Point, body: Point[]): void {
  const shape = markingPath(marking);
  const rowGap = MARKING_GAP * 0.8;
  let rowNumber = 0;
  for (let down = 0; down < 200; down += rowGap) {
    // Every other row is shifted by half a gap.
    const shift = rowNumber % 2 === 0 ? 0 : MARKING_GAP / 2;
    for (let across = shift; across < 200; across += MARKING_GAP) {
      const size = markingSize(Math.hypot(across - eye[0], down - eye[1]));
      if (size > SMALLEST_MARKING && isInside([across, down + BARE_EDGE_DEPTH], body)) {
        path.addPath(shape, new DOMMatrix().translate(across, down).scale(size));
      }
    }
    rowNumber += 1;
  }
}

/** Adds lines that fan out from where an ear or tail feather joins the animal. */
function addFanShading(path: Path2D, outline: Point[], join: Point, gap: number): void {
  const partWay = (end: Point, share: number): Point => [
    join[0] + (end[0] - join[0]) * share,
    join[1] + (end[1] - join[1]) * share,
  ];
  walkAlong(outline, gap).forEach(({ at }, placeNumber) => {
    path.moveTo(...partWay(at, 0.3));
    path.lineTo(...partWay(at, 0.3 + 0.45 * strokeShare(placeNumber)));
  });
}

/** Turns an animal into paths. strokeGap is the distance between shading strokes, in the units of its box. */
export function toAnimalPaths(animal: PlacedAnimal, strokeGap: number): AnimalPaths {
  const { lines, pose, marking } = animal;
  const isOnFace = (place: Point): boolean => Math.hypot(place[0] - pose.eye[0], place[1] - pose.eye[1]) < BARE_CHIN_RADIUS;
  const toPart = (points: Point[], longest: number): ShadedPart => {
    const shading = new Path2D();
    addLowerEdgeShading(shading, points, strokeGap, longest, isOnFace);
    return { outline: toDrawnLine(points), shading };
  };

  const extras = lines.extraShapes.map((points) => {
    const part = toPart(points, PART_STROKE_LENGTH);
    addFanShading(part.shading, points, pose.extraAt, strokeGap * 3);
    return part;
  });
  const body = toPart(lines.body, BODY_STROKE_LENGTH);
  addMarkings(body.shading, marking, pose.eye, lines.body);
  return {
    animal,
    farParts: [...lines.farParts.map((points) => toPart(points, PART_STROKE_LENGTH)), ...extras],
    branches: lines.branches.map(toDrawnLine),
    body,
    nearParts: lines.nearParts.map((points) => toPart(points, PART_STROKE_LENGTH)),
    lines: lines.lines.map(toDrawnLine),
    faceLines: lines.faceLines.map(toDrawnLine),
  };
}

/** Draws an almond-shaped eye with a glint. */
function drawEye(context: CanvasRenderingContext2D, pose: Pose): void {
  const corner = EYE_LENGTH / 2;
  context.save();
  context.translate(...pose.eye);
  context.rotate((pose.eyeTurn * Math.PI) / 180);
  context.beginPath();
  context.moveTo(-corner, 0);
  context.quadraticCurveTo(0, -EYE_HEIGHT, corner, 0);
  context.quadraticCurveTo(0, EYE_HEIGHT * 0.8, -corner, 0);
  context.closePath();
  context.stroke();
  context.beginPath();
  context.arc(0.8, -0.6, 1.1, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/**
 * Draws an animal at its place in the panel. The context must be scaled to panel units.
 *
 * lineWidth: the width of the outlines, in panel units.
 * lineProgress: how much of the outlines to draw, from 0 for none to 1 for all.
 */
export function drawAnimal(
  context: CanvasRenderingContext2D,
  paths: AnimalPaths,
  look: Look,
  lineWidth: number,
  lineProgress: number,
  isShaded: boolean,
): void {
  if (lineProgress <= 0) {
    return;
  }
  const { animal } = paths;
  const outlineWidth = lineWidth / animal.scale;
  const detailWidth = outlineWidth * 0.62;

  context.save();
  context.translate(...animal.at);
  context.scale(animal.scale, animal.scale);

  /** Covers what is behind a part, then draws its shading and its outline. */
  const drawPart = (part: ShadedPart): void => {
    // Cover it even before the outline is finished, or lines behind the part would show and then vanish.
    context.fillStyle = look.olive;
    context.fill(part.outline.path);
    if (isShaded) {
      context.save();
      context.clip(part.outline.path);
      context.strokeStyle = look.detailGold;
      context.lineWidth = detailWidth;
      context.stroke(part.shading);
      context.restore();
    }
    context.strokeStyle = look.lineGold;
    context.lineWidth = outlineWidth;
    strokePart(context, part.outline, lineProgress);
  };

  paths.farParts.forEach(drawPart);
  context.strokeStyle = look.lineGold;
  context.lineWidth = ANTLER_WIDTH;
  paths.branches.forEach((branch) => strokePart(context, branch, lineProgress));
  // Hollow the antlers out once they are all down, so that the joins stay open.
  context.strokeStyle = look.olive;
  context.lineWidth = Math.max(1.5, ANTLER_WIDTH - outlineWidth * 1.6);
  paths.branches.forEach((branch) => strokePart(context, branch, lineProgress));

  drawPart(paths.body);
  paths.nearParts.forEach(drawPart);
  context.strokeStyle = look.lineGold;
  context.lineWidth = outlineWidth;
  paths.lines.forEach((line) => strokePart(context, line, lineProgress));
  context.lineWidth = detailWidth;
  paths.faceLines.forEach((line) => strokePart(context, line, lineProgress));
  if (lineProgress > 0.85) {
    context.fillStyle = look.lineGold;
    drawEye(context, animal.pose);
  }
  context.restore();
}
