import {
  BufferAttribute,
  CircleGeometry,
  Color,
  DoubleSide,
  FrontSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Mesh,
} from "three";
import { pickOne, randomBetween, type Random } from "../shared/random";
import { glslColour } from "./bark";
import type { Look } from "./look";
import { createReshapedMesh, type Clock, type Reshaping } from "./reshape";

const BLADES_PER_SQUARE_UNIT = 470;
const TALLEST_BLADE = 0.3;
// The grass pops up in a ripple from the middle. A blade at the edge starts this long after one in the middle.
const RIPPLE_SECONDS = 1.7;

/** How thick the grass is at a distance from the trunk: 1 near the middle, petering out to 0 at the patch's edge. */
export function grassThickness(distance: number, patchRadius: number): number {
  const fadeStart = patchRadius * 0.25;
  const share = Math.min(1, Math.max(0, (distance - fadeStart) / (patchRadius - fadeStart)));
  return 1 - share * share * (3 - 2 * share);
}

/** Makes all the blades of grass as one mesh. */
export function createGrass(random: Random, look: Look, patchRadius: number, clock: Clock): Mesh {
  const bladeCount = Math.round(BLADES_PER_SQUARE_UNIT * Math.PI * patchRadius * patchRadius);
  const places: number[] = [];
  const characters: number[] = [];
  const tints: number[] = [];

  while (places.length < bladeCount * 4) {
    // The square root spreads blades evenly. Without it they would crowd in the middle.
    const distance = patchRadius * Math.sqrt(random());
    const thickness = grassThickness(distance, patchRadius);
    if (random() > thickness + 0.02) {
      continue;
    }
    const angle = random() * Math.PI * 2;
    const height = TALLEST_BLADE * randomBetween(random, 0.45, 1) * (0.25 + 0.75 * thickness);
    const popsUpAt = (distance / patchRadius) * RIPPLE_SECONDS + random() * 0.3;
    const tint = new Color(pickOne(random, look.grassTips));
    places.push(Math.cos(angle) * distance, Math.sin(angle) * distance, height, random() * Math.PI * 2);
    characters.push(randomBetween(random, 0.1, 0.6), popsUpAt, thickness);
    tints.push(tint.r, tint.g, tint.b);
  }

  const geometry = createBladeGeometry();
  geometry.instanceCount = bladeCount;
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array(places), 4));
  geometry.setAttribute("character", new InstancedBufferAttribute(new Float32Array(characters), 3));
  geometry.setAttribute("tint", new InstancedBufferAttribute(new Float32Array(tints), 3));
  const grass = createReshapedMesh(geometry, createGrassReshaping(look), clock, DoubleSide);
  grass.receiveShadow = true;
  return grass;
}

/** One flat blade, 1 unit tall and pointed at the top. x is its half width, from -1 to 1. */
function createBladeGeometry(): InstancedBufferGeometry {
  const corners = [-1, 0, 0, 1, 0, 0, -0.8, 0.45, 0, 0.8, 0.45, 0, 0, 1, 0];
  const facings = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
  // Every blade is lit as if it faced the sky, which makes the patch look soft instead of spiky.
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(facings), 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  return geometry;
}

function createGrassReshaping(look: Look): Reshaping {
  return {
    name: "grass",
    attributes: /* glsl */ `
      attribute vec4 place;     // x, z, height, turn
      attribute vec3 character; // lean, popsUpAt, thickness of the grass here
      attribute vec3 tint;
    `,
    varyings: /* glsl */ `
      varying vec3 bladeColour;
      varying float bladeStrength;
    `,
    functions: /* glsl */ `
      vec3 placeNormal(vec3 facing) {
        return facing;
      }

      vec3 placeCorner(vec3 corner) {
        float age = max(0.0, grassSeconds - character.y);
        // Springs up a little too far, then settles.
        float grown = 1.0 - exp(-5.0 * age) * cos(8.0 * age);
        float tall = place.z * grown;
        float gust = sin(windSeconds * 1.6 + place.x * 1.3 + place.y * 0.9) + 0.5 * sin(windSeconds * 2.9 + place.y * 2.1);
        float bend = corner.y * corner.y * tall * (character.x + 0.16 * gust);
        vec2 acrossBlade = vec2(cos(place.w), sin(place.w));
        vec2 bendDirection = vec2(-acrossBlade.y, acrossBlade.x);
        vec2 ground = place.xy + acrossBlade * corner.x * 0.013 * min(1.0, grown) + bendDirection * bend;

        bladeColour = mix(${glslColour(look.grassRoot)}, tint, 0.15 + 0.85 * corner.y);
        bladeStrength = smoothstep(0.0, 0.7, character.z);
        return vec3(ground.x, corner.y * tall, ground.y);
      }
    `,
    colour: /* glsl */ `
      diffuseColor.rgb = bladeColour;
    `,
    // Fade to white after the lighting, so that shadows fade out at the edge as well.
    finish: /* glsl */ `
      outgoingLight = mix(vec3(1.0), outgoingLight, bladeStrength);
    `,
  };
}

/** Makes the soft green ground under the blades. It is see-through at the edge, so it fades into the page. */
export function createGround(look: Look, patchRadius: number, clock: Clock): Mesh {
  const geometry = new CircleGeometry(patchRadius, 64).rotateX(-Math.PI / 2);
  const ground = createReshapedMesh(geometry, createGroundReshaping(look, patchRadius), clock, FrontSide);
  ground.material.transparent = true;
  ground.material.depthWrite = false;
  ground.receiveShadow = true;
  return ground;
}

function createGroundReshaping(look: Look, patchRadius: number): Reshaping {
  return {
    // The radius is written into the shader, so each size needs its own shader.
    name: `ground-${patchRadius}`,
    attributes: "",
    varyings: /* glsl */ `
      varying vec2 groundPlace;
      varying float rippleReach;
    `,
    functions: /* glsl */ `
      vec3 placeNormal(vec3 facing) {
        return facing;
      }

      vec3 placeCorner(vec3 corner) {
        groundPlace = corner.xz;
        rippleReach = ${patchRadius.toFixed(2)} * grassSeconds / ${RIPPLE_SECONDS.toFixed(2)};
        return corner;
      }
    `,
    colour: /* glsl */ `
      float fromTrunk = length(groundPlace);
      float isReached = 1.0 - smoothstep(rippleReach - 0.6, rippleReach, fromTrunk);
      float thickness = 1.0 - smoothstep(${(patchRadius * 0.25).toFixed(2)}, ${(patchRadius * 0.85).toFixed(2)}, fromTrunk);
      diffuseColor.rgb = ${glslColour(look.grassRoot)};
      diffuseColor.a = thickness * isReached * 0.9;
    `,
  };
}
