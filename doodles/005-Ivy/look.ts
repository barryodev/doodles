/**
 * The settings that decide how the print looks and how long each part takes.
 *
 * Colours are CSS colours. olive is the background, and the same as in ivy.css.
 * lineGold: outlines. detailGold: shading and coat patterns on the animals. stemGold: the inside of the stems.
 * leafGolds: the shading lines on each leaf are one of these.
 *
 * Seconds:
 * strandSeconds: drawing the outlines of one group of strands and their leaves.
 * leafSeconds: drawing the outline of one leaf.
 * shadeSeconds: shading one leaf.
 * holdSeconds: showing the finished print.
 * drainSeconds: taking the shading away.
 * retreatSeconds: pulling the outlines back down to the roots.
 * pauseSeconds: plain olive before the next pattern.
 */
export interface Look {
  olive: string;
  lineGold: string;
  detailGold: string;
  stemGold: string;
  leafGolds: string[];
  strandSeconds: number;
  leafSeconds: number;
  shadeSeconds: number;
  holdSeconds: number;
  drainSeconds: number;
  retreatSeconds: number;
  pauseSeconds: number;
}

export const CHOSEN_LOOK: Look = {
  olive: "#2b2e12",
  lineGold: "#ffe08a",
  detailGold: "#e0a92a",
  stemGold: "#b9821f",
  leafGolds: ["#e0a92a", "#efbb3a", "#cf961f", "#f5c94f"],
  strandSeconds: 5,
  leafSeconds: 1.3,
  shadeSeconds: 1.6,
  holdSeconds: 10,
  drainSeconds: 1.8,
  retreatSeconds: 3.2,
  pauseSeconds: 0.7,
};
