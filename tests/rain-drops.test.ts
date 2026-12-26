import { expect, test } from "vitest";
import { CHOSEN_LOOK } from "../doodles/002-RainDrops/look";
import { averageHeight, columnAt, createPool, flowWater, pourWater, waterSpeedAt } from "../doodles/002-RainDrops/pool";
import { createWeather, levelAfterLeak, stepWeather, switchLeaks, waterLevel } from "../doodles/002-RainDrops/rain";

test("poured water raises the pool by its area divided by the width", () => {
  const pool = createPool(100, 10);

  pourWater(pool, 0, 500, 0);

  expect(averageHeight(pool)).toBeCloseTo(5);
});

test("flowing never creates, loses or overdraws water", () => {
  const pool = createPool(100, 10);
  pourWater(pool, 5, 2000, 300);

  for (let second = 0; second < 20; second += 1) {
    flowWater(pool, 1, 900);
    expect(averageHeight(pool)).toBeCloseTo(20);
    expect(Math.min(...pool.heights)).toBeGreaterThanOrEqual(0);
  }
});

test("a heap of water at one side sloshes over to the other", () => {
  const pool = createPool(100, 10);
  pool.heights = [60, 60, 60, 60, 60, 20, 20, 20, 20, 20];

  flowWater(pool, 0.5, 900);

  expect(pool.heights[9]).toBeGreaterThan(pool.heights[0]!);
});

test("the pool ends up level when it is left alone", () => {
  const pool = createPool(100, 10);
  pourWater(pool, 5, 2000, 0);

  flowWater(pool, 60, 900);

  expect(pool.heights[0]).toBeCloseTo(20, 1);
  expect(pool.heights[9]).toBeCloseTo(20, 1);
});

test("positions beyond the walls count as the column beside the wall", () => {
  const pool = createPool(100, 10);

  expect(columnAt(pool, -5)).toBe(0);
  expect(columnAt(pool, 105)).toBe(9);
});

test("the water slows to a stop at the wall", () => {
  const pool = createPool(100, 10);
  pool.edgeSpeeds[1] = 40;

  expect(waterSpeedAt(pool, 0)).toBe(0);
  expect(waterSpeedAt(pool, 5)).toBe(20);
  expect(waterSpeedAt(pool, 10)).toBe(40);
});

test("a leak lowers a floating pixel, and takes one at the floor", () => {
  expect(levelAfterLeak(1, 100, 50)).toBe(1);
  expect(levelAfterLeak(0.75, 100, 50)).toBe(0.5);
  expect(levelAfterLeak(0.25, 100, 50)).toBeLessThan(0);
});

test.each([
  { level: 0.5, wasDraining: false, isDraining: true },
  { level: 0.4, wasDraining: true, isDraining: true },
  { level: 0.4, wasDraining: false, isDraining: false },
  { level: 0.3, wasDraining: true, isDraining: false },
])("at level $level, draining goes from $wasDraining to $isDraining", ({ level, wasDraining, isDraining }) => {
  const weather = createWeather({ width: 400, height: 1000 }, CHOSEN_LOOK);
  weather.pool.heights.fill(level * 1000);
  weather.isDraining = wasDraining;

  switchLeaks(weather);

  expect(weather.isDraining).toBe(isDraining);
});

test.each([
  { screen: "phone", width: 390, height: 750 },
  { screen: "desktop", width: 1920, height: 1000 },
])("on a $screen, the water keeps going back and forth between 30% and 50%", ({ width, height }) => {
  const weather = createWeather({ width, height }, CHOSEN_LOOK);
  const levels: number[] = [];

  for (let second = 0; second < 300; second += 1) {
    for (let step = 0; step < 60; step += 1) {
      stepWeather(weather, CHOSEN_LOOK, 1 / 60);
    }
    levels.push(waterLevel(weather));
  }

  const levelsOnceFull = levels.slice(60);
  // One big drop can push the level a little past either end.
  expect(Math.min(...levelsOnceFull)).toBeGreaterThan(0.28);
  expect(Math.min(...levelsOnceFull)).toBeLessThan(0.33);
  expect(Math.max(...levelsOnceFull)).toBeGreaterThan(0.47);
  expect(Math.max(...levelsOnceFull)).toBeLessThan(0.53);
}, 30_000);
