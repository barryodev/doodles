/**
 * The settings that decide how the scene looks and how long each part takes.
 *
 * grey: the empty page that each scene starts from and fades back to, as a six-digit hex colour.
 * pencilWidth: the thickness of the pencil line, in CSS pixels.
 * fewestRidges, mostRidges: each scene has a random number of ridges between these.
 * farTreeHeight, nearTreeHeight: the tallest trees on the furthest and nearest ridges, in scene units.
 * sunRadius: in scene units. See ridges.ts for what a scene unit is.
 *
 * The rest are in seconds.
 * lineSeconds: drawing one ridgeline.
 * pourSeconds: pouring the colour below it.
 * overlapSeconds: how long before a pour ends the next line starts.
 * sunSeconds: drawing the sun and filling it in.
 * skySeconds: spreading the sunset across the sky.
 * holdSeconds: showing the finished scene.
 * drainSeconds: fading to black and white.
 * greySeconds: fading from black and white to plain grey.
 */
export interface Look {
  grey: string;
  pencilWidth: number;
  fewestRidges: number;
  mostRidges: number;
  farTreeHeight: number;
  nearTreeHeight: number;
  sunRadius: number;
  lineSeconds: number;
  pourSeconds: number;
  overlapSeconds: number;
  sunSeconds: number;
  skySeconds: number;
  holdSeconds: number;
  drainSeconds: number;
  greySeconds: number;
}

export const CHOSEN_LOOK: Look = {
  grey: "#c4c4c4",
  pencilWidth: 1.25,
  fewestRidges: 4,
  mostRidges: 5,
  farTreeHeight: 0.012,
  nearTreeHeight: 0.11,
  sunRadius: 0.085,
  lineSeconds: 3.5,
  pourSeconds: 3.5,
  overlapSeconds: 1,
  sunSeconds: 4,
  skySeconds: 6,
  holdSeconds: 8,
  drainSeconds: 3.5,
  greySeconds: 3.5,
};
