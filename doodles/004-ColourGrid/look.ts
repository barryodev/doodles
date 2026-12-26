/**
 * The settings that decide how the grid looks and how fast it flips.
 *
 * squareCount: roughly how many squares fill the screen.
 * gap: the black space between squares, as a fraction of a square's side. 0 makes them touch.
 * fillSeconds: how long a round takes to flip every square.
 * flipSeconds: how long one square takes to turn over.
 * holdSeconds: how long the finished grid stays still before the next round.
 * saturation: how strong the colours are, from 0 for grey to 100 for full colour.
 * darkest, lightest: the limits of the colours, on a scale from 0 for black to 100 for white.
 */
export interface Look {
  squareCount: number;
  gap: number;
  fillSeconds: number;
  flipSeconds: number;
  holdSeconds: number;
  saturation: number;
  darkest: number;
  lightest: number;
}

export const CHOSEN_LOOK: Look = {
  squareCount: 200,
  gap: 0.06,
  fillSeconds: 12,
  flipSeconds: 0.65,
  holdSeconds: 1.5,
  saturation: 85,
  darkest: 32,
  lightest: 76,
};
