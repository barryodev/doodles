import type { Plumage } from "../shared/starling/plumage";

/**
 * The settings that decide how the scene looks. Colours are CSS colours.
 *
 * beatsPerSecond: how fast the wings flap. A real starling manages about 13, but that is a blur on a screen.
 * skyTop, skyMiddle, skyGlow, skyBottom: the sky from overhead, through the glow at the horizon, to below it.
 */
export interface Look {
  plumage: Plumage;
  beatsPerSecond: number;
  skyTop: string;
  skyMiddle: string;
  skyGlow: string;
  skyBottom: string;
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
  skyTop: "#6f8fbf",
  skyMiddle: "#b9c1d9",
  skyGlow: "#f6d9cf",
  skyBottom: "#a7a9c4",
};
