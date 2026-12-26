/**
 * The colours of one evening. All are CSS colours.
 *
 * sun: the sun itself.
 * sky: from beside the sun to the corner of the sky furthest from it.
 * haze: the tint that the evening air gives to distant hills.
 */
export interface Sunset {
  sun: string;
  sky: string[];
  haze: string;
}

export const SUNSETS: Sunset[] = [
  // Orange and gold
  { sun: "#fffbe0", sky: ["#ffe45c", "#ffb42e", "#ff7a2f", "#ec4a4f", "#8e3a78"], haze: "#ffb765" },
  // Pink and purple
  { sun: "#fff3d6", sky: ["#ffc46b", "#ff8a6b", "#ff5b8f", "#b545b4", "#4b2f8f"], haze: "#ff9fa8" },
  // Deep red
  { sun: "#fff0b8", sky: ["#ffb52e", "#ff6f1f", "#f2352f", "#b01648", "#4f1248"], haze: "#ff9468" },
  // Peach into teal
  { sun: "#fffdf0", sky: ["#ffe08a", "#ffb27a", "#ff8b84", "#7f8fb5", "#1f6f95"], haze: "#ffc6a0" },
  // Magenta into indigo
  { sun: "#fff6cf", sky: ["#ffd34f", "#ff7f50", "#f73d86", "#8a2be0", "#2a1a78"], haze: "#ff94b0" },
];

// From olive to blue-green, as angles on the colour wheel.
export const GREENEST_YELLOW = 134;
export const GREENEST_BLUE = 165;

/**
 * The colour of a ridge: deep green when near, pale and tinted by the haze when far.
 *
 * nearness: 0 for the furthest ridge, 1 for the nearest.
 * greenHue: the scene's shade of green, as an angle on the colour wheel.
 * haze: the sunset's haze colour.
 */
export function ridgeColour(nearness: number, greenHue: number, haze: string): string {
  const lightness = 0.72 - 0.46 * nearness;
  const strength = 0.105 - 0.045 * nearness;
  const green = `oklch(${lightness} ${strength} ${greenHue})`;
  const hazePercent = 16 * (1 - nearness) ** 2;
  return `color-mix(in oklab, ${haze} ${hazePercent}%, ${green})`;
}
