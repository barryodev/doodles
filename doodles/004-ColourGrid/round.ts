import { coloursAlong, randomCurve } from "./colours";
import { stepsFromStart } from "./grid";
import type { Look } from "./look";

/**
 * One pass of flipping every square. Together with the time, this decides every frame.
 *
 * startPosition: where along the snake the flipping begins.
 * oldColours, newColours: CSS colours before and after the flip, one for each square along the snake.
 */
export interface Round {
  startPosition: number;
  oldColours: string[];
  newColours: string[];
}

/** Makes a random round that flips squares showing oldColours over to a new run of colours. */
export function createRound(oldColours: string[], look: Look): Round {
  const squareCount = oldColours.length;
  return {
    startPosition: Math.floor(Math.random() * squareCount),
    oldColours,
    newColours: coloursAlong(randomCurve(look), squareCount, look),
  };
}

/** The time between one pair of squares starting to flip and the next, in seconds. */
export function secondsBetweenPairs(squareCount: number, look: Look): number {
  // The two trails meet halfway round the loop of squares.
  const pairCount = Math.floor(squareCount / 2);
  return (look.fillSeconds - look.flipSeconds) / pairCount;
}

/** How far a square has turned, from 0 before its flip to 1 after it. Seconds count from the start of the round. */
export function flipProgress(position: number, round: Round, look: Look, seconds: number): number {
  const squareCount = round.newColours.length;
  const pairsBefore = stepsFromStart(position, round.startPosition, squareCount);
  const flipStart = pairsBefore * secondsBetweenPairs(squareCount, look);
  const progress = (seconds - flipStart) / look.flipSeconds;
  return Math.min(1, Math.max(0, progress));
}

/** How long every round lasts in seconds, including the pause at the end. */
export function roundLength(look: Look): number {
  return look.fillSeconds + look.holdSeconds;
}
