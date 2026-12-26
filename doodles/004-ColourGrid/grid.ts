/** The size of the drawing, in canvas pixels. */
export interface Area {
  width: number;
  height: number;
}

/**
 * How the squares are arranged. Lengths are in canvas pixels.
 *
 * side: the length of a square's side, always a whole number so that neighbours meet without a seam.
 * left, top: where the grid's top left corner is. Zero or less, because the grid can overhang the screen.
 */
export interface Grid {
  columns: number;
  rows: number;
  side: number;
  left: number;
  top: number;
}

/** A square's place in the grid, counted from 0 at the top left. */
export interface Place {
  column: number;
  row: number;
}

/** A direction on the screen. One of the two is 1 or -1, and the other is 0. */
export interface Direction {
  across: number;
  down: number;
}

// Cropped squares at the edges are easier to notice than a few squares too many or too few.
const OVERHANG_IMPORTANCE = 3;

/** Lays out this many columns, with as many rows as suit the area, and centres them so that they cover it. */
function layOutColumns(area: Area, columns: number): Grid {
  const rows = Math.max(1, Math.round((area.height * columns) / area.width));
  const side = Math.ceil(Math.max(area.width / columns, area.height / rows));
  const left = Math.floor((area.width - columns * side) / 2);
  const top = Math.floor((area.height - rows * side) / 2);
  return { columns, rows, side, left, top };
}

/** Scores how badly a grid suits the area. 0 is perfect: exactly squareCount squares and nothing cropped. */
function misfit(grid: Grid, area: Area, squareCount: number): number {
  const gridSquares = grid.columns * grid.rows;
  const countError = Math.abs(gridSquares / squareCount - 1);
  const gridSurface = gridSquares * grid.side ** 2;
  const overhang = gridSurface / (area.width * area.height) - 1;
  return countError + overhang * OVERHANG_IMPORTANCE;
}

/** Finds the grid of roughly squareCount squares that covers the area with the least cropping. */
export function planGrid(area: Area, squareCount: number): Grid {
  let bestGrid = layOutColumns(area, 1);
  for (let columns = 2; columns <= squareCount; columns += 1) {
    const grid = layOutColumns(area, columns);
    if (misfit(grid, area, squareCount) < misfit(bestGrid, area, squareCount)) {
      bestGrid = grid;
    }
  }
  return bestGrid;
}

/**
 * Finds a square's place from its position along the snake.
 *
 * The snake starts at the top left and runs through every square, going right on
 * the first row, left on the second, and so on. Position 0 is its first square.
 */
export function placeOnSnake(position: number, columns: number): Place {
  const row = Math.floor(position / columns);
  const stepsAlongRow = position % columns;
  const runsRight = row % 2 === 0;
  if (runsRight) {
    return { column: stepsAlongRow, row };
  } else {
    return { column: columns - 1 - stepsAlongRow, row };
  }
}

/**
 * Counts the steps from the start to a square, going forwards along the snake.
 *
 * The snake is a loop: after its last square comes its first one again.
 */
function stepsForwards(position: number, startPosition: number, squareCount: number): number {
  return (position - startPosition + squareCount) % squareCount;
}

/**
 * Counts the steps from the start to a square by the shorter way round the loop.
 *
 * position, startPosition: places along the snake.
 * squareCount: how many squares the whole snake has.
 */
export function stepsFromStart(position: number, startPosition: number, squareCount: number): number {
  const forwards = stepsForwards(position, startPosition, squareCount);
  const backwards = squareCount - forwards;
  return Math.min(forwards, backwards);
}

/**
 * Finds the direction a trail was moving when it reached a square.
 *
 * position, startPosition: places along the snake. The two trails spread out from
 *   startPosition, one each way round the loop, and meet on the far side.
 * The starting square has no trail behind it, so it counts as moving right.
 */
export function travelDirection(position: number, startPosition: number, columns: number, rows: number): Direction {
  if (position === startPosition) {
    return { across: 1, down: 0 };
  }
  const squareCount = columns * rows;
  const isForwardTrail = stepsForwards(position, startPosition, squareCount) <= squareCount / 2;
  const step = isForwardTrail ? 1 : -1;

  let fromPosition = position - step;
  let toPosition = position;
  const justWrapped = fromPosition < 0 || fromPosition >= squareCount;
  if (justWrapped) {
    // The previous square is at the other corner of the screen, so use the way the trail goes next.
    fromPosition = position;
    toPosition = position + step;
  }
  const from = placeOnSnake(fromPosition, columns);
  const to = placeOnSnake(toPosition, columns);
  return { across: to.column - from.column, down: to.row - from.row };
}
