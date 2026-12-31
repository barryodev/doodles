import { MathUtils, Vector3 } from "three";
import { pickOne, randomBetween, type Random } from "../shared/random";
import type { Motion } from "../shared/starling/pose";

export type MoveName = "cruise" | "glide" | "climb" | "wide turn" | "sudden turn" | "dive" | "pull up";

/**
 * One stretch of flight.
 *
 * turnRate: radians per second. Positive turns to the bird's left.
 * climbAngle: radians above level. Negative goes down.
 * speed: metres per second.
 * steerSeconds: roughly how long the bird takes to change to this move. Small is sudden.
 * seconds: how long the move lasts.
 */
export interface Move {
  name: MoveName;
  turnRate: number;
  climbAngle: number;
  speed: number;
  steerSeconds: number;
  seconds: number;
}

/** Where a bird is heading, and the moves still to come. heading and climbAngle are in radians, and speed is in metres per second. */
export interface Flight {
  heading: number;
  climbAngle: number;
  speed: number;
  turnRate: number;
  move: Move;
  moveSecondsLeft: number;
  upcoming: Move[];
}

// Every round of moves uses each of these once, so nothing is missed for long. A dive is always followed by a pull up.
const MOVES_IN_A_ROUND: MoveName[] = ["cruise", "wide turn", "sudden turn", "glide", "climb", "sudden turn", "dive"];

function createMove(name: MoveName, random: Random): Move {
  const direction = pickOne(random, [-1, 1]);
  const drift = randomBetween(random, -0.15, 0.15);
  switch (name) {
    case "cruise":
      return { name, turnRate: drift, climbAngle: 0, speed: 10, steerSeconds: 0.5, seconds: randomBetween(random, 2.5, 4) };
    case "glide":
      return { name, turnRate: drift, climbAngle: -0.19, speed: 10, steerSeconds: 0.45, seconds: randomBetween(random, 2, 3) };
    case "climb":
      return { name, turnRate: drift, climbAngle: 0.42, speed: 8, steerSeconds: 0.45, seconds: randomBetween(random, 1.8, 2.6) };
    case "wide turn":
      return {
        name,
        turnRate: direction * randomBetween(random, 0.7, 1.1),
        climbAngle: 0.03,
        speed: 10,
        steerSeconds: 0.4,
        seconds: randomBetween(random, 2.2, 3.2),
      };
    case "sudden turn":
      return {
        name,
        turnRate: direction * randomBetween(random, 2.8, 3.8),
        climbAngle: 0,
        speed: 9,
        steerSeconds: 0.1,
        seconds: randomBetween(random, 0.45, 0.8),
      };
    case "dive":
      return { name, turnRate: drift, climbAngle: -0.95, speed: 17, steerSeconds: 0.3, seconds: randomBetween(random, 1.5, 2) };
    case "pull up":
      return { name, turnRate: drift, climbAngle: 0.35, speed: 11, steerSeconds: 0.28, seconds: 1.3 };
  }
}

/** Puts the moves of one round in a random order. */
export function planRound(random: Random): Move[] {
  const namesLeft = [...MOVES_IN_A_ROUND];
  const round: Move[] = [];
  while (namesLeft.length > 0) {
    const name = pickOne(random, namesLeft);
    namesLeft.splice(namesLeft.indexOf(name), 1);
    round.push(createMove(name, random));
    if (name === "dive") {
      round.push(createMove("pull up", random));
    }
  }
  return round;
}

/** Starts a bird in level flight. */
export function createFlight(random: Random): Flight {
  const move = createMove("cruise", random);
  return {
    heading: 0,
    climbAngle: 0,
    speed: move.speed,
    turnRate: 0,
    move,
    moveSecondsLeft: move.seconds,
    upcoming: planRound(random),
  };
}

/** The velocity of a flight, in metres per second. */
export function velocityOf(flight: Flight): Vector3 {
  const acrossGround = Math.cos(flight.climbAngle) * flight.speed;
  const upwards = Math.sin(flight.climbAngle) * flight.speed;
  return new Vector3(Math.sin(flight.heading) * acrossGround, upwards, Math.cos(flight.heading) * acrossGround);
}

/** Flies on by a short time, which must be more than 0, and returns how the bird moved. Changes the flight it is given. */
export function advanceFlight(flight: Flight, random: Random, elapsedSeconds: number): Motion {
  const velocityBefore = velocityOf(flight);

  flight.moveSecondsLeft -= elapsedSeconds;
  if (flight.moveSecondsLeft <= 0) {
    if (flight.upcoming.length === 0) {
      flight.upcoming = planRound(random);
    }
    flight.move = flight.upcoming.shift()!;
    flight.moveSecondsLeft = flight.move.seconds;
  }

  const { move } = flight;
  const quickness = 1 / move.steerSeconds;
  flight.turnRate = MathUtils.damp(flight.turnRate, move.turnRate, quickness, elapsedSeconds);
  flight.climbAngle = MathUtils.damp(flight.climbAngle, move.climbAngle, quickness, elapsedSeconds);
  // Speed changes more slowly than direction, because a bird has weight.
  flight.speed = MathUtils.damp(flight.speed, move.speed, 1.2, elapsedSeconds);
  flight.heading = (flight.heading + flight.turnRate * elapsedSeconds) % (Math.PI * 2);

  const velocity = velocityOf(flight);
  const acceleration = velocity.clone().sub(velocityBefore).divideScalar(elapsedSeconds);
  return { velocity, acceleration };
}
