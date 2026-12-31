/**
 * The settings that decide how the scene looks and how long each part takes.
 *
 * Lengths are in scene units. A full-grown tree is about 5 units tall.
 * Colours are CSS colours.
 *
 * gnarl: how lumpy the wood is. 0 is smooth, and 1 is a rugged old tree.
 * crookedness: how much the trunk and branches bend. 0 is straight, and above 1 they start to sprawl.
 * budSpacing: the gap between buds along a twig. A smaller gap gives thicker blossom.
 * flowersPerBud: how many flowers open from each bud.
 * petalLength: from the middle of a flower to the tip of a petal.
 * petalTips: each petal's tip is one of these. petalBase: the colour near the middle of every flower.
 *
 * Seconds:
 * grassSeconds: the grass popping up.
 * bareSeconds: grass alone, before the sapling.
 * growSeconds: sapling to full-grown tree.
 * bloomSeconds: buds swelling and flowers opening.
 * holdSeconds: full bloom.
 * fallSeconds: petals leaving the tree. settleSeconds: extra time for the last ones to land.
 * greySeconds: colour draining away.
 * fadeSeconds: fading to white.
 * pauseSeconds: plain white before the next patch of grass.
 * turnSeconds: one full turn of the camera around the tree.
 */
export interface Look {
  gnarl: number;
  crookedness: number;
  budSpacing: number;
  flowersPerBud: number;
  petalLength: number;
  petalTips: string[];
  petalBase: string;
  bud: string;
  bark: string;
  barkCrease: string;
  grassRoot: string;
  grassTips: string[];
  grassSeconds: number;
  bareSeconds: number;
  growSeconds: number;
  bloomSeconds: number;
  holdSeconds: number;
  fallSeconds: number;
  settleSeconds: number;
  greySeconds: number;
  fadeSeconds: number;
  pauseSeconds: number;
  turnSeconds: number;
}

export const CHOSEN_LOOK: Look = {
  gnarl: 0.65,
  crookedness: 0.7,
  budSpacing: 0.15,
  flowersPerBud: 4,
  petalLength: 0.085,
  petalTips: ["#ffe3ec", "#ffd3e1", "#fff0f4", "#ffc6d9"],
  petalBase: "#f08cb0",
  bud: "#c9577f",
  bark: "#75564b",
  barkCrease: "#2b1d1c",
  grassRoot: "#4c8a35",
  grassTips: ["#8fce55", "#a5da62", "#79bf4b", "#b8e27a"],
  grassSeconds: 3,
  bareSeconds: 2,
  growSeconds: 30,
  bloomSeconds: 6,
  holdSeconds: 5,
  fallSeconds: 20,
  settleSeconds: 3,
  greySeconds: 5,
  fadeSeconds: 4,
  pauseSeconds: 1,
  turnSeconds: 150,
};
