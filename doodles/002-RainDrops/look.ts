/**
 * The settings that decide how the rain looks and moves.
 *
 * pixelSize: the side of a typical "pixel", in CSS pixels on a 1000-pixel screen.
 * pixelsPerDrop: how many pixels a typical drop is made of.
 * fillSeconds: roughly how long the rain alone takes to fill the pool to its lowest level. Lower is heavier rain.
 * slosh: how strongly the water levels itself out. Higher makes faster waves.
 * splash: how hard a landing pixel shoves the water aside, and how high splashes jump.
 * brightness: how light the water colours are, from 0 for black to 1 for bright cyans and aquas.
 */
export interface Look {
  pixelSize: number;
  pixelsPerDrop: number;
  fillSeconds: number;
  slosh: number;
  splash: number;
  brightness: number;
}

export const CHOSEN_LOOK: Look = {
  pixelSize: 11,
  pixelsPerDrop: 45,
  fillSeconds: 22.5,
  slosh: 0.9,
  splash: 1,
  brightness: 0.7,
};
