import { Vector3 } from "three";
import { expect, test } from "vitest";
import { createBuds, releaseTime, secondsToLand } from "../doodles/006-CherryBlossom/blossom";
import { grassThickness } from "../doodles/006-CherryBlossom/grass";
import { CHOSEN_LOOK } from "../doodles/006-CherryBlossom/look";
import { proportionsFor, TALL_SCREEN, WIDE_SCREEN } from "../doodles/006-CherryBlossom/proportions";
import { momentAt } from "../doodles/006-CherryBlossom/timeline";
import { createTree, pointAt, radiusAt, reachOf, timeReached, type Branch } from "../doodles/006-CherryBlossom/tree";
import { seededRandom } from "../doodles/shared/random";

const TEST_LOOK = {
  ...CHOSEN_LOOK,
  grassSeconds: 3,
  bareSeconds: 2,
  growSeconds: 60,
  bloomSeconds: 6,
  holdSeconds: 4,
  fallSeconds: 20,
  settleSeconds: 5,
  greySeconds: 4,
  fadeSeconds: 4,
  pauseSeconds: 1,
};
const SEEDS = [0, 1, 2, 3, 4, 5, 6, 7];

const STRAIGHT_BRANCH: Branch = {
  level: 1,
  points: [new Vector3(0, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 2, 0)],
  length: 2,
  radius: 0.1,
  startsAt: 0.2,
  reachesTipAt: 0.6,
  knots: [],
};

// Growing starts at 5 seconds, blooming at 65, falling at 75, greying at 100, fading at 104 and the pause at 108.
test.each([
  { seconds: 4, grownShare: 0, bloomShare: 0, fallingSeconds: 0, greyShare: 0, opacity: 1, isOver: false },
  { seconds: 35, grownShare: 0.55, bloomShare: 0, fallingSeconds: 0, greyShare: 0, opacity: 1, isOver: false },
  { seconds: 68, grownShare: 1, bloomShare: 0.5, fallingSeconds: 0, greyShare: 0, opacity: 1, isOver: false },
  { seconds: 85, grownShare: 1, bloomShare: 1, fallingSeconds: 10, greyShare: 0, opacity: 1, isOver: false },
  { seconds: 102, grownShare: 1, bloomShare: 1, fallingSeconds: 27, greyShare: 0.5, opacity: 1, isOver: false },
  { seconds: 106, grownShare: 1, bloomShare: 1, fallingSeconds: 31, greyShare: 1, opacity: 0.5, isOver: false },
  { seconds: 109, grownShare: 1, bloomShare: 1, fallingSeconds: 34, greyShare: 1, opacity: 0, isOver: true },
])("the scene is right at $seconds seconds", ({ seconds, isOver, ...expected }) => {
  const moment = momentAt(seconds, TEST_LOOK);

  expect(moment.isOver).toBe(isOver);
  expect(moment.grownShare).toBeCloseTo(expected.grownShare);
  expect(moment.bloomShare).toBeCloseTo(expected.bloomShare);
  expect(moment.fallingSeconds).toBeCloseTo(expected.fallingSeconds);
  expect(moment.greyShare).toBeCloseTo(expected.greyShare);
  expect(moment.opacity).toBeCloseTo(expected.opacity);
});

test("the same seed grows the same tree, and another seed a different one", () => {
  const tree = createTree(seededRandom(7), TEST_LOOK, WIDE_SCREEN);

  expect(createTree(seededRandom(7), TEST_LOOK, WIDE_SCREEN)).toEqual(tree);
  expect(createTree(seededRandom(8), TEST_LOOK, WIDE_SCREEN)).not.toEqual(tree);
});

test("halfway along a branch is its middle point, reached halfway through its growing", () => {
  expect(pointAt(STRAIGHT_BRANCH, 0.5).toArray()).toEqual([0, 1, 0]);
  expect(timeReached(STRAIGHT_BRANCH, 0.5)).toBeCloseTo(0.4);
});

test("a tree reaches as far as its widest branch, however high that is", () => {
  const wideBranch = { ...STRAIGHT_BRANCH, points: [new Vector3(0, 1, 0), new Vector3(3, 5, 4)] };

  expect(reachOf({ branches: [STRAIGHT_BRANCH, wideBranch] })).toBe(5);
});

test("a branch gets thinner towards its tip, but never vanishes", () => {
  expect(radiusAt(STRAIGHT_BRANCH, 0)).toBeCloseTo(0.1);
  expect(radiusAt(STRAIGHT_BRANCH, 0.5)).toBeCloseTo(0.0525);
  expect(radiusAt(STRAIGHT_BRANCH, 1)).toBeCloseTo(0.007);
});

test.each(SEEDS)("tree %d is full-grown in time, with its buds on", (seed) => {
  const random = seededRandom(seed);
  const tree = createTree(random, TEST_LOOK, WIDE_SCREEN);
  const lastTip = Math.max(...tree.branches.map((branch) => branch.reachesTipAt));
  const lastBud = Math.max(...createBuds(tree, random, TEST_LOOK).map((bud) => bud.bornAt));

  expect(lastTip).toBeCloseTo(0.94);
  // A bud takes 0.05 of the growing time to reach its full size. The shader for buds sets this.
  expect(lastBud + 0.05).toBeLessThanOrEqual(1.011);
});

test.each(SEEDS)("tree %d keeps its branches off the ground", (seed) => {
  const { branches } = createTree(seededRandom(seed), TEST_LOOK, TALL_SCREEN);
  const lowestTip = Math.min(...branches.map((branch) => branch.points.at(-1)!.y));

  expect(lowestTip).toBeGreaterThan(0.2);
});

test("a petal takes longer to land from higher up", () => {
  expect(secondsToLand(3, 1)).toBeCloseTo(3.6);
  expect(secondsToLand(4, 1)).toBeCloseTo(4.6);
  expect(secondsToLand(0.15, 1)).toBeCloseTo(0.6);
});

test("every petal lands before the colour drains", () => {
  const random = seededRandom(1);
  const slowLanding = 9;

  for (let petal = 0; petal < 1000; petal += 1) {
    expect(releaseTime(random, slowLanding, TEST_LOOK) + slowLanding).toBeLessThanOrEqual(25);
  }
});

test("the grass is thick by the trunk and gone at the edge", () => {
  expect(grassThickness(0, 4)).toBe(1);
  expect(grassThickness(4, 4)).toBe(0);
  expect(grassThickness(5, 4)).toBe(0);
});

test("a phone held upright gets the tall tree, and a desktop the wide one", () => {
  expect(proportionsFor(390 / 800)).toBe(TALL_SCREEN);
  expect(proportionsFor(1440 / 860)).toBe(WIDE_SCREEN);
});
