import { ANIMALS, type AnimalKind, type Extra, type Pose } from "./animals";
import { isInside, smoothLine, smoothRuns, walkAlong, type Point } from "./curves";
import type { OpenSpace } from "./open-space";
import { pickOne, randomBetween, type Random } from "../shared/random";

export type Marking = "spots" | "flowers" | "leaves";
const MARKINGS: Marking[] = ["spots", "flowers", "leaves"];
const KINDS = Object.keys(ANIMALS) as AnimalKind[];

// The narrowest and widest animal, in panel units. Half a panel is 100 wide.
const NARROWEST = 48;
const WIDEST = 74;
// The tallest animal, as a share of the panel's height.
const TALLEST_SHARE = 0.42;
const SIDE_MARGIN = 5;
// The ivy keeps at least this far from the animal.
const ANIMAL_GAP = 2.2;

/** Every line of one animal, as smooth points in its 200 by 200 box. See Pose and Extra for what the parts are. */
export interface AnimalLines {
  farParts: Point[][];
  extraShapes: Point[][];
  branches: Point[][];
  body: Point[];
  nearParts: Point[][];
  lines: Point[][];
  faceLines: Point[][];
}

/**
 * One animal, placed in the left half of the panel. The right half mirrors it.
 *
 * at: where the top left of its box goes, in panel units. scale: panel units for each unit of the box.
 */
export interface PlacedAnimal {
  kind: AnimalKind;
  pose: Pose;
  marking: Marking;
  lines: AnimalLines;
  at: Point;
  scale: number;
}

/** Moves an extra's point from its own upright drawing to where it joins the animal. */
function placeExtraPoint([across, down]: Point, pose: Pose): Point {
  const turn = (pose.extraTurn * Math.PI) / 180;
  const [joinAcross, joinDown] = pose.extraAt;
  return [
    joinAcross + across * Math.cos(turn) - down * Math.sin(turn),
    joinDown + across * Math.sin(turn) + down * Math.cos(turn),
  ];
}

export function animalLines(pose: Pose, extra: Extra): AnimalLines {
  const place = (points: Point[]): Point[] => points.map((point) => placeExtraPoint(point, pose));
  return {
    farParts: pose.farParts.map(smoothRuns),
    extraShapes: extra.shapes.map((runs) => place(smoothRuns(runs))),
    branches: extra.branches.map((points) => place(smoothLine(points))),
    body: smoothRuns(pose.body),
    nearParts: pose.nearParts.map(smoothRuns),
    lines: pose.lines.map(smoothLine),
    faceLines: pose.faceLines.map(smoothLine),
  };
}

/**
 * Picks a random animal, pose, size and place that fit in half a panel of this height, in panel units.
 * previousKind is the animal in the last pattern, which isn't picked again, or null for the first pattern.
 */
export function placeAnimal(random: Random, panelHeight: number, previousKind: AnimalKind | null): PlacedAnimal {
  const kind = pickOne(random, KINDS.filter((candidate) => candidate !== previousKind));
  const { poses, extras } = ANIMALS[kind];
  const pose = pickOne(random, poses);
  const lines = animalLines(pose, pickOne(random, extras));
  const marking = pickOne(random, MARKINGS);

  const points = [...lines.farParts, ...lines.extraShapes, ...lines.branches, lines.body, ...lines.nearParts, ...lines.lines].flat();
  const left = Math.min(...points.map((point) => point[0]));
  const right = Math.max(...points.map((point) => point[0]));
  const top = Math.min(...points.map((point) => point[1]));
  const bottom = Math.max(...points.map((point) => point[1]));

  const wantedWidth = randomBetween(random, NARROWEST, WIDEST);
  const scale = Math.min(wantedWidth / (right - left), (panelHeight * TALLEST_SHARE) / (bottom - top));
  const width = (right - left) * scale;
  const height = (bottom - top) * scale;
  const spareWidth = 100 - SIDE_MARGIN * 2 - width;
  // Keep to one side of the half panel or the other, so there is always a way past for the ivy.
  const nudge = randomBetween(random, 0, spareWidth * 0.25);
  const across = SIDE_MARGIN + pickOne(random, [nudge, spareWidth - nudge]);
  const down = randomBetween(random, panelHeight * 0.22, panelHeight * 0.8 - height);
  return { kind, pose, marking, lines, at: [across - left * scale, down - top * scale], scale };
}

/** Marks the animal's whole shape as taken, with a small gap around it. */
export function blockAnimal(space: OpenSpace, animal: PlacedAnimal): void {
  const { lines, at, scale } = animal;
  const toPanel = ([across, down]: Point): Point => [at[0] + across * scale, at[1] + down * scale];
  const closedShapes = [...lines.farParts, ...lines.extraShapes, lines.body, ...lines.nearParts].map((shape) => shape.map(toPanel));
  const openLines = [...lines.branches, ...lines.lines].map((line) => line.map(toPanel));

  for (const line of [...closedShapes, ...openLines]) {
    for (const place of walkAlong(line, 1.5)) {
      space.addCircle(place.at, ANIMAL_GAP);
    }
  }
  for (const spot of space.spots) {
    if (closedShapes.some((shape) => isInside(spot.at, shape))) {
      spot.room = 0;
    }
  }
}
