/**
 * How big everything is, chosen to suit the shape of the screen. Lengths are in scene units.
 *
 * heightStretch: makes the trunk longer (above 1) or shorter (below 1).
 * limbStretch: the same for the limbs, compared with the trunk they grow from.
 * patchRadius: from the trunk to where the last blades of grass are.
 * viewWidth, viewHeight: the part of the scene that must fit on screen. An unusually wide tree gets more width.
 * viewMiddle: the height that the camera looks at.
 * viewTilt: how far the camera looks down on the grass, in radians.
 */
export interface Proportions {
  heightStretch: number;
  limbStretch: number;
  patchRadius: number;
  viewWidth: number;
  viewHeight: number;
  viewMiddle: number;
  viewTilt: number;
}

export const WIDE_SCREEN: Proportions = {
  heightStretch: 1,
  limbStretch: 1,
  patchRadius: 4.2,
  viewWidth: 8.4,
  viewHeight: 8,
  viewMiddle: 2.25,
  viewTilt: 0.24,
};

// A wide tree has to be tiny to fit across a phone, so phones get a taller, narrower one on a smaller patch.
export const TALL_SCREEN: Proportions = {
  heightStretch: 1.3,
  limbStretch: 0.6,
  patchRadius: 3,
  viewWidth: 5.3,
  viewHeight: 8.4,
  viewMiddle: 2.75,
  viewTilt: 0.3,
};

/** Picks the proportions for a screen. aspect is its width divided by its height. */
export function proportionsFor(aspect: number): Proportions {
  if (aspect < 0.8) {
    return TALL_SCREEN;
  } else {
    return WIDE_SCREEN;
  }
}
