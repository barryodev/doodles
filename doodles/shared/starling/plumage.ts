/**
 * The colours of a starling and the light falling on it. Colours are CSS colours.
 *
 * body, wing, tail, beak: the plain colour of each part, before any shine.
 * throatSheen, backSheen: the gloss on the throat and chest, and the gloss on the back, belly and wings.
 * sheenStrength: how glossy the feathers are. 0 is matt, and 1 is very shiny.
 * featherTip: the colour of the pale tips of the small feathers, and the pale edges of the long wing and tail feathers.
 * featherTipStrength, featherEdgeStrength: how clearly each of those shows. 0 hides them, and 1 is solid colour.
 * sunlight: light from the low sun. skylight: soft light from every other direction.
 */
export interface Plumage {
  body: string;
  wing: string;
  tail: string;
  beak: string;
  throatSheen: string;
  backSheen: string;
  sheenStrength: number;
  featherTip: string;
  featherTipStrength: number;
  featherEdgeStrength: number;
  sunlight: string;
  skylight: string;
}
