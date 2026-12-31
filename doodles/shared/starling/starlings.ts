import {
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Quaternion,
} from "three";
import type { Plumage } from "./plumage";
import type { Pose } from "./pose";
import { createStarlingShape, FEATHERS_AROUND, SHOULDER_X, TAIL_ROOT_Z, WING_PART, WRIST_X, WRIST_Z } from "./shape";

/** Writes a number the way shader code needs it, always with a decimal point. */
function shaderNumber(value: number): string {
  return value.toFixed(5);
}

const VERTEX_CODE = /* glsl */ `
  const float SHOULDER_X = ${shaderNumber(SHOULDER_X)};
  const float WRIST_X = ${shaderNumber(WRIST_X)};
  const float WRIST_Z = ${shaderNumber(WRIST_Z)};
  const float TAIL_ROOT_Z = ${shaderNumber(TAIL_ROOT_Z)};
  const float ARM_LENGTH = WRIST_X - SHOULDER_X;

  uniform float birdScale;
  // The same for the whole bird.
  attribute vec4 placeAndPhase;
  attribute vec4 turn;
  attribute vec3 wingsAndTail;
  // Different for each corner of the shape.
  attribute float part;
  attribute vec3 tint;
  attribute vec2 glossAndGreen;
  attribute vec4 feather;

  varying vec3 viewPlace;
  varying vec3 featherTint;
  varying vec2 featherGloss;
  varying vec4 featherPlace;

  // Bends one corner of a wing. The arm swings from the shoulder, and the hand swings from the wrist a little later.
  vec3 bendWing(vec3 corner, float phase, float flap, float fold) {
    float side = sign(corner.x);
    float along = abs(corner.x) - SHOULDER_X;
    float upstroke = max(0.0, cos(phase)) * flap;

    // First, seen from above: a folded wing has a shorter arm, and a hand swept back towards the tail.
    float armAlong = min(along, ARM_LENGTH) * (1.0 - 0.45 * fold);
    float handAlong = 0.0;
    float backwards = corner.z;
    if (along > ARM_LENGTH + 0.0001) {
      float sweep = 1.15 * fold + 0.55 * upstroke;
      vec2 fromWrist = vec2(along - ARM_LENGTH, corner.z - WRIST_Z);
      handAlong = fromWrist.x * cos(sweep) + fromWrist.y * sin(sweep);
      backwards = WRIST_Z - fromWrist.x * sin(sweep) + fromWrist.y * cos(sweep);
    }

    // Then, seen from the front: swing both parts up and down. Held wings are raised in a shallow V.
    float armAngle = mix(0.12, -0.12, fold) + 0.62 * flap * sin(phase);
    float handAngle = armAngle - 0.06 + 0.6 * flap * sin(phase - 0.9);
    vec2 across = armAlong * vec2(cos(armAngle), sin(armAngle)) + handAlong * vec2(cos(handAngle), sin(handAngle));

    // The front edge tips down on the way down, which is what pushes a bird forwards.
    float twist = 0.45 * flap * cos(phase) * along / 0.18;
    float height = corner.y + across.y + backwards * twist;
    return vec3(side * (SHOULDER_X + across.x), height, backwards);
  }

  // Opens the tail. It does nothing at the root and builds up smoothly, so the end of the body widens along with it.
  vec3 fanTail(vec3 corner, float spread) {
    float behind = max(0.0, TAIL_ROOT_Z - corner.z);
    float openness = spread * smoothstep(0.0, 0.065, behind);
    float width = 1.0 + 1.9 * openness;
    // The outer feathers swing round as the tail opens, so they end a little further forward.
    float swing = 18.0 * openness * corner.x * corner.x;
    return vec3(corner.x * width, corner.y - 0.2 * openness * behind, corner.z + swing);
  }

  // Turns a direction by a rotation stored as a quaternion.
  vec3 rotate(vec3 direction, vec4 rotation) {
    return direction + 2.0 * cross(rotation.xyz, cross(rotation.xyz, direction) + rotation.w * direction);
  }

  void main() {
    float phase = placeAndPhase.w;
    float flap = wingsAndTail.x;
    vec3 corner = position;
    if (part == ${shaderNumber(WING_PART)}) {
      corner = bendWing(corner, phase, flap, wingsAndTail.y);
    } else {
      corner = fanTail(corner, wingsAndTail.z);
    }
    // The body dips as the wings go up, and lifts as they push down.
    corner.y -= 0.007 * flap * sin(phase);

    vec4 fromCamera = modelViewMatrix * vec4(rotate(corner, turn) * birdScale + placeAndPhase.xyz, 1.0);
    viewPlace = fromCamera.xyz;
    featherTint = tint;
    featherGloss = glossAndGreen;
    featherPlace = feather;
    gl_Position = projectionMatrix * fromCamera;
  }
`;

const FRAGMENT_CODE = /* glsl */ `
  uniform vec3 throatSheen;
  uniform vec3 backSheen;
  uniform float sheenStrength;
  uniform vec3 featherTip;
  uniform float featherTipStrength;
  uniform float featherEdgeStrength;
  uniform vec3 sunlight;
  uniform vec3 skylight;
  uniform vec3 sunDirection;

  varying vec3 viewPlace;
  varying vec3 featherTint;
  varying vec2 featherGloss;
  varying vec4 featherPlace;

  const float FEATHERS_AROUND = ${shaderNumber(FEATHERS_AROUND)};

  const float FULL_CIRCLE = 6.28319;

  // Four numbers from 0 to 1 that look random, but are always the same for the same feather.
  vec4 randomFor(vec2 whichFeather) {
    float mixed = sin(dot(whichFeather, vec2(12.99, 78.23)));
    return fract(mixed * vec4(437.58, 715.23, 193.71, 951.13));
  }

  // How much of a small feather's pale tip covers this pixel, from 0 to 1. The feathers overlap in rows, like roof tiles.
  float featherTipHere(vec2 place, float pixelSize) {
    // Gentle waves, so the rows aren't perfect rings. They repeat after one trip round the body, so there is no seam.
    float around = place.x / FEATHERS_AROUND * FULL_CIRCLE;
    place.y += 0.3 * sin(around * 3.0 + place.y * 0.9) + 0.2 * sin(around * 5.0 - place.y * 1.7);

    float row = floor(place.y);
    // Every other row is shifted by half a feather.
    float across = place.x + 0.5 * mod(row, 2.0);
    vec4 chance = randomFor(vec2(mod(floor(across), FEATHERS_AROUND), row));

    // Each feather has its own size, and sits a little out of line.
    float size = 0.6 + 0.6 * chance.x;
    float fromMiddle = abs(fract(across) - 0.5 + 0.24 * (chance.y - 0.5)) / size;
    float alongFeather = fract(place.y) + 0.35 * chance.z;

    // A small V that points to the tail. Its two arms get thinner towards their ends.
    float middleOfArm = 0.85 - 0.9 * fromMiddle * size;
    float halfThickness = 0.14 * size * (1.0 - fromMiddle / 0.27);
    float edge = halfThickness - abs(alongFeather - middleOfArm);
    float mark = smoothstep(-0.5 * pixelSize, 0.5 * pixelSize, edge);

    // Every tip lets a different amount of the dark feather show through. Squaring makes faint ones more common.
    float opacity = mix(0.1, 1.0, chance.w * chance.w);
    return mark * opacity;
  }

  // How much of a long feather's pale edge covers this pixel, from 0 to 1. It gets wider and paler towards the end.
  float featherEdgeHere(vec2 place, float pixelSize) {
    // Neighbouring feathers meet at whole numbers, so the edge is a line centred on each one.
    float nearestEdge = floor(place.x + 0.5);
    vec4 chance = randomFor(vec2(nearestEdge, 40.0));
    float width = (0.035 + 0.065 * place.y) * (0.7 + 0.6 * chance.x);
    float fromEdge = abs(place.x - nearestEdge);
    float mark = 1.0 - smoothstep(width - 0.5 * pixelSize, width + 0.5 * pixelSize, fromEdge);
    return mark * (0.35 + 0.65 * place.y) * (0.6 + 0.4 * chance.y);
  }

  void main() {
    // Every triangle is flat, so its facing comes from how the surface changes between neighbouring pixels.
    vec3 facing = normalize(cross(dFdx(viewPlace), dFdy(viewPlace)));
    vec3 towardsCamera = normalize(-viewPlace);
    vec3 worldUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vec3 towardsSun = normalize((viewMatrix * vec4(sunDirection, 0.0)).xyz);

    float sunAmount = max(0.0, dot(facing, towardsSun));
    float skyAmount = 0.65 + 0.35 * dot(facing, worldUp);
    vec2 place = featherPlace.xy;
    float pixelSize = length(fwidth(place));
    // Marks close to the size of a pixel would twinkle, so they fade out on distant birds.
    float nearness = 1.0 - smoothstep(0.18, 0.42, pixelSize);
    float tip = featherTipHere(place, pixelSize) * featherPlace.z * nearness;
    float paleEdge = featherEdgeHere(place, pixelSize) * featherPlace.w * nearness;

    // Each long feather is darker where the next one lies over it.
    float overlapShade = mix(1.0, 1.25 - 0.6 * fract(place.x), featherPlace.w * nearness);
    vec3 colour = featherTint * overlapShade * (sunlight * sunAmount + skylight * skyAmount);

    // Each part of the body has its own gloss, which shifts a little with the angle it is seen from.
    float slant = 1.0 - max(0.0, dot(facing, towardsCamera));
    float green = clamp(featherGloss.y + 0.25 * sin(slant * 5.0 + facing.y * 2.0), 0.0, 1.0);
    vec3 halfway = normalize(towardsSun + towardsCamera);
    float shine = 0.22 + 0.5 * slant * slant + 1.4 * pow(max(0.0, dot(facing, halfway)), 10.0);
    colour += mix(throatSheen, backSheen, green) * shine * featherGloss.x * overlapShade * sheenStrength;

    // Pale marks stay cream in any light, and only get brighter or darker.
    vec3 litMark = featherTip * (0.45 + 0.3 * skyAmount + 0.35 * sunAmount);
    colour = mix(colour, litMark, tip * featherTipStrength + paleEdge * featherEdgeStrength);

    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Draws many starlings in one go. Add `mesh` to a scene, call `setBird` for every bird each frame, then `finish`.
 *
 * sunDirection points from the birds towards the sun. birdScale is how large to draw them, where 1 is life size.
 */
export class Starlings {
  readonly mesh: Mesh;
  private readonly placesAndPhases: InstancedBufferAttribute;
  private readonly turns: InstancedBufferAttribute;
  private readonly wingsAndTails: InstancedBufferAttribute;

  constructor(birdCount: number, plumage: Plumage, sunDirection: Vector3, birdScale = 1) {
    this.placesAndPhases = new InstancedBufferAttribute(new Float32Array(birdCount * 4), 4);
    this.turns = new InstancedBufferAttribute(new Float32Array(birdCount * 4), 4);
    this.wingsAndTails = new InstancedBufferAttribute(new Float32Array(birdCount * 3), 3);
    for (const attribute of [this.placesAndPhases, this.turns, this.wingsAndTails]) {
      attribute.setUsage(DynamicDrawUsage);
    }

    const geometry = createStarlingShape(plumage);
    geometry.instanceCount = birdCount;
    geometry.setAttribute("placeAndPhase", this.placesAndPhases);
    geometry.setAttribute("turn", this.turns);
    geometry.setAttribute("wingsAndTail", this.wingsAndTails);

    const material = new ShaderMaterial({
      vertexShader: VERTEX_CODE,
      fragmentShader: FRAGMENT_CODE,
      side: DoubleSide,
      uniforms: {
        birdScale: { value: birdScale },
        throatSheen: { value: new Color(plumage.throatSheen) },
        backSheen: { value: new Color(plumage.backSheen) },
        sheenStrength: { value: plumage.sheenStrength },
        featherTip: { value: new Color(plumage.featherTip) },
        featherTipStrength: { value: plumage.featherTipStrength },
        featherEdgeStrength: { value: plumage.featherEdgeStrength },
        sunlight: { value: new Color(plumage.sunlight) },
        skylight: { value: new Color(plumage.skylight) },
        sunDirection: { value: sunDirection.clone().normalize() },
      },
    });
    this.mesh = new Mesh(geometry, material);
    // three.js can't tell where the shader moves the birds to, so it must not skip them as off screen.
    this.mesh.frustumCulled = false;
  }

  /** Sets where one bird is and how it holds itself. wingPhase is in radians. */
  setBird(birdNumber: number, place: Vector3, orientation: Quaternion, pose: Pose, wingPhase: number): void {
    const { flapStrength, wingFold, tailSpread } = pose;
    this.placesAndPhases.setXYZW(birdNumber, place.x, place.y, place.z, wingPhase);
    this.turns.setXYZW(birdNumber, orientation.x, orientation.y, orientation.z, orientation.w);
    this.wingsAndTails.setXYZ(birdNumber, flapStrength, wingFold, tailSpread);
  }

  /** Sends all the birds to the graphics card. Call it once a frame, after setting the birds. */
  finish(): void {
    this.placesAndPhases.needsUpdate = true;
    this.turns.needsUpdate = true;
    this.wingsAndTails.needsUpdate = true;
  }
}
