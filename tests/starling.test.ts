import { Vector3 } from "three";
import { expect, test } from "vitest";
import { advanceFlight, createFlight, planRound } from "../doodles/007-Starling/flight";
import { seededRandom } from "../doodles/shared/random";
import { isResting, orientationFor, poseFor } from "../doodles/shared/starling/pose";

const LEVEL_FLIGHT = new Vector3(0, 0, 10);
const STEADY = new Vector3(0, 0, 0);
const QUARTER_TURN = Math.PI / 2;

test("level flight at a steady speed is level, open-winged and gently flapping", () => {
  const pose = poseFor({ velocity: LEVEL_FLIGHT, acceleration: STEADY });
  expect(pose.bank).toBeCloseTo(0);
  expect(pose.flapStrength).toBeCloseTo(0.6);
  expect(pose.tailSpread).toBe(0);
});

// Flying along +z, the bird's left is +x. A sideways push equal to gravity needs a lean of 45 degrees.
test.each([
  { turn: "left", sidewaysPush: 9.81, bankDegrees: 45 },
  { turn: "right", sidewaysPush: -9.81, bankDegrees: -45 },
  { turn: "very hard left", sidewaysPush: 200, bankDegrees: 80 },
])("a $turn turn leans $bankDegrees degrees", ({ sidewaysPush, bankDegrees }) => {
  const pose = poseFor({ velocity: LEVEL_FLIGHT, acceleration: new Vector3(sidewaysPush, 0, 0) });
  expect((pose.bank * 180) / Math.PI).toBeCloseTo(bankDegrees);
});

test("a hard turn flaps harder and fans the tail", () => {
  const pose = poseFor({ velocity: LEVEL_FLIGHT, acceleration: new Vector3(30, 0, 0) });
  expect(pose.flapStrength).toBeGreaterThan(0.8);
  expect(pose.tailSpread).toBe(1);
});

test("a gentle descent is a glide with open wings", () => {
  const pose = poseFor({ velocity: new Vector3(0, -2, 10), acceleration: STEADY });
  expect(pose.flapStrength).toBe(0);
  expect(pose.wingFold).toBeLessThan(0.25);
});

test("a steep dive tucks the wings and stops flapping", () => {
  const pose = poseFor({ velocity: new Vector3(0, -12, 10), acceleration: STEADY });
  expect(pose.flapStrength).toBe(0);
  expect(pose.wingFold).toBe(1);
});

test("pulling out of a dive opens the wings again", () => {
  const pose = poseFor({ velocity: new Vector3(0, -12, 10), acceleration: new Vector3(0, 30, 0) });
  expect(pose.wingFold).toBe(0);
});

test("pushing over into a dive does not roll the bird upside down", () => {
  const pose = poseFor({ velocity: LEVEL_FLIGHT, acceleration: new Vector3(0, -30, 0) });
  expect(pose.bank).toBeCloseTo(0);
});

// Each 2.4 second pattern ends with a rest of 0.55 seconds.
test.each([
  { flapStrength: 0.6, flightSeconds: 1, expected: false },
  { flapStrength: 0.6, flightSeconds: 2.2, expected: true },
  { flapStrength: 1, flightSeconds: 2.2, expected: false },
])("flapping at $flapStrength after $flightSeconds seconds: resting is $expected", (example) => {
  expect(isResting(example.flapStrength, example.flightSeconds)).toBe(example.expected);
});

test("the beak points along the velocity", () => {
  const orientation = orientationFor(new Vector3(5, 0, 0), 0);
  const beak = new Vector3(0, 0, 1).applyQuaternion(orientation);
  expect(beak.x).toBeCloseTo(1);
});

test("leaning left tips the bird's back towards its left", () => {
  const orientation = orientationFor(LEVEL_FLIGHT, QUARTER_TURN);
  const back = new Vector3(0, 1, 0).applyQuaternion(orientation);
  expect(back.x).toBeCloseTo(1);
});

test("a round has every move, and a pull up straight after the dive", () => {
  const names = planRound(seededRandom(3)).map((move) => move.name);
  const expectedNames = ["climb", "cruise", "dive", "glide", "pull up", "sudden turn", "sudden turn", "wide turn"];
  expect([...names].sort()).toEqual(expectedNames);
  expect(names[names.indexOf("dive") + 1]).toBe("pull up");
});

test.each([0, 1, 2, 3])("ten minutes of flight stays at flyable speeds and angles, seed %i", (seed) => {
  const random = seededRandom(seed);
  const flight = createFlight(random);
  for (let frame = 0; frame < 36000; frame++) {
    advanceFlight(flight, random, 1 / 60);
    expect(flight.speed).toBeGreaterThan(7);
    expect(flight.speed).toBeLessThan(18);
    expect(Math.abs(flight.climbAngle)).toBeLessThan(1);
  }
});
