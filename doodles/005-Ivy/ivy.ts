import type { Point } from "./curves";
import { LEAF_CENTRE, LEAF_RADIUS, LEAF_SHAPES } from "./leaves";
import { OVERFLOW, type OpenSpace, type Spot } from "./open-space";
import { randomBetween, type Random } from "../shared/random";

/**
 * One stem of ivy, in panel units.
 *
 * points: from its root to its end, STEP apart.
 * group: strands in the same group are drawn together. Group 0 is drawn first.
 */
export interface Strand {
  points: Point[];
  group: number;
  width: number;
}

/**
 * One leaf or berry, growing from a strand.
 *
 * along: how far along its strand it grows, from 0 at the root to 1 at the end.
 * stalk: a short curved line from the strand to the leaf.
 * angle: how far the leaf is turned clockwise from upright, in radians.
 * scale: panel units for each unit of the leaf drawing.
 * shape: which of LEAF_SHAPES it is. tone: from 0 to 1, for choosing its colour.
 */
export interface Leaf {
  strandNumber: number;
  along: number;
  stalk: [Point, Point, Point];
  angle: number;
  scale: number;
  shape: number;
  tone: number;
}

export interface Berry {
  strandNumber: number;
  along: number;
  centre: Point;
  radius: number;
}

/** barestRoom: the radius of the largest empty circle left between the strands, before the leaves are added. */
export interface Ivy {
  barestRoom: number;
  strands: Strand[];
  leaves: Leaf[];
  berries: Berry[];
}

const STEP = 1.6;
const UP = -Math.PI / 2;
const LONGEST_STRAND_STEPS = 95;
const FEWEST_STEPS = 13;
// A strand ignores crowding for its first few steps, while it leaves the one it grows from.
const STEPS_TO_BREAK_FREE = 9;
// A growing strand sees its own stem as an obstacle, except for this many of its newest steps.
const NEWEST_STEPS = 12;
// Strands turn at most this far in one step, in radians.
const SHARPEST_TURN = 0.17;
// More room than this makes no difference to where a strand goes.
const ENOUGH_ROOM = 13;
const TOO_CROWDED = 6;
// New strands are added until no spot has this much room.
const ROOM_FOR_STRAND = 14;
const STRANDS_PER_GROUP = 3;
// Good layouts need about 30 tries at most. One that needs more is boxed in, and would waste seconds on hopeless spots.
const MOST_BRANCH_TRIES = 40;

const SMALLEST_LEAF = 5.6;
// The leaf on the end of a strand can be smaller, because a small leaf looks better than a bare stub.
const SMALLEST_TIP_LEAF = 2.6;
const LARGEST_LEAF = 13.5;
// Leaves keep at least this much olive between them, in panel units.
const LEAF_GAP = 3.6;
const SMALLEST_BERRY = 1.9;
const LARGEST_BERRY = 2.6;
// The rest of the smallest gaps are left empty.
const BERRY_CHANCE = 0.15;
// Berries sit against their strand, with their centres this much further away than their radius.
const BERRY_OFFSET = 1;
const LONGEST_STALK = 16;

function moveFrom([across, down]: Point, heading: number, distance: number): Point {
  return [across + Math.cos(heading) * distance, down + Math.sin(heading) * distance];
}

function distanceBetween(first: Point, second: Point): number {
  return Math.hypot(first[0] - second[0], first[1] - second[1]);
}

function headingTo(from: Point, to: Point): number {
  return Math.atan2(to[1] - from[1], to[0] - from[0]);
}

/** The turn from one heading to another the short way round, from -PI to PI. */
export function turnBetween(from: number, to: number): number {
  const turn = to - from;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/** Picks the turn that leads to the most room, without straying far from the wanted heading. */
function steer(space: OpenSpace, at: Point, heading: number, wantedHeading: number): number {
  let bestHeading = heading;
  let bestScore = -Infinity;
  for (const share of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) {
    const candidate = heading + share * SHARPEST_TURN;
    const roomSoon = Math.min(ENOUGH_ROOM, space.roomAt(moveFrom(at, candidate, 6)));
    const roomLater = Math.min(ENOUGH_ROOM, space.roomAt(moveFrom(at, heading + share * SHARPEST_TURN * 4, 13)));
    const straying = Math.abs(turnBetween(candidate, wantedHeading));
    const score = roomSoon + roomLater - straying * 9;
    if (score > bestScore) {
      bestScore = score;
      bestHeading = candidate;
    }
  }
  return bestHeading;
}

/**
 * Grows one strand from a point, swaying from side to side as it climbs around whatever is in the way.
 * It heads for the target first, or straight for the top if that is null. The space is updated as it grows.
 */
function growStrand(space: OpenSpace, random: Random, root: Point, firstHeading: number, target: Point | null): Point[] {
  const points: Point[] = [root];
  const swaySize = randomBetween(random, 0.7, 1.15);
  const swayLength = randomBetween(random, 26, 42);
  const swayStart = random() * Math.PI * 2;
  let heading = firstHeading;
  let goal = target;

  for (let stepNumber = 1; stepNumber <= LONGEST_STRAND_STEPS; stepNumber += 1) {
    const at = points.at(-1)!;
    if (goal !== null && distanceBetween(at, goal) < 6) {
      goal = null;
    }
    const swayingUp = UP + swaySize * Math.sin(swayStart + (stepNumber / swayLength) * Math.PI * 2);
    heading = steer(space, at, heading, goal === null ? swayingUp : headingTo(at, goal));
    const next = moveFrom(at, heading, STEP);
    const isFree = stepNumber > STEPS_TO_BREAK_FREE;
    if (next[1] < -OVERFLOW || (isFree && space.roomAt(next) < TOO_CROWDED)) {
      break;
    }
    points.push(next);
    if (points.length > NEWEST_STEPS) {
      space.addCircle(points[points.length - 1 - NEWEST_STEPS]!, 0);
    }
  }
  points.slice(-NEWEST_STEPS).forEach((point) => space.addCircle(point, 0));
  return points;
}

/** The place on any strand that is nearest to a point. */
function nearestOnStrands(strands: Strand[], place: Point): { strandNumber: number; pointNumber: number; distance: number } {
  let nearest = { strandNumber: 0, pointNumber: 0, distance: Infinity };
  strands.forEach((strand, strandNumber) => {
    strand.points.forEach((point, pointNumber) => {
      const distance = distanceBetween(point, place);
      if (distance < nearest.distance) {
        nearest = { strandNumber, pointNumber, distance };
      }
    });
  });
  return nearest;
}

/** The lowest spot with enough room for another strand, or undefined if the panel is covered. */
function lowestOpenSpot(space: OpenSpace, skipped: Point[]): Spot | undefined {
  // Spots run from top to bottom, so the last match is the lowest.
  return space.spots.findLast((spot) => {
    return spot.room >= ROOM_FOR_STRAND && skipped.every((point) => distanceBetween(point, spot.at) > 8);
  });
}

/** Grows strands from the bottom, then branches off them, until they reach every part of the panel. */
function growStrands(space: OpenSpace, random: Random, panelHeight: number): Strand[] {
  const strands: Strand[] = [];
  for (const across of [randomBetween(random, 16, 34), randomBetween(random, 62, 82)]) {
    const points = growStrand(space, random, [across, panelHeight + OVERFLOW], UP, null);
    strands.push({ points, group: 0, width: 2 });
  }

  const skipped: Point[] = [];
  let group = 1;
  let strandsInGroup = 0;
  while (skipped.length < MOST_BRANCH_TRIES) {
    const open = lowestOpenSpot(space, skipped);
    if (open === undefined) {
      break;
    }
    const nearest = nearestOnStrands(strands, open.at);
    const parent = strands[nearest.strandNumber]!;
    // Leave the parent a little below the open spot, so that the branch grows upwards.
    const rootNumber = Math.max(0, nearest.pointNumber - 6);
    const root = parent.points[rootNumber]!;
    const beyondRoot = parent.points[rootNumber + 1] ?? open.at;
    const points = growStrand(space, random, root, headingTo(root, beyondRoot), open.at);
    skipped.push(open.at);
    if (points.length < FEWEST_STEPS) {
      continue;
    }
    // A branch can't be drawn at the same time as the strand it grows from.
    if (strandsInGroup === STRANDS_PER_GROUP || parent.group === group) {
      group += 1;
      strandsInGroup = 0;
    }
    strands.push({ points, group, width: 1.6 });
    strandsInGroup += 1;
  }
  return strands;
}

/** Whether a straight line from start to end stays out of every leaf. */
function isClearPath(start: Point, end: Point, leafCircles: { centre: Point; radius: number }[]): boolean {
  for (const progress of [0.25, 0.5, 0.75]) {
    const place: Point = [start[0] + (end[0] - start[0]) * progress, start[1] + (end[1] - start[1]) * progress];
    if (leafCircles.some((circle) => distanceBetween(circle.centre, place) < circle.radius * 0.8)) {
      return false;
    }
  }
  return true;
}

/** Collects leaves, and takes up the room they need. */
class LeafCollector {
  readonly leaves: Leaf[] = [];
  readonly circles: { centre: Point; radius: number }[] = [];

  constructor(
    private readonly space: OpenSpace,
    private readonly random: Random,
    private readonly strands: Strand[],
  ) {}

  /** Adds a leaf that fills a circle, on a stalk from one of its strand's points. */
  add(strandNumber: number, rootNumber: number, centre: Point, radius: number): void {
    const { points } = this.strands[strandNumber]!;
    const root = points[rootNumber]!;
    const scale = radius / LEAF_RADIUS;
    const heading = headingTo(root, centre);
    const joint = moveFrom(centre, heading + Math.PI, -LEAF_CENTRE[1] * scale);
    const strandHeading = headingTo(root, points[rootNumber + 1] ?? centre);
    const bend = moveFrom(root, strandHeading, distanceBetween(root, joint) * 0.5);
    this.leaves.push({
      strandNumber,
      along: rootNumber / (points.length - 1),
      stalk: [root, bend, joint],
      angle: heading - UP,
      scale,
      shape: Math.floor(this.random() * LEAF_SHAPES.length),
      tone: this.random(),
    });
    this.circles.push({ centre, radius });
    this.space.addCircle(centre, radius + LEAF_GAP);
  }
}

/** Puts a leaf on the end of each strand that has room for one, so that none ends in a bare stub. */
function addTipLeaves(space: OpenSpace, strands: Strand[], collector: LeafCollector): void {
  strands.forEach(({ points }, strandNumber) => {
    const tip = points.at(-1)!;
    const heading = headingTo(points.at(-3)!, tip);
    for (const distance of [9, 7, 5, 4, 3]) {
      const centre = moveFrom(tip, heading, distance);
      const radius = Math.min(distance, space.roomAt(centre));
      if (radius >= SMALLEST_TIP_LEAF && radius >= distance * 0.6) {
        collector.add(strandNumber, points.length - 1, centre, radius);
        return;
      }
    }
  });
}

/** Fills the room between the strands: big leaves first, then smaller ones, then berries in some of the last gaps. */
function addLeaves(space: OpenSpace, random: Random, strands: Strand[]): { leaves: Leaf[]; berries: Berry[] } {
  const collector = new LeafCollector(space, random, strands);
  const berries: Berry[] = [];
  addTipLeaves(space, strands, collector);

  while (true) {
    const wantedRadius = randomBetween(random, LARGEST_LEAF * 0.72, LARGEST_LEAF);
    const roomiest = roomiestSpot(space, wantedRadius);
    if (roomiest.room < SMALLEST_BERRY) {
      return { leaves: collector.leaves, berries };
    }

    const { at: centre } = roomiest;
    const nearest = nearestOnStrands(strands, centre);
    const { points } = strands[nearest.strandNumber]!;
    // Start the stalk a little lower on the strand, so that the leaf points onwards.
    const rootNumber = Math.max(0, nearest.pointNumber - 3);
    const radius = Math.min(roomiest.room, wantedRadius);
    const isReachable =
      nearest.distance < radius + LONGEST_STALK && isClearPath(points[rootNumber]!, centre, collector.circles);

    if (!isReachable) {
      roomiest.room = 0;
    } else if (radius >= SMALLEST_LEAF) {
      collector.add(nearest.strandNumber, rootNumber, centre, radius);
    } else if (random() > BERRY_CHANCE) {
      space.addCircle(centre, radius);
    } else {
      const berryRadius = Math.min(radius * 0.8, LARGEST_BERRY);
      const besideStrand = points[nearest.pointNumber]!;
      const berryCentre = moveFrom(besideStrand, headingTo(besideStrand, centre), berryRadius + BERRY_OFFSET);
      const isOverlapping = [...collector.circles, ...berries].some((circle) => {
        return distanceBetween(circle.centre, berryCentre) < circle.radius + berryRadius;
      });
      if (!isOverlapping) {
        const along = nearest.pointNumber / (points.length - 1);
        berries.push({ strandNumber: nearest.strandNumber, along, centre: berryCentre, radius: berryRadius });
        space.addCircle(berryCentre, berryRadius + LEAF_GAP);
      }
      // Use up the gap too, so that it doesn't get another berry.
      space.addCircle(centre, radius);
    }
  }
}

/** The first spot with at least the wanted room, or else the one with the most. */
function roomiestSpot(space: OpenSpace, wantedRoom: number): Spot {
  let roomiest = space.spots[0]!;
  for (const spot of space.spots) {
    // Beyond the wanted size, extra room doesn't help.
    if (Math.min(spot.room, wantedRoom) > roomiest.room) {
      roomiest = spot;
    }
  }
  return roomiest;
}

/** Grows ivy over all the room left in half a panel. The space is used up along the way. */
export function growIvy(space: OpenSpace, random: Random, panelHeight: number): Ivy {
  const strands = growStrands(space, random, panelHeight);
  const barestRoom = Math.max(...space.spots.map((spot) => spot.room));
  return { strands, barestRoom, ...addLeaves(space, random, strands) };
}
