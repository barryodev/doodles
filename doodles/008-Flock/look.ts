import { CHOSEN_LOOK as STARLING_LOOK } from "../007-Starling/look";
import { PASTEL_SKY, type SkyColours } from "../shared/sky";
import type { Plumage } from "../shared/starling/plumage";
import type { Opening } from "./opening";

/**
 * The settings that decide how the scene looks. Colours are CSS colours.
 *
 * birdCount: how many birds are in the flock.
 * birdScale: how large to draw each bird, where 1 is life size. Larger birds make the flock look more solid.
 * beatsPerSecond: how fast the wings flap.
 * opening: the slow pull back from one bird when the page opens.
 * The sky colours are explained at SkyColours.
 */
export interface Look extends SkyColours {
  birdCount: number;
  birdScale: number;
  plumage: Plumage;
  beatsPerSecond: number;
  opening: Opening;
}

export const CHOSEN_LOOK: Look = {
  birdCount: 1000,
  birdScale: 1.5,
  plumage: STARLING_LOOK.plumage,
  beatsPerSecond: 3,
  opening: { holdSeconds: 6, pullBackSeconds: 16 },
  ...PASTEL_SKY,
};
