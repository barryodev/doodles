import { Vector3 } from "three";
import { expect, test } from "vitest";
import { Flock, gatheringStrength } from "../doodles/008-Flock/flock";
import { addManoeuvrePush, shouldCopy, type Manoeuvre, type Performance } from "../doodles/008-Flock/manoeuvre";
import { findWatchedBirds, WATCHED_BIRDS } from "../doodles/008-Flock/neighbours";
import { aimShare, chooseFirstBird, openingWidth, pullBackProgress } from "../doodles/008-Flock/opening";
import { seededRandom } from "../doodles/shared/random";

const LEFT_TURN: Manoeuvre = { number: 2, turnRate: 1, climbRate: 0, rock: 0, seconds: 2 };
const OLDER_TURN: Manoeuvre = { ...LEFT_TURN, number: 1 };
const NEVER_TURNED: Performance = { current: null, secondsIn: 0 };

test("a bird watches its seven nearest birds, nearest first", () => {
  // Nine birds in a row along x, at 0, 1, 2 and so on.
  const places = new Float32Array([0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap((x) => [x, 0, 0]));
  const watched = new Uint16Array(9 * WATCHED_BIRDS);
  findWatchedBirds(0, places, watched);
  expect([...watched.slice(0, 7)]).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test.each([
  { scene: "a neighbour already turning", own: NEVER_TURNED, seen: { current: LEFT_TURN, secondsIn: 0.5 }, expected: true },
  { scene: "a neighbour that has only just started", own: NEVER_TURNED, seen: { current: LEFT_TURN, secondsIn: 0.01 }, expected: false },
  { scene: "a neighbour that has finished", own: NEVER_TURNED, seen: { current: LEFT_TURN, secondsIn: 3 }, expected: false },
  { scene: "a turn it has already done", own: { current: LEFT_TURN, secondsIn: 1 }, seen: { current: LEFT_TURN, secondsIn: 0.5 }, expected: false },
  { scene: "an older turn", own: { current: LEFT_TURN, secondsIn: 1 }, seen: { current: OLDER_TURN, secondsIn: 1 }, expected: false },
])("seeing $scene: copying is $expected", ({ own, seen, expected }) => {
  expect(shouldCopy(own, seen)).toBe(expected);
});

test("a left turn pushes a bird to its left, hardest halfway through", () => {
  const acceleration = new Vector3();
  addManoeuvrePush({ current: LEFT_TURN, secondsIn: 1 }, new Vector3(0, 0, 10), acceleration);
  // Flying along +z, left is +x. Ten metres a second, turning at one radian a second.
  expect(acceleration.x).toBeCloseTo(10);
  expect(acceleration.z).toBeCloseTo(0);
});

test("a turn started by one bird reaches the whole flock within three seconds", () => {
  const flock = new Flock(200, 3, seededRandom(1));
  flock.startManoeuvre(flock.birds[0]!, { turnRate: 1, climbRate: 0, rock: 0, seconds: 2 });
  for (let frame = 0; frame < 180; frame++) {
    flock.advance(1 / 60);
  }
  const birdsReached = flock.birds.filter((bird) => bird.performance.current !== null).length;
  expect(birdsReached).toBe(200);
});

test.each([1, 2, 3])("a minute of flight keeps the flock together and near home, seed %i", (seed) => {
  const flock = new Flock(200, 3, seededRandom(seed));
  for (let frame = 0; frame < 3600; frame++) {
    flock.advance(1 / 60);
  }
  const furthestFromMiddle = Math.max(...flock.birds.map((bird) => bird.place.distanceTo(flock.middle)));
  expect(furthestFromMiddle).toBeLessThan(25);
  expect(flock.middle.length()).toBeLessThan(30);
});

// The flock gathers for the last 9 of every 44 seconds.
test.each([
  { secondsFlown: 34, expected: 0 },
  { secondsFlown: 39, expected: 1 },
  { secondsFlown: 45, expected: 0 },
  { secondsFlown: 83, expected: 1 },
])("after $secondsFlown seconds, the gathering strength is $expected", ({ secondsFlown, expected }) => {
  expect(gatheringStrength(secondsFlown)).toBe(expected);
});

// Hold for 4 seconds, then pull back for 10.
test.each([
  { secondsShown: 0, expected: 0 },
  { secondsShown: 4, expected: 0 },
  { secondsShown: 9, expected: 0.5 },
  { secondsShown: 14, expected: 1 },
  { secondsShown: 60, expected: 1 },
])("$secondsShown seconds into the opening, the pull-back progress is $expected", ({ secondsShown, expected }) => {
  expect(pullBackProgress({ holdSeconds: 4, pullBackSeconds: 10 }, secondsShown)).toBeCloseTo(expected);
});

test("the view widens by the same factor for each half of the pull-back", () => {
  expect(openingWidth(2, 32, 0)).toBeCloseTo(2);
  expect(openingWidth(2, 32, 0.5)).toBeCloseTo(8);
  expect(openingWidth(2, 32, 1)).toBeCloseTo(32);
});

test("the aim moves from the bird to the middle of the flock as the view widens", () => {
  expect(aimShare(2, 32, 2)).toBe(0);
  expect(aimShare(2, 32, 17)).toBe(0.5);
  expect(aimShare(2, 32, 32)).toBe(1);
});

test("the opening picks a bird in open sky, not one hidden behind another", () => {
  const watcherPlace = new Vector3(0, 0, 100);
  const inFront = new Vector3(0, 0, 10);
  const hiddenBehind = new Vector3(0, 0, -10);
  const alone = new Vector3(5, 0, 0);
  expect(chooseFirstBird([inFront, hiddenBehind, alone], watcherPlace)).toBe(2);
});
