import { expect, test } from "vitest";
import { CHOSEN_LOOK } from "../doodles/001-ShapeDrift/look";
import { ALL_OUTLINES, morphOutline, polygonOutline } from "../doodles/001-ShapeDrift/outlines";
import { startTrail, stepTrail } from "../doodles/001-ShapeDrift/trail";

test("every outline has 120 points, so any shape can morph into any other", () => {
  for (const outline of ALL_OUTLINES) {
    expect(outline).toHaveLength(120);
  }
});

test("a square has a corner a quarter of the way round, on the right", () => {
  const corner = polygonOutline(4)[30]!;

  expect(corner.x).toBeCloseTo(1);
  expect(corner.y).toBeCloseTo(0);
});

test("halfway through a morph, a point is halfway to its partner", () => {
  expect(morphOutline([{ x: 0, y: 2 }], [{ x: 4, y: 4 }], 0.5)).toEqual([{ x: 2, y: 3 }]);
});

test.each([
  { screen: "phone", width: 390, height: 750 },
  { screen: "desktop", width: 1920, height: 1000 },
])("the trail never leaves a $screen screen", ({ width, height }) => {
  let trail = startTrail({ width, height });

  for (let shapeCount = 0; shapeCount < 50_000; shapeCount += 1) {
    trail = stepTrail(trail, { width, height }, CHOSEN_LOOK);
    expect(trail.x > 0 && trail.x < width).toBe(true);
    expect(trail.y > 0 && trail.y < height).toBe(true);
  }
});

test("a finished morph starts again from the shape it reached", () => {
  const area = { width: 800, height: 600 };
  const almostFinished = { ...startTrail(area), morphProgress: 0.999 };

  const nextTrail = stepTrail(almostFinished, area, CHOSEN_LOOK);

  expect(nextTrail.startOutline).toBe(almostFinished.targetOutline);
  expect(nextTrail.targetOutline).not.toBe(almostFinished.targetOutline);
  expect(nextTrail.morphProgress).toBe(0);
});
