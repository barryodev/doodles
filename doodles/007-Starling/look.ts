import { PASTEL_SKY, type SkyColours } from "../shared/sky";
import type { Plumage } from "../shared/starling/plumage";

/**
 * The settings that decide how the scene looks. Colours are CSS colours.
 *
 * beatsPerSecond: how fast the wings flap. A real starling manages about 13, but that is a blur on a screen.
 * The sky colours are explained at SkyColours.
 */
export interface Look extends SkyColours {
  plumage: Plumage;
  beatsPerSecond: number;
}

export const CHOSEN_LOOK: Look = {
  plumage: {
    body: "#0d0b14",
    wing: "#2a2229",
    tail: "#231c24",
    beak: "#ffc928",
    throatSheen: "#6a26a6",
    backSheen: "#0c6e62",
    sheenStrength: 0.8,
    featherTip: "#ecd9b4",
    featherTipStrength: 1,
    featherEdgeStrength: 0.5,
    sunlight: "#ffd2a0",
    skylight: "#8d88b4",
  },
  beatsPerSecond: 3,
  ...PASTEL_SKY,
};
