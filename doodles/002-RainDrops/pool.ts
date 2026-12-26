/**
 * The water at the bottom, as a row of narrow columns side by side.
 *
 * columnWidth: the width of every column, in pixels.
 * heights: the height of the water in each column, in pixels.
 * edgeSpeeds: how fast water crosses each column edge, in pixels per second.
 *   Positive is rightwards. Edge 0 is the left wall, edge 1 is between columns
 *   0 and 1, and so on, so there is one more edge than there are columns.
 *   Nothing crosses the two walls, so their speeds stay 0.
 */
export interface Pool {
  columnWidth: number;
  heights: number[];
  edgeSpeeds: number[];
}

// The water moves in steps this short, because longer ones let fast waves blow up.
const STEP_SECONDS = 1 / 240;
// The fraction of a column that may cross an edge in one step. Below a half,
// a column can never lose more water than it holds.
const LARGEST_CROSSING = 0.4;
// How quickly waves die down. Higher calms the pool sooner.
const CALMING_PER_SECOND = 0.25;
// How quickly neighbouring edges come to share a speed, from 0 to 0.5 per step.
// It smooths out spikes one column wide, and leaves wide waves alone.
const SPIKE_SMOOTHING = 0.06;

/** Returns an empty pool of the given width, in pixels, with columns close to idealColumnWidth. */
export function createPool(width: number, idealColumnWidth: number): Pool {
  const columnCount = Math.max(3, Math.round(width / idealColumnWidth));
  return {
    columnWidth: width / columnCount,
    heights: new Array<number>(columnCount).fill(0),
    edgeSpeeds: new Array<number>(columnCount + 1).fill(0),
  };
}

/** Returns which column x is in. A position beyond a wall gives the column beside that wall. */
export function columnAt(pool: Pool, x: number): number {
  const column = Math.floor(x / pool.columnWidth);
  return Math.min(pool.heights.length - 1, Math.max(0, column));
}

/** Returns the average height of the water, in pixels. */
export function averageHeight(pool: Pool): number {
  const totalHeight = pool.heights.reduce((total, height) => total + height, 0);
  return totalHeight / pool.heights.length;
}

/**
 * Returns how fast the water at x is moving, in pixels per second. Positive is rightwards.
 *
 * The speed changes smoothly from a column's left edge to its right edge. It
 * reaches 0 at the walls, so floating pixels don't pile up against them.
 */
export function waterSpeedAt(pool: Pool, x: number): number {
  const column = columnAt(pool, x);
  const leftSpeed = pool.edgeSpeeds[column]!;
  const rightSpeed = pool.edgeSpeeds[column + 1]!;
  const distanceAcross = x / pool.columnWidth - column;
  return leftSpeed + (rightSpeed - leftSpeed) * distanceAcross;
}

/**
 * Adds water at x, and shoves the water there out to both sides. Changes the pool.
 *
 * amount: the area of water to add, in square pixels.
 * shove: the speed added to the water on each side, in pixels per second.
 */
export function pourWater(pool: Pool, x: number, amount: number, shove: number): void {
  const column = columnAt(pool, x);
  const lastColumn = pool.heights.length - 1;
  const addedHeight = amount / pool.columnWidth;

  // Sharing with the neighbours stops the surface turning spiky.
  pool.heights[Math.max(0, column - 1)]! += addedHeight / 4;
  pool.heights[column]! += addedHeight / 2;
  pool.heights[Math.min(lastColumn, column + 1)]! += addedHeight / 4;

  if (column > 0) {
    pool.edgeSpeeds[column]! -= shove;
  }
  if (column < lastColumn) {
    pool.edgeSpeeds[column + 1]! += shove;
  }
}

/** Speeds up the water at each edge towards its lower side. Changes the pool's edgeSpeeds. */
function pushDownhill(pool: Pool, gravity: number): void {
  const fastestSpeed = (LARGEST_CROSSING * pool.columnWidth) / STEP_SECONDS;
  const speedKept = 1 - CALMING_PER_SECOND * STEP_SECONDS;
  const previousSpeeds = pool.edgeSpeeds.slice();

  for (let edge = 1; edge < pool.heights.length; edge += 1) {
    const slope = (pool.heights[edge]! - pool.heights[edge - 1]!) / pool.columnWidth;
    const speed = previousSpeeds[edge]!;
    const neighbourDifference = previousSpeeds[edge - 1]! + previousSpeeds[edge + 1]! - 2 * speed;

    const smoothedSpeed = speed + SPIKE_SMOOTHING * neighbourDifference;
    const newSpeed = (smoothedSpeed - gravity * slope * STEP_SECONDS) * speedKept;
    pool.edgeSpeeds[edge] = Math.min(fastestSpeed, Math.max(-fastestSpeed, newSpeed));
  }
}

/** Carries water across each edge at that edge's speed. Changes the pool's heights. */
function carryWater(pool: Pool): void {
  const previousHeights = pool.heights.slice();

  for (let edge = 1; edge < pool.heights.length; edge += 1) {
    const speed = pool.edgeSpeeds[edge]!;
    const sourceColumn = speed > 0 ? edge - 1 : edge;
    const crossingHeight = (previousHeights[sourceColumn]! * speed * STEP_SECONDS) / pool.columnWidth;

    pool.heights[edge - 1]! -= crossingHeight;
    pool.heights[edge]! += crossingHeight;
  }
}

/**
 * Lets the water flow for a while. Changes the pool, but not how much water it holds.
 *
 * gravity: how hard the water is pulled level, in pixels per second per second.
 */
export function flowWater(pool: Pool, seconds: number, gravity: number): void {
  const stepCount = Math.round(seconds / STEP_SECONDS);
  for (let step = 0; step < stepCount; step += 1) {
    pushDownhill(pool, gravity);
    carryWater(pool);
  }
}

/** Returns the pool stretched or squeezed to a new width, keeping its water heights. */
export function resizePool(pool: Pool, width: number, idealColumnWidth: number): Pool {
  const resized = createPool(width, idealColumnWidth);
  const columnCount = resized.heights.length;
  resized.heights = resized.heights.map((_, column) => {
    const sourceColumn = Math.floor((column / columnCount) * pool.heights.length);
    return pool.heights[sourceColumn]!;
  });
  return resized;
}
