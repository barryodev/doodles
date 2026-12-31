import { BufferAttribute, Color, InstancedBufferGeometry, Vector3 } from "three";
import { randomBetween, seededRandom, type Random } from "../random";
import type { Plumage } from "./plumage";

/*
 * The starling's shape at rest, in metres, with its wings straight out.
 * It faces along +z, its back faces +y and its left wing points along +x.
 */

// Distances out from the middle of the body. The shader in starlings.ts bends the wing at the shoulder and the wrist.
export const SHOULDER_X = 0.014;
export const WRIST_X = 0.082;
export const WRIST_Z = 0.03;
export const TAIL_ROOT_Z = -0.066;

// The shader flaps the wings. The body and tail are one part, so that they bend together where they meet.
export const BODY_PART = 0;
export const WING_PART = 1;

const SIDES_OF_BODY = 6;
// How many feathers go round the body. The same number fits round the narrow head, so the feathers are smaller there.
// It must be even, because every other row is shifted by half a feather.
export const FEATHERS_AROUND = 16;
// How far each row of feathers shows beyond the next, compared with the width of a feather.
const FEATHER_LENGTH_TO_WIDTH = 0.95;

/**
 * A slice through the body. middleY lifts or lowers it, so that the back and belly curve differently.
 * tailShare is how much the colour behind this slice has changed from the body's to the tail's, from 0 to 1.
 * gloss is how shiny the feathers are here, where 1 is normal.
 * backGreen and bellyGreen choose the gloss colour above and below. 0 is the throat's colour, and 1 is the back's.
 */
interface BodyRing {
  z: number;
  middleY: number;
  halfWidth: number;
  halfHeight: number;
  tailShare: number;
  gloss: number;
  backGreen: number;
  bellyGreen: number;
}

const BODY_RINGS: BodyRing[] = [
  { z: 0.084, middleY: 0.006, halfWidth: 0.0055, halfHeight: 0.0055, tailShare: 0, gloss: 0.4, backGreen: 0.2, bellyGreen: 0 },
  { z: 0.07, middleY: 0.008, halfWidth: 0.0155, halfHeight: 0.0155, tailShare: 0, gloss: 0.5, backGreen: 0.2, bellyGreen: 0 },
  { z: 0.05, middleY: 0.006, halfWidth: 0.0205, halfHeight: 0.0205, tailShare: 0, gloss: 1, backGreen: 0.25, bellyGreen: 0 },
  { z: 0.018, middleY: 0, halfWidth: 0.029, halfHeight: 0.03, tailShare: 0, gloss: 1.15, backGreen: 0.8, bellyGreen: 0.05 },
  { z: -0.03, middleY: 0, halfWidth: 0.0245, halfHeight: 0.024, tailShare: 0, gloss: 1, backGreen: 1, bellyGreen: 0.8 },
  // Behind the legs the body narrows and flattens, until it is a thin wedge of short feathers lying over the tail.
  { z: -0.056, middleY: 0.002, halfWidth: 0.0175, halfHeight: 0.015, tailShare: 0.3, gloss: 0.8, backGreen: 1, bellyGreen: 1 },
  { z: -0.08, middleY: 0.004, halfWidth: 0.0125, halfHeight: 0.0075, tailShare: 0.7, gloss: 0.55, backGreen: 0.8, bellyGreen: 0.9 },
  { z: -0.102, middleY: 0.0045, halfWidth: 0.0095, halfHeight: 0.0012, tailShare: 1, gloss: 0.35, backGreen: 0.6, bellyGreen: 0.6 },
];
const BEAK_TIP = new Vector3(0, 0.003, 0.108);

/**
 * A line across the wing from front to back. ridgeY is the height of its highest point, which gives the wing a curve.
 *
 * Small feathers cover the wing in front of the ridge, and long feathers reach from the ridge to the back edge.
 * ridgeFeather and backFeather count the long feathers from the body to each end of this line. Near the wing tip the
 * count is higher at the ridge than at the back, so the feathers there slant outwards like a fan.
 */
interface WingStrip {
  x: number;
  frontZ: number;
  backZ: number;
  ridgeY: number;
  ridgeFeather: number;
  backFeather: number;
}

// Starlings have short, pointed wings, close to a triangle.
const WING_STRIPS: WingStrip[] = [
  { x: SHOULDER_X, frontZ: 0.034, backZ: -0.036, ridgeY: 0.009, ridgeFeather: 0, backFeather: 0 },
  { x: 0.048, frontZ: 0.043, backZ: -0.04, ridgeY: 0.009, ridgeFeather: 3.5, backFeather: 3.3 },
  { x: WRIST_X, frontZ: 0.05, backZ: -0.036, ridgeY: 0.007, ridgeFeather: 7.6, backFeather: 6.8 },
  { x: 0.12, frontZ: 0.038, backZ: -0.034, ridgeY: 0.005, ridgeFeather: 12, backFeather: 10 },
  { x: 0.158, frontZ: 0.015, backZ: -0.034, ridgeY: 0.003, ridgeFeather: 15.4, backFeather: 13.4 },
  { x: 0.196, frontZ: -0.022, backZ: -0.036, ridgeY: 0, ridgeFeather: 17, backFeather: 16.5 },
];

// Lines across the closed tail, each from the bird's right to its left. The first is hidden inside the body.
// Having a line in the middle lets the tail open in a curve. The end is notched.
const TAIL_ROWS: Vector3[][] = [
  [
    new Vector3(-0.0085, 0.0035, TAIL_ROOT_Z),
    new Vector3(-0.004, 0.0045, TAIL_ROOT_Z),
    new Vector3(0, 0.005, TAIL_ROOT_Z),
    new Vector3(0.004, 0.0045, TAIL_ROOT_Z),
    new Vector3(0.0085, 0.0035, TAIL_ROOT_Z),
  ],
  [
    new Vector3(-0.0115, 0.0035, -0.102),
    new Vector3(-0.0055, 0.0045, -0.102),
    new Vector3(0, 0.005, -0.102),
    new Vector3(0.0055, 0.0045, -0.102),
    new Vector3(0.0115, 0.0035, -0.102),
  ],
  [
    new Vector3(-0.0145, 0.003, -0.129),
    new Vector3(-0.0068, 0.004, -0.131),
    new Vector3(0, 0.0045, -0.126),
    new Vector3(0.0068, 0.004, -0.131),
    new Vector3(0.0145, 0.003, -0.129),
  ],
];
const TAIL_GLOSS = 0.35;
// How many tail feathers there are between neighbouring points on a tail line.
const TAIL_FEATHERS_PER_POINT = 1.5;

// The size of the small feathers on the front of the wing, in metres.
const WING_FEATHER_WIDTH = 0.0095;
const WING_FEATHER_LENGTH = 0.0085;
// Further forward than any part of the wing.
const WING_FRONT_LIMIT = 0.06;
// How far back the ridge is, as a share of the way from the front edge to the back edge.
const RIDGE_SHARE = 0.42;

/**
 * One corner of a triangle, with everything the shader needs to know about the feathers there.
 *
 * across: which feather it is on, counted sideways. A half is the middle of a feather.
 * along: for small feathers, how many rows come before it. For long feathers, 0 is the root and 1 is the end.
 * tipStrength: how clearly the pale tips of small feathers show, from 0 to 1.
 * edgeStrength: how clearly the pale edges of long feathers show, from 0 to 1.
 * gloss and green are explained at BodyRing.
 */
interface Corner {
  place: Vector3;
  across: number;
  along: number;
  tipStrength: number;
  edgeStrength: number;
  gloss: number;
  green: number;
}

/** A corner with no feathers, for the beak. */
function bareCorner(place: Vector3): Corner {
  return { place, across: 0, along: 0, tipStrength: 0, edgeStrength: 0, gloss: 0, green: 0 };
}

/** A corner among the long feathers of the wings and tail. */
function longFeatherCorner(place: Vector3, across: number, along: number, gloss: number, green: number): Corner {
  return { place, across, along, tipStrength: 0, edgeStrength: 1, gloss, green };
}

/** Collects flat triangles, each with one colour. */
class TriangleList {
  readonly places: number[] = [];
  readonly parts: number[] = [];
  readonly tints: number[] = [];
  readonly glosses: number[] = [];
  readonly feathers: number[] = [];

  constructor(private readonly random: Random) {}

  add(corners: Corner[], part: number, colour: Color): void {
    // Slightly different shades keep the facets visible, even in flat light.
    const shade = randomBetween(this.random, 0.82, 1.18);
    for (const { place, across, along, tipStrength, edgeStrength, gloss, green } of corners) {
      this.places.push(place.x, place.y, place.z);
      this.parts.push(part);
      this.tints.push(colour.r * shade, colour.g * shade, colour.b * shade);
      this.glosses.push(gloss, green);
      this.feathers.push(across, along, tipStrength, edgeStrength);
    }
  }

  /** Adds a four-sided patch as two triangles. The corners go front and back on one side, then the other. */
  addPatch(frontHere: Corner, backHere: Corner, frontNext: Corner, backNext: Corner, part: number, colour: Color): void {
    this.add([frontHere, backHere, frontNext], part, colour);
    this.add([frontNext, backHere, backNext], part, colour);
  }
}

/**
 * Counts the rows of feathers from the beak to each ring. Rows are closer together where the body is narrow, so that
 * feathers keep the same proportions everywhere.
 */
function featherRowsAtRings(): number[] {
  const rows = [0];
  for (let ringNumber = 1; ringNumber < BODY_RINGS.length; ringNumber++) {
    const front = BODY_RINGS[ringNumber - 1]!;
    const back = BODY_RINGS[ringNumber]!;
    const averageRadius = (front.halfWidth + front.halfHeight + back.halfWidth + back.halfHeight) / 4;
    const featherWidth = (2 * Math.PI * averageRadius) / FEATHERS_AROUND;
    const rowsBetween = (front.z - back.z) / (featherWidth * FEATHER_LENGTH_TO_WIDTH);
    rows.push(rows[ringNumber - 1]! + rowsBetween);
  }
  return rows;
}

function cornerOnRing(ring: BodyRing, side: number, featherRow: number): Corner {
  const shareOfCircle = side / SIDES_OF_BODY;
  const angle = shareOfCircle * Math.PI * 2;
  // 1 on the bird's back, and 0 under its belly.
  const backShare = 0.5 + 0.5 * Math.sin(angle);
  return {
    place: new Vector3(Math.cos(angle) * ring.halfWidth, ring.middleY + Math.sin(angle) * ring.halfHeight, ring.z),
    across: shareOfCircle * FEATHERS_AROUND,
    along: featherRow,
    tipStrength: 1 - 0.6 * ring.tailShare,
    edgeStrength: 0,
    gloss: ring.gloss,
    green: ring.bellyGreen + (ring.backGreen - ring.bellyGreen) * backShare,
  };
}

function addBeak(triangles: TriangleList, plumage: Plumage): void {
  const beakColour = new Color(plumage.beak);
  const beakBase = BODY_RINGS[0]!;
  for (let side = 0; side < SIDES_OF_BODY; side++) {
    const here = cornerOnRing(beakBase, side, 0).place;
    const next = cornerOnRing(beakBase, side + 1, 0).place;
    const corners = [BEAK_TIP, here, next].map(bareCorner);
    triangles.add(corners, BODY_PART, beakColour);
  }
}

function addBody(triangles: TriangleList, plumage: Plumage): void {
  const bodyColour = new Color(plumage.body);
  const tailColour = new Color(plumage.tail);
  const featherRows = featherRowsAtRings();
  for (let ringNumber = 1; ringNumber < BODY_RINGS.length; ringNumber++) {
    const front = BODY_RINGS[ringNumber - 1]!;
    const back = BODY_RINGS[ringNumber]!;
    const frontRow = featherRows[ringNumber - 1]!;
    const backRow = featherRows[ringNumber]!;
    const colour = bodyColour.clone().lerp(tailColour, front.tailShare);
    for (let side = 0; side < SIDES_OF_BODY; side++) {
      triangles.addPatch(
        cornerOnRing(front, side, frontRow),
        cornerOnRing(back, side, backRow),
        cornerOnRing(front, side + 1, frontRow),
        cornerOnRing(back, side + 1, backRow),
        BODY_PART,
        colour,
      );
    }
  }
}

/** A corner among the small feathers on the front of the wing. Their tips point to the back edge. */
function smallWingCorner(x: number, y: number, z: number, side: number, gloss: number): Corner {
  return {
    place: new Vector3(x * side, y, z),
    across: x / WING_FEATHER_WIDTH,
    // Counting from ahead of the wing keeps the number positive.
    along: (WING_FRONT_LIMIT - z) / WING_FEATHER_LENGTH,
    tipStrength: 0.8,
    edgeStrength: 0,
    gloss,
    green: 0.6,
  };
}

/** The corners on one wing strip. The ridge appears twice, because the feathers in front of it and behind it differ. */
function cornersOnStrip(strip: WingStrip, side: number): Record<"front" | "ridgeAhead" | "ridgeBehind" | "back", Corner> {
  const { x, frontZ, backZ, ridgeY, ridgeFeather, backFeather } = strip;
  const ridgeZ = frontZ + (backZ - frontZ) * RIDGE_SHARE;
  // The gloss fades towards the wing tip.
  const gloss = x > WRIST_X ? 0.5 : 0.9;
  const ridge = new Vector3(x * side, ridgeY, ridgeZ);
  const back = new Vector3(x * side, 0, backZ);
  return {
    front: smallWingCorner(x, 0, frontZ, side, gloss),
    ridgeAhead: smallWingCorner(x, ridgeY, ridgeZ, side, gloss),
    ridgeBehind: longFeatherCorner(ridge, ridgeFeather, 0, 0.45, 0.45),
    back: longFeatherCorner(back, backFeather, 1, 0.3, 0.45),
  };
}

function addWing(triangles: TriangleList, plumage: Plumage, side: number): void {
  const smallFeatherColour = new Color(plumage.body);
  const longFeatherColour = new Color(plumage.wing);
  for (let stripNumber = 1; stripNumber < WING_STRIPS.length; stripNumber++) {
    const inner = cornersOnStrip(WING_STRIPS[stripNumber - 1]!, side);
    const outer = cornersOnStrip(WING_STRIPS[stripNumber]!, side);
    triangles.addPatch(inner.front, inner.ridgeAhead, outer.front, outer.ridgeAhead, WING_PART, smallFeatherColour);
    triangles.addPatch(inner.ridgeBehind, inner.back, outer.ridgeBehind, outer.back, WING_PART, longFeatherColour);
  }
}

function tailCorners(rowNumber: number): Corner[] {
  const along = rowNumber / (TAIL_ROWS.length - 1);
  return TAIL_ROWS[rowNumber]!.map((place, pointNumber) => {
    return longFeatherCorner(place, pointNumber * TAIL_FEATHERS_PER_POINT, along, TAIL_GLOSS, 0.5);
  });
}

function addTail(triangles: TriangleList, plumage: Plumage): void {
  const tailColour = new Color(plumage.tail);
  for (let rowNumber = 1; rowNumber < TAIL_ROWS.length; rowNumber++) {
    const front = tailCorners(rowNumber - 1);
    const back = tailCorners(rowNumber);
    for (let feather = 1; feather < front.length; feather++) {
      triangles.addPatch(
        front[feather - 1]!,
        back[feather - 1]!,
        front[feather]!,
        back[feather]!,
        BODY_PART,
        tailColour,
      );
    }
  }
}

/** Builds the starling's shape, ready to be drawn many times at once. The colours are baked in. */
export function createStarlingShape(plumage: Plumage): InstancedBufferGeometry {
  // The seed is fixed, so every starling has the same mix of shades.
  const triangles = new TriangleList(seededRandom(7));
  addBeak(triangles, plumage);
  addBody(triangles, plumage);
  addWing(triangles, plumage, 1);
  addWing(triangles, plumage, -1);
  addTail(triangles, plumage);

  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(triangles.places), 3));
  geometry.setAttribute("part", new BufferAttribute(new Float32Array(triangles.parts), 1));
  geometry.setAttribute("tint", new BufferAttribute(new Float32Array(triangles.tints), 3));
  geometry.setAttribute("glossAndGreen", new BufferAttribute(new Float32Array(triangles.glosses), 2));
  geometry.setAttribute("feather", new BufferAttribute(new Float32Array(triangles.feathers), 4));
  return geometry;
}
