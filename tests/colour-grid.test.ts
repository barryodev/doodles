import { expect, test } from "vitest";
import { pointOnCurve, randomCurve, type Curve } from "../doodles/004-ColourGrid/colours";
import { placeOnSnake, planGrid, stepsFromStart, travelDirection } from "../doodles/004-ColourGrid/grid";
import { CHOSEN_LOOK } from "../doodles/004-ColourGrid/look";
import { flipProgress, roundLength, type Round } from "../doodles/004-ColourGrid/round";

test("a screen that divides exactly gets 200 squares with nothing cropped", () => {
  expect(planGrid({ width: 1000, height: 500 }, 200)).toEqual({ columns: 20, rows: 10, side: 50, left: 0, top: 0 });
});

test("a screen that doesn't divide exactly is covered, with the overhang shared between both sides", () => {
  expect(planGrid({ width: 1000, height: 520 }, 200)).toEqual({ columns: 20, rows: 10, side: 52, left: -20, top: 0 });
});

test.each([
  { name: "phone", width: 390, height: 760 },
  { name: "phone on its side", width: 844, height: 350 },
  { name: "laptop", width: 1440, height: 860 },
  { name: "ultrawide", width: 3440, height: 1400 },
])("a $name shows about 200 squares and is fully covered", ({ width, height }) => {
  const grid = planGrid({ width, height }, 200);

  expect(grid.columns * grid.rows).toBeGreaterThan(180);
  expect(grid.columns * grid.rows).toBeLessThan(220);
  expect(grid.left + grid.columns * grid.side).toBeGreaterThanOrEqual(width);
  expect(grid.top + grid.rows * grid.side).toBeGreaterThanOrEqual(height);
});

test.each([
  { position: 0, column: 0, row: 0 },
  { position: 4, column: 4, row: 0 },
  { position: 5, column: 4, row: 1 },
  { position: 9, column: 0, row: 1 },
  { position: 10, column: 0, row: 2 },
])("on a snake 5 wide, square $position is in column $column of row $row", ({ position, column, row }) => {
  expect(placeOnSnake(position, 5)).toEqual({ column, row });
});

test("the two trails leave the start in opposite directions", () => {
  expect(travelDirection(3, 2, 5, 4)).toEqual({ across: 1, down: 0 });
  expect(travelDirection(1, 2, 5, 4)).toEqual({ across: -1, down: 0 });
});

test("trails move straight down or up when they change row", () => {
  expect(travelDirection(5, 2, 5, 4)).toEqual({ across: 0, down: 1 });
  expect(travelDirection(4, 7, 5, 4)).toEqual({ across: 0, down: -1 });
});

test("a trail that wraps round enters at the other end of the snake", () => {
  // The last row of four runs left, so going backwards from its end means moving right.
  expect(travelDirection(0, 18, 5, 4)).toEqual({ across: 1, down: 0 });
  expect(travelDirection(19, 2, 5, 4)).toEqual({ across: 1, down: 0 });
});

test("steps are counted the shorter way round the loop", () => {
  expect(stepsFromStart(5, 2, 20)).toBe(3);
  expect(stepsFromStart(19, 2, 20)).toBe(3);
  expect(stepsFromStart(12, 2, 20)).toBe(10);
});

// Eight squares, starting from the third, with a new pair every 2 seconds.
const TEST_LOOK = { ...CHOSEN_LOOK, fillSeconds: 12, flipSeconds: 4, holdSeconds: 3 };
const TEST_ROUND: Round = {
  startPosition: 2,
  oldColours: Array<string>(8).fill("black"),
  newColours: Array<string>(8).fill("red"),
};

test("neighbours on both sides flip together, while the start is still turning", () => {
  expect(flipProgress(2, TEST_ROUND, TEST_LOOK, 3)).toBe(0.75);
  expect(flipProgress(1, TEST_ROUND, TEST_LOOK, 3)).toBe(0.25);
  expect(flipProgress(3, TEST_ROUND, TEST_LOOK, 3)).toBe(0.25);
  expect(flipProgress(4, TEST_ROUND, TEST_LOOK, 3)).toBe(0);
});

test("the square opposite the start flips last, just as the fill time runs out", () => {
  expect(flipProgress(6, TEST_ROUND, TEST_LOOK, 8)).toBe(0);
  expect(flipProgress(6, TEST_ROUND, TEST_LOOK, 10)).toBe(0.5);
  expect(flipProgress(6, TEST_ROUND, TEST_LOOK, 12)).toBe(1);
});

test("a round lasts for the fill time plus the pause", () => {
  expect(roundLength(TEST_LOOK)).toBe(15);
});

test("a curve joins its two ends, and bends towards the points between them", () => {
  const curve: Curve = {
    start: { hue: 0, lightness: 40 },
    firstPull: { hue: 80, lightness: 80 },
    secondPull: { hue: 80, lightness: 80 },
    end: { hue: 160, lightness: 40 },
  };

  expect(pointOnCurve(curve, 0)).toEqual({ hue: 0, lightness: 40 });
  expect(pointOnCurve(curve, 0.5)).toEqual({ hue: 80, lightness: 70 });
  expect(pointOnCurve(curve, 1)).toEqual({ hue: 160, lightness: 40 });
});

test("random curves stay away from black and white", () => {
  for (let curveNumber = 0; curveNumber < 50; curveNumber += 1) {
    const middle = pointOnCurve(randomCurve(CHOSEN_LOOK), 0.5);
    expect(middle.lightness).toBeGreaterThanOrEqual(CHOSEN_LOOK.darkest);
    expect(middle.lightness).toBeLessThanOrEqual(CHOSEN_LOOK.lightest);
  }
});
