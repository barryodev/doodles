/**
 * The settings that decide how the trail looks and moves.
 *
 * Distances are measured in radii, where 1 is the radius of an average shape.
 * That way the trail looks the same on a phone and on a large screen.
 *
 * speed: how far the trail travels each second.
 * spacing: the distance from one shape to the next.
 * hueDrift: how many degrees round the colour wheel the colour moves per radius travelled.
 * bend: the sharpest wandering turn, in radians per radius travelled.
 * morphLength: how far the trail travels while one shape becomes the next.
 */
export interface Look {
  speed: number;
  spacing: number;
  hueDrift: number;
  bend: number;
  morphLength: number;
}

export const CHOSEN_LOOK: Look = {
  speed: 5,
  spacing: 0.15,
  hueDrift: 14,
  bend: 0.9,
  morphLength: 20,
};
