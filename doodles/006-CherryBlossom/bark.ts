import { BufferAttribute, BufferGeometry, Color, FrontSide, Vector3, type Mesh } from "three";
import { randomBetween, type Random } from "../shared/random";
import type { Look } from "./look";
import { createReshapedMesh, type Clock, type Reshaping } from "./reshape";
import { directionAt, pointAt, radiusAt, timeReached, type Branch, type Knot, type Tree } from "./tree";

/** How finely each level of branch is drawn. ringCount is along the branch, and sideCount is around it. */
const DETAIL_BY_LEVEL = [
  { ringCount: 160, sideCount: 48 },
  { ringCount: 70, sideCount: 18 },
  { ringCount: 20, sideCount: 8 },
  { ringCount: 8, sideCount: 5 },
];
// Bumps fade towards the twigs, where there is no room for them.
const BUMPINESS_BY_LEVEL = [1, 0.85, 0.5, 0.2];

/** One ripple in the wood. It goes a whole number of times around the branch, so it joins up with itself. */
interface Ripple {
  timesAround: number;
  turnsPerUnit: number;
  shift: number;
  size: number;
}

/** Makes the wood of the whole tree as one mesh. */
export function createBark(tree: Tree, random: Random, look: Look, clock: Clock): Mesh {
  const parts: BarkParts = { centres: [], bulges: [], bornAt: [], distances: [], creases: [], corners: [] };
  for (const branch of tree.branches) {
    addBranch(branch, random, look.gnarl, parts);
  }
  return createReshapedMesh(createBarkGeometry(parts), createBarkReshaping(look), clock, FrontSide);
}

/**
 * The raw lists behind the mesh. All but corners have one entry (or three, for x, y and z) per surface point.
 *
 * centres: the place on the branch's centre line. bulges: from there out to the full-grown bark.
 * bornAt: when the growing tip passes, as a share of the tree's growing time.
 * distances: how far along the branch. creases: 0 on a ridge to 1 deep in a crease.
 * corners: three surface point numbers for each triangle.
 */
interface BarkParts {
  centres: number[];
  bulges: number[];
  bornAt: number[];
  distances: number[];
  creases: number[];
  corners: number[];
}

function addBranch(branch: Branch, random: Random, gnarl: number, parts: BarkParts): void {
  const { ringCount, sideCount } = DETAIL_BY_LEVEL[branch.level]!;
  const bumpiness = BUMPINESS_BY_LEVEL[branch.level]! * gnarl;
  const ripples = createRipples(random);
  const firstPoint = parts.bornAt.length;
  // This arrow points at the seam. Nudging it along ring by ring stops the tube from twisting.
  const seam = anyAcross(directionAt(branch, 0));

  for (let ring = 0; ring < ringCount; ring += 1) {
    const share = ring / (ringCount - 1);
    const centre = pointAt(branch, share);
    const forward = directionAt(branch, share);
    seam.addScaledVector(forward, -seam.dot(forward)).normalize();
    const quarterTurn = forward.clone().cross(seam);

    for (let side = 0; side < sideCount; side += 1) {
      const angle = (side / sideCount) * Math.PI * 2;
      const outward = seam.clone().multiplyScalar(Math.cos(angle)).addScaledVector(quarterTurn, Math.sin(angle));
      const distance = share * branch.length;
      const ripple = rippleHeight(ripples, angle, distance);
      const lumps = 1 + bumpiness * ripple + knotHeight(branch.knots, share, branch.length, outward, branch.radius);
      const bulge = outward.multiplyScalar(radiusAt(branch, share) * lumps * baseFlare(branch, distance, angle, ripples));

      parts.centres.push(centre.x, centre.y, centre.z);
      parts.bulges.push(bulge.x, bulge.y, bulge.z);
      parts.bornAt.push(timeReached(branch, share));
      parts.distances.push(distance);
      parts.creases.push(Math.min(1, Math.max(0, 0.4 - ripple * 1.1)));
    }
  }
  addTriangles(firstPoint, ringCount, sideCount, parts.corners);
}

/** Any direction at right angles to this one. Length 1. */
function anyAcross(direction: Vector3): Vector3 {
  const across = new Vector3(1, 0, 0);
  if (Math.abs(direction.x) > 0.9) {
    across.set(0, 0, 1);
  }
  return across.cross(direction).normalize();
}

/** Broad ripples make the outline uneven, and narrow ones make the ridges that twist along the wood. */
function createRipples(random: Random): Ripple[] {
  const recipes = [
    { timesAround: 1, size: 0.24 },
    { timesAround: 2, size: 0.26 },
    { timesAround: 3, size: 0.22 },
    { timesAround: 5, size: 0.2 },
    { timesAround: 8, size: 0.12 },
    { timesAround: 11, size: 0.07 },
  ];
  return recipes.map(({ timesAround, size }) => ({
    timesAround,
    turnsPerUnit: randomBetween(random, 2, 6.5) * pickSign(random),
    shift: random() * Math.PI * 2,
    size,
  }));
}

function pickSign(random: Random): number {
  if (random() < 0.5) {
    return -1;
  } else {
    return 1;
  }
}

/** How far the ripples push the bark out (above 0) or in (below 0) at one place, as a share of the radius. */
function rippleHeight(ripples: Ripple[], angle: number, distance: number): number {
  let height = 0;
  for (const { timesAround, turnsPerUnit, shift, size } of ripples) {
    height += size * Math.sin(timesAround * angle + turnsPerUnit * distance + shift);
  }
  return height;
}

/** How far nearby knots push the bark out at one place, as a share of the radius. */
function knotHeight(knots: Knot[], share: number, length: number, outward: Vector3, radius: number): number {
  let height = 0;
  for (const knot of knots) {
    const distanceInRadii = ((share - knot.share) * length) / radius;
    const closeness = Math.exp(-distanceInRadii * distanceInRadii * 1.6);
    const facing = Math.max(0, outward.dot(knot.direction));
    height += knot.size * closeness * facing * facing;
  }
  return height;
}

/** Shapes the base of a branch. The trunk spreads into roots. Other branches start narrow, to stay hidden inside their parent. */
function baseFlare(branch: Branch, distance: number, angle: number, ripples: Ripple[]): number {
  if (branch.level === 0) {
    const rootShift = ripples[0]!.shift;
    const roots = 0.75 + 0.45 * Math.sin(5 * angle + rootShift) + 0.25 * Math.sin(3 * angle - rootShift);
    return 1 + 1.15 * roots * Math.exp(-distance / 0.17);
  } else {
    return 1 - 0.7 * Math.exp(-distance / (branch.radius * 0.9));
  }
}

/** Joins neighbouring rings with two triangles for each side. */
function addTriangles(firstPoint: number, ringCount: number, sideCount: number, corners: number[]): void {
  for (let ring = 0; ring < ringCount - 1; ring += 1) {
    const ringStart = firstPoint + ring * sideCount;
    for (let side = 0; side < sideCount; side += 1) {
      const here = ringStart + side;
      const beside = ringStart + ((side + 1) % sideCount);
      corners.push(here, beside, here + sideCount);
      corners.push(beside, beside + sideCount, here + sideCount);
    }
  }
}

function createBarkGeometry(parts: BarkParts): BufferGeometry {
  const fullGrown = parts.centres.map((centre, index) => centre + parts.bulges[index]!);
  const geometry = new BufferGeometry();
  geometry.setIndex(parts.corners);
  // Work out the lighting from the full-grown shape, then store the centre line, where the wood grows from.
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(fullGrown), 3));
  geometry.computeVertexNormals();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(parts.centres), 3));
  geometry.setAttribute("bulge", new BufferAttribute(new Float32Array(parts.bulges), 3));
  geometry.setAttribute("bornAt", new BufferAttribute(new Float32Array(parts.bornAt), 1));
  geometry.setAttribute("distanceAlong", new BufferAttribute(new Float32Array(parts.distances), 1));
  geometry.setAttribute("crease", new BufferAttribute(new Float32Array(parts.creases), 1));
  return geometry;
}

function createBarkReshaping(look: Look): Reshaping {
  return {
    name: "bark",
    attributes: /* glsl */ `
      attribute vec3 bulge;
      attribute float bornAt;
      attribute float distanceAlong;
      attribute float crease;
    `,
    varyings: /* glsl */ `
      varying vec3 barkOutward;
      varying float barkDistance;
      varying float barkCrease;
    `,
    functions: /* glsl */ `
      vec3 placeNormal(vec3 facing) {
        return facing;
      }

      // Wood that hasn't grown yet has no thickness, so it can't be seen. This also gives every tip a natural point.
      vec3 placeCorner(vec3 centre) {
        float age = clamp((grownShare - bornAt) / (1.0 - bornAt), 0.0, 1.0);
        barkOutward = bulge;
        barkDistance = distanceAlong;
        barkCrease = crease;
        return centre + bulge * pow(age, 0.75) + treeSway(centre);
      }
    `,
    colour: /* glsl */ `
      vec3 woodColour = ${glslColour(look.bark)};
      vec3 creaseColour = ${glslColour(look.barkCrease)};
      vec3 side = normalize(barkOutward);
      // Cracks are long and thin, so this noise changes quickly around the wood and slowly along it.
      float cracks = smoothNoise(side * 9.0 + barkDistance * 1.7) * 0.6 + smoothNoise(side * 21.0 - barkDistance * 3.1) * 0.4;
      float shade = clamp(barkCrease * 0.8 + (cracks - 0.5) * 1.5, 0.0, 1.0);
      // Cherry bark also has short pale bands running around it. This noise does the opposite.
      float bands = smoothstep(0.7, 0.85, smoothNoise(vec3(side.xz * 2.5 + side.y, barkDistance * 26.0)));
      diffuseColor.rgb = mix(woodColour, creaseColour, shade);
      diffuseColor.rgb = mix(diffuseColor.rgb, woodColour * 1.4, bands * 0.5);
    `,
  };
}

/** Writes a CSS colour as shader code, in the linear light values that three.js does its lighting with. */
export function glslColour(cssColour: string): string {
  const { r, g, b } = new Color(cssColour);
  return `vec3(${r.toFixed(5)}, ${g.toFixed(5)}, ${b.toFixed(5)})`;
}
