import { placeOnSnake, planGrid, travelDirection, type Area, type Direction, type Grid } from "./grid";
import type { Look } from "./look";
import { createRound, flipProgress, roundLength, type Round } from "./round";

// After a pause, such as a hidden tab, carry on from here instead of racing to catch up.
const LONGEST_FRAME_SECONDS = 0.1;
// How far the viewer is from the grid, in square sides. Nearer makes the turning edge loom larger.
const VIEWER_DISTANCE = 2.5;
// How much a square darkens when it is edge-on, from 0 for not at all to 1 for black.
const EDGE_SHADE = 0.45;

/** Turns steady progress from 0 to 1 into progress that starts and stops gently. */
function easeInOut(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}

/** The middle of the square at this position along the snake, in canvas pixels. */
function squareCentre(grid: Grid, position: number): { x: number; y: number } {
  const place = placeOnSnake(position, grid.columns);
  return {
    x: grid.left + (place.column + 0.5) * grid.side,
    y: grid.top + (place.row + 0.5) * grid.side,
  };
}

/** Draws a square that isn't turning. */
function drawFlatSquare(
  context: CanvasRenderingContext2D,
  grid: Grid,
  position: number,
  colour: string,
  look: Look,
): void {
  const centre = squareCentre(grid, position);
  const size = Math.round(grid.side * (1 - look.gap));
  const corner = Math.floor(size / 2);
  context.fillStyle = colour;
  context.fillRect(Math.floor(centre.x) - corner, Math.floor(centre.y) - corner, size, size);
}

/**
 * Draws a square part of the way through turning over, as a card seen in perspective.
 *
 * direction: the way the card tips. Its back edge lifts towards the viewer and lands at the front.
 * progress: from 0 for flat, showing oldColour, to 1 for flat again, showing newColour.
 */
function drawTurningSquare(
  context: CanvasRenderingContext2D,
  grid: Grid,
  position: number,
  direction: Direction,
  progress: number,
  oldColour: string,
  newColour: string,
  look: Look,
): void {
  const centre = squareCentre(grid, position);
  const halfSize = (grid.side * (1 - look.gap)) / 2;
  const angle = progress * Math.PI;
  const lift = halfSize * Math.sin(angle);
  const viewerDistance = grid.side * VIEWER_DISTANCE;

  // Nearer things look bigger. The rising edge is nearer than the grid, and the sinking edge is further away.
  const risingScale = viewerDistance / (viewerDistance - lift);
  const sinkingScale = viewerDistance / (viewerDistance + lift);
  const risingAlong = -halfSize * Math.cos(angle) * risingScale;
  const sinkingAlong = halfSize * Math.cos(angle) * sinkingScale;

  // "Along" is the way the card tips, and "sideways" is at a right angle to it.
  const addCorner = (along: number, sideways: number): void => {
    const x = centre.x + along * direction.across - sideways * direction.down;
    const y = centre.y + along * direction.down + sideways * direction.across;
    context.lineTo(x, y);
  };
  context.beginPath();
  addCorner(risingAlong, -halfSize * risingScale);
  addCorner(risingAlong, halfSize * risingScale);
  addCorner(sinkingAlong, halfSize * sinkingScale);
  addCorner(sinkingAlong, -halfSize * sinkingScale);
  context.closePath();

  context.fillStyle = progress < 0.5 ? oldColour : newColour;
  context.fill();
  context.fillStyle = `rgb(0 0 0 / ${EDGE_SHADE * Math.sin(angle)})`;
  context.fill();
}

/** Draws the whole grid as it is this many seconds into the round. */
function drawRound(context: CanvasRenderingContext2D, grid: Grid, round: Round, look: Look, seconds: number): void {
  context.fillStyle = "black";
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);

  const turningPositions: number[] = [];
  round.newColours.forEach((newColour, position) => {
    const progress = flipProgress(position, round, look, seconds);
    if (progress === 0) {
      drawFlatSquare(context, grid, position, round.oldColours[position]!, look);
    } else if (progress === 1) {
      drawFlatSquare(context, grid, position, newColour, look);
    } else {
      turningPositions.push(position);
    }
  });

  // Turning squares rise above the grid, so they go on top of the flat ones.
  for (const position of turningPositions) {
    const progress = easeInOut(flipProgress(position, round, look, seconds));
    const direction = travelDirection(position, round.startPosition, grid.columns, grid.rows);
    const oldColour = round.oldColours[position]!;
    const newColour = round.newColours[position]!;
    drawTurningSquare(context, grid, position, direction, progress, oldColour, newColour, look);
  }
}

/** Makes the first round for a grid, which starts with every square black. */
function createFirstRound(grid: Grid, look: Look): Round {
  const blackSquares = Array<string>(grid.columns * grid.rows).fill("black");
  return createRound(blackSquares, look);
}

/** Adds a canvas to the window element and flips a grid of squares there, one round after another, forever. */
export function startDrawing(windowElement: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const context = canvas.getContext("2d")!;
  const measureCanvas = (): Area => ({
    width: Math.round(windowElement.clientWidth * window.devicePixelRatio),
    height: Math.round(windowElement.clientHeight * window.devicePixelRatio),
  });

  /** Matches the canvas to the area. This also wipes it. */
  const fitCanvas = (area: Area): void => {
    canvas.width = area.width;
    canvas.height = area.height;
  };

  const firstArea = measureCanvas();
  fitCanvas(firstArea);
  let grid = planGrid(firstArea, look.squareCount);
  let round = createFirstRound(grid, look);
  let roundSeconds = 0;

  new ResizeObserver(() => {
    const area = measureCanvas();
    // A hidden or collapsed window has no size to fit the grid to.
    if (area.width === 0 || area.height === 0) {
      return;
    }
    const previousGrid = grid;
    grid = planGrid(area, look.squareCount);
    // The snake runs differently through a new shape of grid, so the old round can't carry on.
    if (grid.columns !== previousGrid.columns || grid.rows !== previousGrid.rows) {
      round = createFirstRound(grid, look);
      roundSeconds = 0;
    }
    fitCanvas(area);
    drawRound(context, grid, round, look, roundSeconds);
  }).observe(windowElement);

  let previousTime = performance.now();

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    roundSeconds += Math.max(0, elapsedSeconds);

    if (roundSeconds >= roundLength(look)) {
      round = createRound(round.newColours, look);
      roundSeconds = 0;
    }
    drawRound(context, grid, round, look, roundSeconds);
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
