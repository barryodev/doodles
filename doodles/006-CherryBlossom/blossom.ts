import {
  BufferAttribute,
  Color,
  DoubleSide,
  FrontSide,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Quaternion,
  Vector3,
  type Mesh,
} from "three";
import { pickOne, randomBetween, type Random } from "../shared/random";
import { glslColour } from "./bark";
import { grassThickness } from "./grass";
import type { Look } from "./look";
import { createReshapedMesh, type Clock, type Reshaping } from "./reshape";
import { directionAt, pointAt, radiusAt, randomDirection, timeReached, type Branch, type Tree } from "./tree";

/**
 * place: where it sits on the bark. facing: straight out from the bark, length 1.
 * bornAt: when it appears, as a share of the tree's growing time.
 */
export interface Bud {
  place: Vector3;
  facing: Vector3;
  bornAt: number;
}

const PETALS_PER_FLOWER = 5;
const FORWARD = new Vector3(0, 0, 1);
// A falling petal takes this long to reach its full speed.
const SPEED_UP_SECONDS = 1.2;
// The breeze carries every petal this way, in scene units a second across the ground.
const BREEZE = new Vector3(0.11, 0, 0.05);

/** Puts buds along the twigs, and along the outer half of the bigger branches. */
export function createBuds(tree: Tree, random: Random, look: Look): Bud[] {
  return tree.branches.flatMap((branch) => createBudsOn(branch, random, look.budSpacing));
}

function createBudsOn(branch: Branch, random: Random, spacing: number): Bud[] {
  const firstShareByLevel = [0.75, 0.5, 0.2, 0.1];
  const buds: Bud[] = [];
  let share = firstShareByLevel[branch.level]!;
  while (share < 1) {
    const forward = directionAt(branch, share);
    const facing = randomDirection(random);
    facing.addScaledVector(forward, -facing.dot(forward)).addScaledVector(forward, 0.4).normalize();
    const place = pointAt(branch, share).addScaledVector(facing, radiusAt(branch, share));
    buds.push({ place, facing, bornAt: timeReached(branch, share) + 0.02 });
    share += (spacing * randomBetween(random, 0.6, 1.4)) / branch.length;
  }
  return buds;
}

/** Makes all the buds as one mesh. */
export function createBudMesh(buds: Bud[], random: Random, look: Look, clock: Clock): Mesh {
  const geometry = new InstancedBufferGeometry();
  const ball = new IcosahedronGeometry(1, 1);
  geometry.setAttribute("position", ball.getAttribute("position"));
  geometry.setAttribute("normal", ball.getAttribute("normal"));
  geometry.instanceCount = buds.length;
  const places = buds.flatMap(({ place, bornAt }) => [place.x, place.y, place.z, bornAt]);
  const facings = buds.flatMap(({ facing }) => [facing.x, facing.y, facing.z, randomBetween(random, 0.75, 1.25)]);
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array(places), 4));
  geometry.setAttribute("facing", new InstancedBufferAttribute(new Float32Array(facings), 4));
  return createReshapedMesh(geometry, createBudReshaping(look), clock, FrontSide);
}

function createBudReshaping(look: Look): Reshaping {
  return {
    name: "bud",
    attributes: /* glsl */ `
      attribute vec4 place;  // x, y, z, bornAt
      attribute vec4 facing; // x, y, z, size
    `,
    varyings: /* glsl */ `
      varying float budTip;
    `,
    functions: /* glsl */ `
      vec3 placeNormal(vec3 outward) {
        return outward;
      }

      vec3 placeCorner(vec3 corner) {
        float grown = smoothstep(place.w, place.w + 0.05, grownShare);
        float swelling = 1.0 + 1.1 * smoothstep(0.0, 0.3, bloomShare) - 1.3 * smoothstep(0.35, 0.8, bloomShare);
        float radius = 0.017 * facing.w * grown * swelling;
        // Stretch the ball along the way it faces, to make a teardrop.
        float outward = dot(corner, facing.xyz);
        budTip = outward;
        vec3 teardrop = corner + facing.xyz * (outward * 0.9 + 0.9);
        return place.xyz + teardrop * radius + treeSway(place.xyz);
      }
    `,
    colour: /* glsl */ `
      vec3 green = vec3(0.24, 0.32, 0.09);
      diffuseColor.rgb = mix(green, ${glslColour(look.bud)}, smoothstep(-0.7, 0.3, budTip));
    `,
  };
}

/**
 * How long a petal takes to reach the grass, in seconds.
 *
 * height: how far it has to fall. speed: its full speed, in units a second.
 * It speeds up steadily for SPEED_UP_SECONDS, covering half the distance it would at full speed.
 */
export function secondsToLand(height: number, speed: number): number {
  const speedUpDistance = (speed * SPEED_UP_SECONDS) / 2;
  if (height < speedUpDistance) {
    return Math.sqrt((2 * height * SPEED_UP_SECONDS) / speed);
  } else {
    return height / speed + SPEED_UP_SECONDS / 2;
  }
}

/**
 * Picks when a petal lets go, in seconds since petals began to fall. Few go early or late, and most in the
 * middle. The last one still lands before the settling time is up.
 */
export function releaseTime(random: Random, landingSeconds: number, look: Look): number {
  const latest = Math.min(look.fallSeconds, look.fallSeconds + look.settleSeconds - landingSeconds);
  return (latest * (random() + random())) / 2;
}

/** Makes every petal of every flower as one mesh. Each petal opens, falls and lands on its own. */
export function createPetalMesh(buds: Bud[], random: Random, look: Look, patchRadius: number, clock: Clock): Mesh {
  const lists: PetalLists = { places: [], turns: [], timings: [], tumbles: [], drifts: [], tints: [] };
  for (const bud of buds) {
    for (let flower = 0; flower < look.flowersPerBud; flower += 1) {
      addFlower(bud, random, look, patchRadius, lists);
    }
  }

  const geometry = createPetalGeometry();
  geometry.instanceCount = lists.places.length / 3;
  geometry.setAttribute("place", new InstancedBufferAttribute(new Float32Array(lists.places), 3));
  geometry.setAttribute("turn", new InstancedBufferAttribute(new Float32Array(lists.turns), 4));
  geometry.setAttribute("timing", new InstancedBufferAttribute(new Float32Array(lists.timings), 4));
  geometry.setAttribute("tumble", new InstancedBufferAttribute(new Float32Array(lists.tumbles), 4));
  geometry.setAttribute("drift", new InstancedBufferAttribute(new Float32Array(lists.drifts), 4));
  geometry.setAttribute("tint", new InstancedBufferAttribute(new Float32Array(lists.tints), 3));
  return createReshapedMesh(geometry, createPetalReshaping(look), clock, DoubleSide);
}

/** What each petal needs to know, in the groups that the shader reads them in. */
interface PetalLists {
  places: number[];
  turns: number[];
  timings: number[];
  tumbles: number[];
  drifts: number[];
  tints: number[];
}

function addFlower(bud: Bud, random: Random, look: Look, patchRadius: number, lists: PetalLists): void {
  // Flowers from one bud point different ways and sit a little apart, so they make a loose bunch.
  const facing = bud.facing.clone().addScaledVector(randomDirection(random), 0.9).normalize();
  const place = bud.place.clone().addScaledVector(facing, look.petalLength * randomBetween(random, 0.5, 1.5));
  const flowerTurn = new Quaternion().setFromUnitVectors(FORWARD, facing);
  const opensAt = randomBetween(random, 0.25, 0.65);
  const tint = new Color(pickOne(random, look.petalTips));

  for (let petal = 0; petal < PETALS_PER_FLOWER; petal += 1) {
    const aroundFlower = new Quaternion().setFromAxisAngle(FORWARD, (petal / PETALS_PER_FLOWER) * Math.PI * 2);
    const turn = flowerTurn.clone().multiply(aroundFlower);
    const speed = randomBetween(random, 0.65, 1.05);
    const grassHere = grassThickness(Math.hypot(place.x, place.z), patchRadius);
    const restHeight = randomBetween(random, 0.02, 0.17) * grassHere + 0.01;
    const landingSeconds = secondsToLand(place.y - restHeight, speed);
    const tumbleAxis = randomDirection(random);

    lists.places.push(place.x, place.y, place.z);
    lists.turns.push(turn.x, turn.y, turn.z, turn.w);
    lists.timings.push(opensAt, releaseTime(random, landingSeconds, look), landingSeconds, speed);
    lists.tumbles.push(tumbleAxis.x, tumbleAxis.y, tumbleAxis.z, randomBetween(random, 1.2, 3.2));
    lists.drifts.push(
      BREEZE.x * randomBetween(random, 0.2, 1.8),
      BREEZE.z * randomBetween(random, -1, 2.5),
      randomBetween(random, 0.08, 0.3),
      random() * Math.PI * 2,
    );
    lists.tints.push(tint.r, tint.g, tint.b);
  }
}

/** One petal, 1 unit long, with its base at the middle of the flower and a small notch in its tip. */
function createPetalGeometry(): InstancedBufferGeometry {
  // The sides are lifted a little, so the petal is a shallow cup.
  const corners = [
    [0, 0, 0],
    [-0.4, 0.62, 0.1],
    [0.4, 0.62, 0.1],
    [-0.17, 0.98, 0.07],
    [0, 0.92, 0.04],
    [0.17, 0.98, 0.07],
  ];
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(corners.flat()), 3));
  geometry.setIndex([0, 4, 1, 0, 2, 4, 1, 4, 3, 4, 2, 5]);
  geometry.computeVertexNormals();
  return geometry;
}

function createPetalReshaping(look: Look): Reshaping {
  return {
    name: "petal",
    attributes: /* glsl */ `
      attribute vec3 place;
      attribute vec4 turn;   // a quaternion, which is three.js's way to store a rotation
      attribute vec4 timing; // opensAt, releasedAt, landingSeconds, speed
      attribute vec4 tumble; // the axis it spins around, then radians a second
      attribute vec4 drift;  // breeze x, breeze z, flutter size, flutter shift
      attribute vec3 tint;
    `,
    varyings: /* glsl */ `
      varying vec3 petalColour;
    `,
    functions: /* glsl */ `
      vec3 rotate(vec3 arrow, vec4 rotation) {
        return arrow + 2.0 * cross(rotation.xyz, cross(rotation.xyz, arrow) + rotation.w * arrow);
      }

      vec4 combine(vec4 second, vec4 first) {
        return vec4(
          second.w * first.xyz + first.w * second.xyz + cross(second.xyz, first.xyz),
          second.w * first.w - dot(second.xyz, first.xyz)
        );
      }

      // Seconds since this petal let go. It stops counting once the petal has landed.
      float secondsInAir() {
        return clamp(fallingSeconds - timing.y, 0.0, timing.z);
      }

      // 0 in the flower or in the air, rising to 1 as it settles flat on the grass.
      float settledShare() {
        return smoothstep(timing.z - 0.9, timing.z, secondsInAir());
      }

      vec4 petalTurn() {
        float halfAngle = 0.5 * tumble.w * secondsInAir() * smoothstep(0.0, 1.5, secondsInAir());
        vec4 tumbling = combine(vec4(tumble.xyz * sin(halfAngle), cos(halfAngle)), turn);
        // Lying down: tipped back by a quarter turn, then spun to any heading.
        vec4 lying = combine(vec4(0.0, sin(drift.w), 0.0, cos(drift.w)), vec4(-0.68, 0.06, 0.0, 0.73));
        // A rotation and its negative look the same. Use the nearer one, to turn the short way.
        lying *= dot(lying, tumbling) < 0.0 ? -1.0 : 1.0;
        return normalize(mix(tumbling, lying, settledShare()));
      }

      vec3 placeNormal(vec3 facing) {
        // Light the blossom as one soft cloud: petals mostly face away from the middle of the tree.
        vec3 cloudFacing = normalize(place - vec3(0.0, 2.6, 0.0));
        float isFalling = smoothstep(0.0, 1.0, secondsInAir());
        vec3 looseFacing = mix(rotate(facing, petalTurn()), vec3(0.0, 1.0, 0.0), 0.6);
        return normalize(mix(cloudFacing + 0.45 * rotate(facing, turn), looseFacing, isFalling));
      }

      vec3 placeCorner(vec3 corner) {
        float open = smoothstep(timing.x, timing.x + 0.35, bloomShare);
        // Closed petals point straight out of the flower. Open ones spread to the sides.
        float foldAngle = mix(1.45, 0.3, open);
        vec3 folded = vec3(corner.x, corner.y * cos(foldAngle) - corner.z * sin(foldAngle), corner.y * sin(foldAngle) + corner.z * cos(foldAngle));
        vec3 shape = rotate(folded * ${look.petalLength.toFixed(4)} * open, petalTurn());

        float airSeconds = secondsInAir();
        float speedingUp = min(airSeconds, ${SPEED_UP_SECONDS.toFixed(2)});
        float fallen = timing.w * (speedingUp * speedingUp / ${(SPEED_UP_SECONDS * 2).toFixed(2)} + airSeconds - speedingUp);
        float loose = smoothstep(0.0, 2.0, airSeconds);
        vec2 flutter = drift.z * loose * vec2(sin(airSeconds * 1.9 + drift.w), cos(airSeconds * 1.5 + drift.w * 2.0));
        vec3 travelled = vec3(drift.x * airSeconds + flutter.x, -fallen, drift.y * airSeconds + flutter.y);

        petalColour = mix(${glslColour(look.petalBase)}, tint, smoothstep(0.0, 0.6, corner.y));
        return place + shape + travelled + treeSway(place) * (1.0 - loose);
      }
    `,
    colour: /* glsl */ `
      diffuseColor.rgb = petalColour;
    `,
  };
}
