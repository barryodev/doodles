import type { Point } from "./curves";

// The distance between neighbouring spots, in panel units.
const SPOT_GAP = 1.6;
// Spots carry on this far above and below the panel, so the pattern runs off the screen.
export const OVERFLOW = 12;

// Nothing needs more room than this, so more isn't measured. That keeps filling in a circle quick.
const MOST_ROOM = 25;

export interface Spot {
  at: Point;
  room: number;
}

/**
 * Keeps track of how much room is left in half a panel, using a grid of spots.
 * The room at a spot is the radius of the largest empty circle around it.
 */
export class OpenSpace {
  readonly spots: Spot[] = [];
  private readonly columnCount: number;
  private readonly rowCount: number;

  /** width and height are in panel units. The two sides count as edges, but the top and bottom are open. */
  constructor(width: number, height: number) {
    this.columnCount = Math.floor(width / SPOT_GAP) + 1;
    this.rowCount = Math.floor((height + OVERFLOW * 2) / SPOT_GAP) + 1;
    for (let row = 0; row < this.rowCount; row += 1) {
      for (let column = 0; column < this.columnCount; column += 1) {
        const across = column * SPOT_GAP;
        this.spots.push({ at: [across, row * SPOT_GAP - OVERFLOW], room: Math.min(across, width - across, MOST_ROOM) });
      }
    }
  }

  /** Fills in a circle. */
  addCircle(centre: Point, radius: number): void {
    // Only spots this close can lose any room.
    const reach = radius + MOST_ROOM;
    const firstColumn = Math.max(0, Math.floor((centre[0] - reach) / SPOT_GAP));
    const lastColumn = Math.min(this.columnCount - 1, Math.ceil((centre[0] + reach) / SPOT_GAP));
    const firstRow = Math.max(0, Math.floor((centre[1] + OVERFLOW - reach) / SPOT_GAP));
    const lastRow = Math.min(this.rowCount - 1, Math.ceil((centre[1] + OVERFLOW + reach) / SPOT_GAP));
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const spot = this.spots[row * this.columnCount + column]!;
        const distance = Math.hypot(spot.at[0] - centre[0], spot.at[1] - centre[1]) - radius;
        if (distance < spot.room) {
          spot.room = Math.max(0, distance);
        }
      }
    }
  }

  /** The room at the spot nearest to a point, or 0 outside the grid. */
  roomAt([across, down]: Point): number {
    const column = Math.round(across / SPOT_GAP);
    const row = Math.round((down + OVERFLOW) / SPOT_GAP);
    if (column < 0 || column >= this.columnCount || row < 0 || row >= this.rowCount) {
      return 0;
    }
    return this.spots[row * this.columnCount + column]!.room;
  }
}
