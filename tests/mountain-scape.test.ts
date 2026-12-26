import { expect, test } from "vitest";
import { CHOSEN_LOOK } from "../doodles/003-MountainScape/look";
import { createRidge, heightOfWaves, pineOutline, RIDGE_REACH } from "../doodles/003-MountainScape/ridges";
import { createScene } from "../doodles/003-MountainScape/scene";
import { easeInOut, planTimeline, progressOf } from "../doodles/003-MountainScape/timeline";

const TEST_LOOK = {
  ...CHOSEN_LOOK,
  lineSeconds: 3,
  pourSeconds: 4,
  overlapSeconds: 1,
  sunSeconds: 4,
  skySeconds: 6,
  holdSeconds: 8,
  drainSeconds: 3,
  greySeconds: 2,
};

test("each line starts just before the previous pour ends", () => {
  const timeline = planTimeline(2, TEST_LOOK);

  expect(timeline.lines).toEqual([{ start: 0, end: 3 }, { start: 6, end: 9 }]);
  expect(timeline.pours).toEqual([{ start: 3, end: 7 }, { start: 9, end: 13 }]);
});

test("after the ridges come the sun, the sky, a pause and the two fades", () => {
  const timeline = planTimeline(2, TEST_LOOK);

  expect(timeline.sunLine).toEqual({ start: 12, end: 14 });
  expect(timeline.sunPour).toEqual({ start: 14, end: 16 });
  expect(timeline.sky).toEqual({ start: 16, end: 22 });
  expect(timeline.drain).toEqual({ start: 30, end: 33 });
  expect(timeline.grey).toEqual({ start: 33, end: 35 });
});

test("a scene with five ridges lasts 55 seconds", () => {
  expect(planTimeline(5, CHOSEN_LOOK).grey.end).toBe(55);
});

test.each([
  { seconds: 0, progress: 0 },
  { seconds: 10, progress: 0 },
  { seconds: 15, progress: 0.25 },
  { seconds: 30, progress: 1 },
  { seconds: 99, progress: 1 },
])("at $seconds seconds, a stage from 10 to 30 is $progress done", ({ seconds, progress }) => {
  expect(progressOf({ start: 10, end: 30 }, seconds)).toBe(progress);
});

test("easing keeps the start, middle and end in place", () => {
  expect(easeInOut(0)).toBe(0);
  expect(easeInOut(0.5)).toBe(0.5);
  expect(easeInOut(1)).toBe(1);
});

test("waves add together", () => {
  const waves = [
    { height: 3, length: 4, shift: 0 },
    { height: 2, length: 1, shift: 0.25 },
  ];

  // At 1 across, the first wave is a quarter of the way along, at its top. So is the second.
  expect(heightOfWaves(waves, 1)).toBeCloseTo(5);
});

test("a pine starts and ends on the ground, with its tip in the middle", () => {
  const pine = pineOutline({ across: 10, up: 5 }, 8, 4, 3);

  expect(pine[0]!.up).toBe(5);
  expect(pine.at(-1)!.up).toBe(5);
  expect(Math.max(...pine.map((point) => point.up))).toBe(13);
  expect(Math.min(...pine.map((point) => point.across))).toBe(8);
  expect(Math.max(...pine.map((point) => point.across))).toBe(12);
});

test.each([0, 0.5, 1])("a ridge of nearness %d reaches both ends and stays between ground and treetops", (nearness) => {
  const ridge = createRidge(nearness, CHOSEN_LOOK);

  expect(ridge.outline[0]!.across).toBeLessThan(-RIDGE_REACH + 0.01);
  expect(ridge.outline.at(-1)!.across).toBeGreaterThan(RIDGE_REACH - 0.1);
  const highestGround = 0.045 + 0.02 + 0.005;
  for (const point of ridge.outline) {
    expect(Math.abs(point.up)).toBeLessThanOrEqual(highestGround + ridge.tallestTree);
  }
});

test("scenes have 4 or 5 ridges, and never repeat the previous sunset", () => {
  let previousScene = createScene(CHOSEN_LOOK, null);

  for (let sceneNumber = 0; sceneNumber < 50; sceneNumber += 1) {
    const scene = createScene(CHOSEN_LOOK, previousScene.sunset);
    expect([4, 5]).toContain(scene.ridges.length);
    expect(scene.sunset).not.toBe(previousScene.sunset);
    previousScene = scene;
  }
});
