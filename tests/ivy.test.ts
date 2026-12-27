import { describe, expect, test } from "vitest";
import { isInside, lengthOf, smoothLine, walkAlong, type Point } from "../doodles/005-Ivy/curves";
import { turnBetween } from "../doodles/005-Ivy/ivy";
import { CHOSEN_LOOK } from "../doodles/005-Ivy/look";
import { OpenSpace } from "../doodles/005-Ivy/open-space";
import { createPattern } from "../doodles/005-Ivy/pattern";
import { momentAt, outlineStage, shadeStage } from "../doodles/005-Ivy/timeline";

const TEST_LOOK = {
  ...CHOSEN_LOOK,
  strandSeconds: 5,
  leafSeconds: 1,
  shadeSeconds: 2,
  holdSeconds: 10,
  drainSeconds: 2,
  retreatSeconds: 3,
  pauseSeconds: 1,
};
const SQUARE: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
const DESKTOP_HEIGHT = 208;
const PHONE_HEIGHT = 410;

test("a smooth line passes through every point it was given", () => {
  const line = smoothLine([[0, 0], [10, 20], [30, 5]]);

  expect(line[0]).toEqual([0, 0]);
  expect(line[10]).toEqual([10, 20]);
  expect(line[20]).toEqual([30, 5]);
});

test("the length of a line adds up its pieces", () => {
  expect(lengthOf([[0, 0], [3, 4], [3, 10]])).toBe(11);
});

test("points are inside or outside a square", () => {
  expect(isInside([5, 5], SQUARE)).toBe(true);
  expect(isInside([15, 5], SQUARE)).toBe(false);
  expect(isInside([5, -1], SQUARE)).toBe(false);
});

test("walking along a line stops at even gaps, starting half a gap in", () => {
  const places = walkAlong([[0, 0], [10, 0]], 4);

  expect(places.map((place) => place.at)).toEqual([[2, 0], [6, 0], [10, 0]]);
});

test("turning goes the short way round", () => {
  expect(turnBetween(0, 1)).toBeCloseTo(1);
  expect(turnBetween(3, -3)).toBeCloseTo(0.283);
});

test("a circle takes up the room around it", () => {
  const space = new OpenSpace(100, 200);
  expect(space.roomAt([48, 100])).toBe(25);

  space.addCircle([48, 100], 10);

  expect(space.roomAt([48, 100])).toBe(0);
  expect(space.roomAt([64, 100])).toBeCloseTo(6);
});

test("there is no room outside the panel, and little beside its edges", () => {
  const space = new OpenSpace(100, 200);

  expect(space.roomAt([-5, 100])).toBe(0);
  expect(space.roomAt([8, 100])).toBeCloseTo(8);
});

test("a group is shaded while the next group is outlined", () => {
  expect(outlineStage(0, 0, TEST_LOOK)).toEqual({ start: 0, end: 1 });
  expect(outlineStage(1, 0, TEST_LOOK)).toEqual({ start: 5, end: 6 });
  expect(shadeStage(0, 0, TEST_LOOK)).toEqual({ start: 5, end: 7 });
  expect(shadeStage(0, 1, TEST_LOOK)).toEqual({ start: 8, end: 10 });
});

// Three groups grow for 20 seconds, hold until 30, drain until 32, retreat until 35 and pause until 36.
test.each([
  { seconds: 7, growthSeconds: 7, shadeLeft: 1, isOver: false },
  { seconds: 25, growthSeconds: 20, shadeLeft: 1, isOver: false },
  { seconds: 31, growthSeconds: 20, shadeLeft: 0.5, isOver: false },
  { seconds: 33.5, growthSeconds: 10, shadeLeft: 0, isOver: false },
  { seconds: 35.5, growthSeconds: 0, shadeLeft: 0, isOver: false },
  { seconds: 36, growthSeconds: 0, shadeLeft: 0, isOver: true },
])("at $seconds seconds, the ivy has grown $growthSeconds and kept $shadeLeft of its shading", ({ seconds, ...expected }) => {
  expect(momentAt(seconds, 3, TEST_LOOK)).toMatchObject(expected);
});

test("the same seed gives the same pattern, and another seed a different one", () => {
  const pattern = createPattern(7, DESKTOP_HEIGHT, null);

  expect(createPattern(7, DESKTOP_HEIGHT, null)).toEqual(pattern);
  expect(createPattern(8, DESKTOP_HEIGHT, null).ivy).not.toEqual(pattern.ivy);
});

test("the same animal never comes twice in a row", () => {
  for (let seed = 0; seed < 10; seed += 1) {
    expect(createPattern(seed, DESKTOP_HEIGHT, "deer").animal.kind).not.toBe("deer");
  }
});

// Each seed is its own test, because a slow build machine can't make them all within one test's time limit.
describe.each([DESKTOP_HEIGHT, PHONE_HEIGHT])("a panel %d high", (panelHeight) => {
  test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("is covered in ivy without bald patches, with seed %d", (seed) => {
    const { ivy } = createPattern(seed, panelHeight, null);
    expect(ivy.barestRoom).toBeLessThan(21);
  });
});

test("every branch grows from a strand in an earlier group", () => {
  const { strands } = createPattern(3, PHONE_HEIGHT, null).ivy;

  for (const branch of strands.filter((strand) => strand.group > 0)) {
    const earlier = strands.filter((strand) => strand.group < branch.group);
    expect(earlier.some((strand) => strand.points.includes(branch.points[0]!))).toBe(true);
  }
});
