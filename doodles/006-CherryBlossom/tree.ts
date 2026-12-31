import { Vector3 } from "three";
import { randomBetween, type Random } from "../shared/random";
import type { Look } from "./look";
import type { Proportions } from "./proportions";

/**
 * A place on a branch that swells into a lump, such as where a smaller branch grows out.
 *
 * share: how far along the branch, from 0 at its base to 1 at its tip.
 * direction: which side of the branch bulges. Length 1.
 * size: how far it bulges, as a share of the branch's own radius.
 */
export interface Knot {
  share: number;
  direction: Vector3;
  size: number;
}

/**
 * One branch, from the trunk (level 0) to the smallest twigs (level 3).
 *
 * points: its centre line, evenly spaced from base to tip.
 * radius: its full-grown thickness at the base, from the centre line to the bark.
 * startsAt, reachesTipAt: when it grows, as shares of the tree's growing time from 0 to 1.
 */
export interface Branch {
  level: number;
  points: Vector3[];
  length: number;
  radius: number;
  startsAt: number;
  reachesTipAt: number;
  knots: Knot[];
}

export interface Tree {
  branches: Branch[];
}

/**
 * What makes one tree's outline different from another's.
 *
 * height: roughly how tall it grows, in scene units.
 * forkShare: how far up the trunk the first limb leaves it.
 * spread: the angle between the trunk and its limbs, in radians.
 * rise: how strongly limbs turn towards the sky as they grow. Below 0 they droop.
 * lean: how far the trunk tips over, sideways units for each unit up.
 * thickness: how thick the wood is, compared with a tree of average size.
 * limbStretch is explained in proportions.ts, and gnarl and crookedness in look.ts.
 */
interface Character {
  height: number;
  limbCount: number;
  forkShare: number;
  spread: number;
  rise: number;
  lean: Vector3;
  thickness: number;
  limbStretch: number;
  gnarl: number;
  crookedness: number;
}

/** The settings for all branches of one level. growTime is relative: only the ratios between levels matter. */
interface Level {
  pointCount: number;
  wander: number;
  largestRadius: number;
  growTime: number;
  childGap: number;
  firstChildShare: number;
  childLengths: [number, number];
}

const LEVELS: Level[] = [
  { pointCount: 72, wander: 0.075, largestRadius: 0.36, growTime: 30, childGap: 0, firstChildShare: 0, childLengths: [0.72, 0.95] },
  { pointCount: 36, wander: 0.085, largestRadius: 0.18, growTime: 24, childGap: 0.17, firstChildShare: 0.2, childLengths: [0.3, 0.5] },
  { pointCount: 14, wander: 0.12, largestRadius: 0.06, growTime: 15, childGap: 0.14, firstChildShare: 0.15, childLengths: [0.35, 0.65] },
  { pointCount: 7, wander: 0.12, largestRadius: 0.02, growTime: 8, childGap: 0, firstChildShare: 0, childLengths: [0, 0] },
];
const TWIG_LEVEL = LEVELS.length - 1;

// Successive branches turn by this angle around their parent, as in real plants, so they don't line up.
const GOLDEN_ANGLE = 2.4;
const UP = new Vector3(0, 1, 0);
const BEND_KEPT_PER_STEP = 0.8;
const TOP_BRANCH_COUNT = 7;
const THINNEST_RADIUS = 0.007;
// Branches lower than this turn upwards, to keep them off the grass.
const LOWEST_BRANCH_HEIGHT = 1.3;
// Below this they can't point down at all.
const NO_DROOP_HEIGHT = 0.7;
// The last tips stop growing here, which leaves a moment for the last buds.
const LAST_TIP_AT = 0.94;

/** Grows a random tree around the middle of the scene. The same random numbers give the same tree. */
export function createTree(random: Random, look: Look, proportions: Proportions): Tree {
  const character = createCharacter(random, look, proportions);
  const trunk = growTrunk(random, character);
  const branches = [trunk];
  addChildren(random, trunk, character, branches);
  return { branches: fitIntoGrowingTime(branches) };
}

function createCharacter(random: Random, look: Look, proportions: Proportions): Character {
  const height = randomBetween(random, 3.5, 4.4);
  const leanAngle = random() * Math.PI * 2;
  const leanSize = randomBetween(random, 0, 0.14);
  return {
    height: height * proportions.heightStretch,
    limbCount: Math.round(randomBetween(random, 6, 9)),
    forkShare: randomBetween(random, 0.26, 0.4),
    spread: randomBetween(random, 0.75, 1.2),
    rise: randomBetween(random, -0.012, 0.03),
    lean: new Vector3(Math.cos(leanAngle) * leanSize, 0, Math.sin(leanAngle) * leanSize),
    thickness: height / 4,
    limbStretch: proportions.limbStretch,
    gnarl: look.gnarl,
    crookedness: look.crookedness,
  };
}

function growTrunk(random: Random, character: Character): Branch {
  const base = new Vector3(0, -0.06, 0);
  const heading = UP.clone().add(character.lean).normalize();
  const radius = LEVELS[0]!.largestRadius * randomBetween(random, 0.8, 1.05) * character.thickness;
  return growBranch(random, 0, base, heading, character.height, radius, 0, character);
}

/**
 * Grows a single branch, without its children, by walking a crooked path.
 *
 * heading: the direction it sets off in. Length 1.
 * startsAt: in the same relative time as Level.growTime.
 */
function growBranch(
  random: Random,
  level: number,
  base: Vector3,
  heading: Vector3,
  length: number,
  radius: number,
  startsAt: number,
  character: Character,
): Branch {
  const { pointCount, wander, growTime } = LEVELS[level]!;
  const stepLength = length / (pointCount - 1);
  const wanderSize = wander * character.crookedness * Math.sqrt(stepLength / 0.1);
  const direction = heading.clone();
  // The bend carries over from step to step, so the branch sweeps and kinks instead of only trembling.
  const bend = new Vector3();
  const points = [base.clone()];
  while (points.length < pointCount) {
    const here = points.at(-1)!;
    bend.multiplyScalar(BEND_KEPT_PER_STEP).addScaledVector(randomDirection(random), wanderSize);
    direction.add(bend);
    direction.add(pullOnBranch(level, here, heading, character).multiplyScalar(stepLength / 0.1));
    if (here.y < NO_DROOP_HEIGHT) {
      direction.y = Math.abs(direction.y);
    }
    direction.normalize();
    points.push(here.clone().addScaledVector(direction, stepLength));
  }
  const reachesTipAt = startsAt + growTime * randomBetween(random, 0.85, 1.15);
  return { level, points, length, radius, startsAt, reachesTipAt, knots: createBurls(random, level, character.gnarl) };
}

/** The steady tug that shapes a branch: the trunk seeks the sky, limbs rise or droop, and low ones lift. */
function pullOnBranch(level: number, here: Vector3, heading: Vector3, character: Character): Vector3 {
  if (level === 0) {
    // Pull the trunk back over its roots, so the crown stays above the grass however much it twists.
    const backToRoots = new Vector3(-here.x, 0, -here.z);
    return heading.clone().multiplyScalar(0.05).addScaledVector(backToRoots, 0.14);
  }
  const lift = Math.max(0, LOWEST_BRANCH_HEIGHT - here.y) * 0.45;
  const rise = character.rise * (1 / level);
  return heading.clone().multiplyScalar(0.04).addScaledVector(UP, rise + lift);
}

/** Lumps that have nothing growing out of them. Only thick wood has these. */
function createBurls(random: Random, level: number, gnarl: number): Knot[] {
  const countByLevel = [12, 6, 0, 0];
  const count = Math.round(countByLevel[level]! * gnarl);
  return Array.from({ length: count }, () => ({
    share: randomBetween(random, 0.06, 0.7),
    direction: randomDirection(random),
    size: randomBetween(random, 0.35, 0.9) * gnarl,
  }));
}

/** Grows everything that comes out of this branch, and adds it all to the list. Also adds a knot at each fork. */
function addChildren(random: Random, parent: Branch, character: Character, branches: Branch[]): void {
  if (parent.level === TWIG_LEVEL) {
    return;
  }
  let turn = random() * Math.PI * 2;

  for (const { share, childLevel } of planChildren(random, parent, character)) {
    turn += GOLDEN_ANGLE + randomBetween(random, -0.4, 0.4);
    const base = pointAt(parent, share);
    const parentDirection = directionAt(parent, share);
    const openingAngle = childAngle(random, parent.level, character);
    const heading = turnAwayFrom(parentDirection, openingAngle, turn);

    // Branches near the tip are younger, so they are shorter too.
    const ageShrink = 1 - 0.45 * share;
    const lengthRange = LEVELS[childLevel - 1]!.childLengths;
    const stretch = childLevel === 1 ? character.limbStretch : 1;
    const length = parent.length * randomBetween(random, ...lengthRange) * ageShrink * stretch;
    const radius = Math.min(radiusAt(parent, share) * 0.72, LEVELS[childLevel]!.largestRadius);
    const startsAt = timeReached(parent, share) + randomBetween(random, 0.5, 2.5);

    const child = growBranch(random, childLevel, base, heading, length, radius, startsAt, character);
    parent.knots.push({ share, direction: heading, size: 0.25 + 0.3 * character.gnarl });
    branches.push(child);
    addChildren(random, child, character, branches);
  }
}

/** Where a child grows out, as a share of its parent's length, and which level of branch it is. */
interface ChildPlan {
  share: number;
  childLevel: number;
}

function planChildren(random: Random, parent: Branch, character: Character): ChildPlan[] {
  if (parent.level === 0) {
    const limbs = spreadAlong(random, character.forkShare, character.limbCount, 1);
    // The top of the trunk is as thin as a limb, so it carries smaller branches too. Without them it is a bare spike.
    const topBranches = spreadAlong(random, 0.6, TOP_BRANCH_COUNT, 2);
    return [...limbs, ...topBranches];
  } else {
    const { childGap, firstChildShare } = LEVELS[parent.level]!;
    const count = Math.max(2, Math.round((parent.length * (1 - firstChildShare)) / childGap));
    return spreadAlong(random, firstChildShare, count, parent.level + 1);
  }
}

/** Spaces children out from the first share to near the tip, with uneven gaps. */
function spreadAlong(random: Random, firstShare: number, count: number, childLevel: number): ChildPlan[] {
  const gap = (0.97 - firstShare) / count;
  return Array.from({ length: count }, (_, position) => ({
    share: firstShare + gap * (position + random() * 0.7),
    childLevel,
  }));
}

function childAngle(random: Random, parentLevel: number, character: Character): number {
  if (parentLevel === 0) {
    return character.spread * randomBetween(random, 0.8, 1.15);
  } else {
    return randomBetween(random, 0.55, 1.1);
  }
}

/** Tips a direction over by one angle, then turns it around the original direction by the other. Both in radians. */
function turnAwayFrom(direction: Vector3, tipAngle: number, turnAngle: number): Vector3 {
  const sideways = new Vector3(1, 0, 0);
  if (Math.abs(direction.x) > 0.9) {
    sideways.set(0, 0, 1);
  }
  const hinge = sideways.cross(direction).normalize();
  return direction.clone().applyAxisAngle(hinge, tipAngle).applyAxisAngle(direction, turnAngle);
}

/** Squeezes the relative growing times into shares from 0 to LAST_TIP_AT. */
function fitIntoGrowingTime(branches: Branch[]): Branch[] {
  const lastTime = Math.max(...branches.map((branch) => branch.reachesTipAt));
  const scale = LAST_TIP_AT / lastTime;
  return branches.map((branch) => ({
    ...branch,
    startsAt: branch.startsAt * scale,
    reachesTipAt: branch.reachesTipAt * scale,
  }));
}

/** The full-grown thickness of a branch this far along it, before any lumps. */
export function radiusAt(branch: Branch, share: number): number {
  const taper = 1 - share * 0.95;
  return Math.max(THINNEST_RADIUS, branch.radius * taper);
}

/** When the growing tip of a branch gets this far along it. */
export function timeReached(branch: Branch, share: number): number {
  return branch.startsAt + (branch.reachesTipAt - branch.startsAt) * share;
}

/** The place this far along a branch's centre line. */
export function pointAt(branch: Branch, share: number): Vector3 {
  const position = Math.min(1, Math.max(0, share)) * (branch.points.length - 1);
  const before = Math.min(Math.floor(position), branch.points.length - 2);
  return branch.points[before]!.clone().lerp(branch.points[before + 1]!, position - before);
}

/** Which way a branch is heading this far along it. Length 1. */
export function directionAt(branch: Branch, share: number): Vector3 {
  const position = Math.min(1, Math.max(0, share)) * (branch.points.length - 1);
  const before = Math.min(Math.floor(position), branch.points.length - 2);
  return branch.points[before + 1]!.clone().sub(branch.points[before]!).normalize();
}

/** How far the widest branch gets from the middle of the scene, measured along the ground. */
export function reachOf(tree: Tree): number {
  const reaches = tree.branches.flatMap((branch) => branch.points.map((point) => Math.hypot(point.x, point.z)));
  // Math.max(...reaches) could fail, because there are too many points to pass as arguments.
  return reaches.reduce((widest, reach) => Math.max(widest, reach), 0);
}

/** Any direction, all equally likely. Length 1. */
export function randomDirection(random: Random): Vector3 {
  const height = randomBetween(random, -1, 1);
  const angle = random() * Math.PI * 2;
  const across = Math.sqrt(1 - height * height);
  return new Vector3(Math.cos(angle) * across, height, Math.sin(angle) * across);
}
