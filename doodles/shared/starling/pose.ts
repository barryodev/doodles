import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";

/**
 * How a bird is moving at one moment.
 *
 * velocity: metres per second. It must not be zero.
 * acceleration: metres per second, per second. Gravity is not included, so level flight at a steady speed is all zeros.
 */
export interface Motion {
  velocity: Vector3;
  acceleration: Vector3;
}

/**
 * How a bird holds itself.
 *
 * bank: how far it leans over, in radians. Positive leans to the bird's left, and 0 is level.
 * flapStrength: 0 holds the wings still, and 1 is the biggest wingbeat.
 * wingFold: 0 is wide open, and 1 is tucked in for a dive.
 * tailSpread: 0 is closed, and 1 is a full fan.
 */
export interface Pose {
  bank: number;
  flapStrength: number;
  wingFold: number;
  tailSpread: number;
}

/**
 * A bird's pose as it changes over time.
 *
 * wingPhase: where the wings are in their beat, in radians. One beat is a full circle.
 * flightSeconds: how long it has been flying. It decides when to take short rests from flapping.
 */
export interface PosedBird {
  pose: Pose;
  wingPhase: number;
  flightSeconds: number;
}

const GRAVITY = 9.81;
const WORLD_UP = new Vector3(0, 1, 0);
const STEEPEST_BANK = MathUtils.degToRad(80);
// Pushing over into a dive can need downward lift. A bird holds its wings level for that instead of rolling onto its back.
const LEAST_UPWARD_LIFT = 0.3 * GRAVITY;

// The push needed to keep up speed against the air in level flight, in metres per second, per second.
const STEADY_EFFORT = 1.6;
// The push at which a bird is flapping as hard as it can.
const HARDEST_EFFORT = 6;
// Extra push needed for each extra unit of weight that the wings carry in a turn.
const EFFORT_PER_LOAD = 1.5;
const STEADY_FLAP = 0.6;

// In easy flight, starlings mix flapping with short glides.
const FLAP_AND_REST_SECONDS = 2.4;
const REST_SECONDS = 0.55;

// Roughly how long each part of the pose takes to follow a change of movement.
const BANK_EASE_SECONDS = 0.09;
const FLAP_EASE_SECONDS = 0.1;
const FOLD_EASE_SECONDS = 0.14;
const TAIL_EASE_SECONDS = 0.1;

/** The directions around a bird before it leans: which way is forward, its left and up. Each has length 1. */
function levelDirections(velocity: Vector3): { forward: Vector3; left: Vector3; up: Vector3 } {
  const forward = velocity.clone().normalize();
  const left = new Vector3().crossVectors(WORLD_UP, forward);
  if (left.lengthSq() < 1e-6) {
    // Flying straight up or down has no natural left, so any sideways direction will do.
    left.set(1, 0, 0);
  }
  left.normalize();
  const up = new Vector3().crossVectors(forward, left);
  return { forward, left, up };
}

/**
 * Works out the pose that suits a movement. This is what lets one bird do every move without separate animations.
 *
 * The wings must hold the bird up against gravity and also push it round any turn. The two add up to one force, the
 * lift, which points out of the bird's back. So a bird leans over until its back points along the lift.
 */
export function poseFor(motion: Motion): Pose {
  const { forward, left, up } = levelDirections(motion.velocity);
  const push = motion.acceleration.clone().addScaledVector(WORLD_UP, GRAVITY);
  const sidewaysLift = push.dot(left);
  const upwardLift = push.dot(up);
  const forwardPush = push.dot(forward);

  const leanTowardsTurn = Math.atan2(sidewaysLift, Math.max(upwardLift, LEAST_UPWARD_LIFT));
  const bank = MathUtils.clamp(leanTowardsTurn, -STEEPEST_BANK, STEEPEST_BANK);

  // How many times its own weight the wings are carrying.
  const load = Math.hypot(sidewaysLift, upwardLift) / GRAVITY;
  const extraLoad = Math.max(0, load - 1);
  const flapStrength = flapStrengthFor(forwardPush + STEADY_EFFORT + EFFORT_PER_LOAD * extraLoad);

  const diveSteepness = MathUtils.smoothstep(-forward.y, 0.2, 0.65);
  const glideSweep = 0.18 * (1 - flapStrength);
  // Wings that are carrying a heavy load have to be open, so pulling out of a dive opens them.
  const roomToFold = 1 - MathUtils.smoothstep(load, 1, 2);
  const wingFold = Math.max(diveSteepness, glideSweep) * roomToFold;
  const tailSpread = MathUtils.smoothstep(load, 1, 2.5);

  return { bank, flapStrength, wingFold, tailSpread };
}

/** Turns the push a bird needs into the size of its wingbeat. No push means a glide. */
function flapStrengthFor(effort: number): number {
  const steadyShare = MathUtils.clamp(effort / STEADY_EFFORT, 0, 1);
  const hardShare = MathUtils.clamp((effort - STEADY_EFFORT) / (HARDEST_EFFORT - STEADY_EFFORT), 0, 1);
  return STEADY_FLAP * steadyShare + (1 - STEADY_FLAP) * hardShare;
}

/** Whether a bird in easy flight is taking a short glide between bursts of flapping. */
export function isResting(flapStrength: number, flightSeconds: number): boolean {
  const isEasyFlight = flapStrength < STEADY_FLAP + 0.05;
  const secondsIntoPattern = flightSeconds % FLAP_AND_REST_SECONDS;
  return isEasyFlight && secondsIntoPattern > FLAP_AND_REST_SECONDS - REST_SECONDS;
}

/** Makes a bird in level flight. startSeconds puts birds out of step with each other, so give each a different one. */
export function createPosedBird(startSeconds: number): PosedBird {
  return {
    pose: { bank: 0, flapStrength: STEADY_FLAP, wingFold: 0, tailSpread: 0 },
    wingPhase: startSeconds * Math.PI * 2,
    flightSeconds: startSeconds,
  };
}

/** Moves a bird's pose smoothly towards the one that suits its movement. Changes the bird it is given. */
export function advancePose(bird: PosedBird, motion: Motion, elapsedSeconds: number, beatsPerSecond: number): void {
  const wanted = poseFor(motion);
  bird.flightSeconds += elapsedSeconds;
  if (isResting(wanted.flapStrength, bird.flightSeconds)) {
    wanted.flapStrength = 0;
  }

  const { pose } = bird;
  pose.bank = MathUtils.damp(pose.bank, wanted.bank, 1 / BANK_EASE_SECONDS, elapsedSeconds);
  pose.flapStrength = MathUtils.damp(pose.flapStrength, wanted.flapStrength, 1 / FLAP_EASE_SECONDS, elapsedSeconds);
  pose.wingFold = MathUtils.damp(pose.wingFold, wanted.wingFold, 1 / FOLD_EASE_SECONDS, elapsedSeconds);
  pose.tailSpread = MathUtils.damp(pose.tailSpread, wanted.tailSpread, 1 / TAIL_EASE_SECONDS, elapsedSeconds);

  const wingTurn = beatsPerSecond * elapsedSeconds * Math.PI * 2;
  bird.wingPhase = (bird.wingPhase + wingTurn) % (Math.PI * 2);
}

/** The rotation that points a bird along its velocity and leans it over by its bank, in radians. */
export function orientationFor(velocity: Vector3, bank: number): Quaternion {
  const { forward, left, up } = levelDirections(velocity);
  const leaningUp = up.multiplyScalar(Math.cos(bank)).addScaledVector(left, Math.sin(bank));
  const leaningLeft = new Vector3().crossVectors(leaningUp, forward);
  const axes = new Matrix4().makeBasis(leaningLeft, leaningUp, forward);
  return new Quaternion().setFromRotationMatrix(axes);
}
