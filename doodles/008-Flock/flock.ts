import { MathUtils, Vector3 } from "three";
import { randomBetween, type Random } from "../shared/random";
import { isResting } from "../shared/starling/pose";
import { addManoeuvrePush, rockingLean, shouldCopy, type Manoeuvre, type Performance } from "./manoeuvre";
import { findWatchedBirds, WATCHED_BIRDS } from "./neighbours";

/** One bird. place is in metres, velocity in metres per second, and acceleration in metres per second, per second. */
export interface FlockBird {
  place: Vector3;
  velocity: Vector3;
  acceleration: Vector3;
  performance: Performance;
  /** How far it leans over, in radians. Positive leans to its left. */
  bank: number;
  /** Where its wings are in their beat, in radians. */
  wingPhase: number;
  /** 0 holds the wings still, and 1 is the biggest wingbeat. */
  flapStrength: number;
  flightSeconds: number;
}

// The flock's home is a circle of air, sized to suit the flock. The birds may leave it, but are pulled back.
const HOME_RADIUS_IN_FLOCK_LENGTHS = 0.45;
const HOME_PULL = 0.12;
const HEIGHT_PULL = 0.18;

// Metres per second, for a flock of 2,000. Smaller flocks fly slower, or their turns would be too wide to look right.
const BIG_FLOCK_SPEED = 7;
const BIG_FLOCK_BIRDS = 2000;
const SPEED_CORRECTION = 1.2;
const HARDEST_PUSH = 14;
const STEEPEST_CLIMB = 0.6;

// The gap birds like to keep, in metres. A slow wave of tighter and looser gaps runs through the flock.
const USUAL_GAP = 1.1;
const GAP_VARIATION = 0.32;
const GAP_WAVE_LENGTH_SHARE = 1.3;
const GAP_WAVE_SECONDS = 9;

const KEEP_APART = 28;
const STAY_TOGETHER = 0.8;
const MATCH_DIRECTION = 2.4;
// Pulls stragglers in, so that the flock never breaks up for good.
const REJOIN = 0.8;
// Left alone, the flock slowly tangles and breaks up. So every so often it gathers into one simple blob, and starts afresh.
const SECONDS_BETWEEN_GATHERINGS = 44;
const GATHERING_SECONDS = 9;
const GATHERING_PULL = 0.6;
const GATHERING_MATCH_DIRECTION = 1.6;
// Birds further from the middle than this are pulled in while gathering.
const BLOB_RADIUS_IN_FLOCK_LENGTHS = 0.34;
// Real flocks are thin from top to bottom, and wide the other two ways.
const FLATTEN = 0.25;

// Each bird looks for its nearest birds only once in this many frames. That is still quicker than a real one's reactions.
const FRAMES_BETWEEN_LOOKS = 6;

const GRAVITY = 9.81;
const STEEPEST_BANK = MathUtils.degToRad(75);
const BANK_EASE_SECONDS = 0.09;
const FLAP_EASE_SECONDS = 0.1;
const STEADY_FLAP = 0.6;

const pushApart = new Vector3();
const middleOfWatched = new Vector3();
const velocityOfWatched = new Vector3();
const towardsOther = new Vector3();

/** About how long a flock is, in metres. It grows with the cube root of the bird count, because it fills a space. */
export function typicalFlockLength(birdCount: number): number {
  return 2.1 * Math.cbrt(birdCount);
}

/** How fast the birds like to fly, in metres per second. */
function cruiseSpeedFor(birdCount: number): number {
  const sizeShare = typicalFlockLength(birdCount) / typicalFlockLength(BIG_FLOCK_BIRDS);
  return BIG_FLOCK_SPEED * Math.sqrt(sizeShare);
}

/** How strongly the flock is gathering, from 0 to 1. It gathers at the end of every round, building up and easing off. */
export function gatheringStrength(secondsFlown: number): number {
  const secondsIntoRound = secondsFlown % SECONDS_BETWEEN_GATHERINGS;
  const secondsGathering = secondsIntoRound - (SECONDS_BETWEEN_GATHERINGS - GATHERING_SECONDS);
  if (secondsGathering <= 0) {
    return 0;
  }
  const buildingUp = MathUtils.smoothstep(secondsGathering, 0, 2);
  const easingOff = 1 - MathUtils.smoothstep(secondsGathering, GATHERING_SECONDS - 1, GATHERING_SECONDS);
  return buildingUp * easingOff;
}

/** A flock of starlings that flies by itself around a home in the air, centred on (0, 0, 0). */
export class Flock {
  readonly birds: FlockBird[] = [];
  readonly middle = new Vector3();
  /** The average of every bird's velocity, in metres per second. */
  private readonly averageVelocity = new Vector3();
  /** x, y and z for each bird in turn, in metres, ready for the graphics card. */
  readonly places: Float32Array;
  private readonly watched: Uint16Array;
  private readonly length: number;
  private readonly homeRadius: number;
  private readonly cruiseSpeed: number;
  private readonly gapWaveDirection = new Vector3(1, 0.3, 0).normalize();
  private framesFlown = 0;
  private secondsFlown = 0;
  // The first turn waits until the opening is about to pull back from its bird, so that the reveal is dramatic.
  private secondsToNextTurn = 5.5;
  private secondsToNextRock = 8;
  private manoeuvresStarted = 0;

  constructor(
    birdCount: number,
    private readonly beatsPerSecond: number,
    private readonly random: Random,
  ) {
    this.length = typicalFlockLength(birdCount);
    this.homeRadius = this.length * HOME_RADIUS_IN_FLOCK_LENGTHS;
    this.cruiseSpeed = cruiseSpeedFor(birdCount);
    this.places = new Float32Array(birdCount * 3);
    this.watched = new Uint16Array(birdCount * WATCHED_BIRDS);
    for (let birdNumber = 0; birdNumber < birdCount; birdNumber++) {
      this.birds.push(this.createBird());
    }
    this.recordPlaces();
    for (let birdNumber = 0; birdNumber < birdCount; birdNumber++) {
      findWatchedBirds(birdNumber, this.places, this.watched);
    }
  }

  /** Flies every bird on by a short time, which must be more than 0. */
  advance(elapsedSeconds: number): void {
    this.secondsFlown += elapsedSeconds;
    this.lookAround();
    this.startManoeuvres(elapsedSeconds);
    const gathering = gatheringStrength(this.secondsFlown);
    this.birds.forEach((bird, birdNumber) => {
      this.copyManoeuvres(bird, birdNumber, elapsedSeconds);
      this.steer(bird, birdNumber, gathering);
    });
    for (const bird of this.birds) {
      this.move(bird, elapsedSeconds);
    }
    this.recordPlaces();
  }

  /** Starts a manoeuvre with one bird, for the others to copy. */
  startManoeuvre(bird: FlockBird, manoeuvre: Omit<Manoeuvre, "number">): void {
    this.manoeuvresStarted++;
    bird.performance = { current: { number: this.manoeuvresStarted, ...manoeuvre }, secondsIn: 0 };
  }

  private createBird(): FlockBird {
    const random = this.random;
    // A flat, oval cloud, denser in the middle.
    const direction = new Vector3(randomBetween(random, -1, 1), randomBetween(random, -1, 1), randomBetween(random, -1, 1));
    direction.setLength(Math.cbrt(random()) * this.length * 0.5);
    const place = new Vector3(direction.x, direction.y * 0.3, direction.z * 0.6);
    return {
      place,
      velocity: new Vector3(this.cruiseSpeed, 0, 0),
      acceleration: new Vector3(),
      performance: { current: null, secondsIn: 0 },
      bank: 0,
      wingPhase: randomBetween(random, 0, Math.PI * 2),
      flapStrength: STEADY_FLAP,
      flightSeconds: randomBetween(random, 0, 10),
    };
  }

  private recordPlaces(): void {
    this.middle.set(0, 0, 0);
    this.averageVelocity.set(0, 0, 0);
    this.birds.forEach((bird, birdNumber) => {
      bird.place.toArray(this.places, birdNumber * 3);
      this.middle.add(bird.place);
      this.averageVelocity.add(bird.velocity);
    });
    this.middle.divideScalar(this.birds.length);
    this.averageVelocity.divideScalar(this.birds.length);
  }

  private lookAround(): void {
    const firstToLook = this.framesFlown % FRAMES_BETWEEN_LOOKS;
    for (let birdNumber = firstToLook; birdNumber < this.birds.length; birdNumber += FRAMES_BETWEEN_LOOKS) {
      findWatchedBirds(birdNumber, this.places, this.watched);
    }
    this.framesFlown++;
  }

  /** Lets a bird at the edge start a turn or a rock every few seconds. */
  private startManoeuvres(elapsedSeconds: number): void {
    // A new turn would pull the flock apart while it is gathering.
    if (gatheringStrength(this.secondsFlown) > 0) {
      return;
    }
    this.secondsToNextTurn -= elapsedSeconds;
    this.secondsToNextRock -= elapsedSeconds;
    if (this.secondsToNextTurn <= 0) {
      const starter = this.birdAtEdge();
      this.startManoeuvre(starter, this.chooseTurn(starter));
      this.secondsToNextTurn = randomBetween(this.random, 2.2, 5);
    } else if (this.secondsToNextRock <= 0) {
      this.startManoeuvre(this.birdAtEdge(), { turnRate: 0, climbRate: 0, rock: 0.9, seconds: 0.7 });
      this.secondsToNextRock = randomBetween(this.random, 4, 9);
    }
  }

  /** The bird furthest out in a random direction. */
  private birdAtEdge(): FlockBird {
    const angle = randomBetween(this.random, 0, Math.PI * 2);
    const outwards = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    let furthestBird = this.birds[0]!;
    for (const bird of this.birds) {
      if (bird.place.dot(outwards) > furthestBird.place.dot(outwards)) {
        furthestBird = bird;
      }
    }
    return furthestBird;
  }

  /** Picks a turn that heads roughly for home if the flock is far out, and goes either way if not. */
  private chooseTurn(starter: FlockBird): Omit<Manoeuvre, "number"> {
    const { velocity } = starter;
    const { middle, random } = this;
    const homeIsLeft = velocity.x * middle.z - velocity.z * middle.x > 0;
    const isFarOut = Math.hypot(middle.x, middle.z) > this.homeRadius * 0.5;
    const turnsLeft = isFarOut ? homeIsLeft : random() < 0.5;
    const turnRate = randomBetween(random, 0.7, 1.5);
    return {
      turnRate: turnsLeft ? turnRate : -turnRate,
      climbRate: randomBetween(random, -5, 5),
      rock: 0,
      seconds: randomBetween(random, 1.4, 3),
    };
  }

  private copyManoeuvres(bird: FlockBird, birdNumber: number, elapsedSeconds: number): void {
    bird.performance.secondsIn += elapsedSeconds;
    for (let rank = 0; rank < WATCHED_BIRDS; rank++) {
      const other = this.birds[this.watched[birdNumber * WATCHED_BIRDS + rank]!]!;
      if (shouldCopy(bird.performance, other.performance)) {
        bird.performance.current = other.performance.current;
        bird.performance.secondsIn = 0;
        return;
      }
    }
  }

  /** The gap a bird wants now, in metres. It depends on where the bird is along the slow wave. */
  private wantedGap(bird: FlockBird): number {
    const along = towardsOther.subVectors(bird.place, this.middle).dot(this.gapWaveDirection);
    const cycles = along / (this.length * GAP_WAVE_LENGTH_SHARE) - this.secondsFlown / GAP_WAVE_SECONDS;
    return USUAL_GAP * (1 + GAP_VARIATION * Math.sin(cycles * Math.PI * 2));
  }

  /** Works out a bird's acceleration from its neighbours, manoeuvre and home. gathering is from gatheringStrength. */
  private steer(bird: FlockBird, birdNumber: number, gathering: number): void {
    const gap = this.wantedGap(bird);
    pushApart.set(0, 0, 0);
    middleOfWatched.set(0, 0, 0);
    velocityOfWatched.set(0, 0, 0);
    for (let rank = 0; rank < WATCHED_BIRDS; rank++) {
      const other = this.birds[this.watched[birdNumber * WATCHED_BIRDS + rank]!]!;
      middleOfWatched.add(other.place);
      velocityOfWatched.add(other.velocity);
      towardsOther.subVectors(other.place, bird.place);
      const distance = Math.max(towardsOther.length(), 0.01);
      if (distance < gap) {
        pushApart.addScaledVector(towardsOther, -(1 - distance / gap) / distance);
      }
    }
    middleOfWatched.divideScalar(WATCHED_BIRDS);
    velocityOfWatched.divideScalar(WATCHED_BIRDS);

    const { acceleration, place, velocity } = bird;
    acceleration.set(0, 0, 0);
    acceleration.addScaledVector(pushApart, KEEP_APART / WATCHED_BIRDS);
    acceleration.addScaledVector(middleOfWatched.sub(place), STAY_TOGETHER);
    acceleration.addScaledVector(velocityOfWatched.sub(velocity), MATCH_DIRECTION);
    this.addPullToFlock(bird);
    this.addGathering(bird, gathering);
    addManoeuvrePush(bird.performance, velocity, acceleration);
    this.addPullHome(bird);

    const speed = velocity.length();
    acceleration.addScaledVector(velocity, (SPEED_CORRECTION * (this.cruiseSpeed - speed)) / speed);
    acceleration.clampLength(0, HARDEST_PUSH);
  }

  private addPullToFlock(bird: FlockBird): void {
    towardsOther.subVectors(this.middle, bird.place);
    bird.acceleration.y += towardsOther.y * FLATTEN;
    const distance = towardsOther.length();
    const strayed = Math.max(0, distance - this.length * 0.4);
    if (strayed > 0) {
      bird.acceleration.addScaledVector(towardsOther, (REJOIN * strayed) / distance);
    }
  }

  /** Draws a bird into the blob, and turns it to fly the same way as the whole flock. */
  private addGathering(bird: FlockBird, gathering: number): void {
    if (gathering === 0) {
      return;
    }
    const { acceleration, place, velocity } = bird;
    towardsOther.subVectors(this.middle, place);
    const distance = towardsOther.length();
    const strayed = Math.max(0, distance - this.length * BLOB_RADIUS_IN_FLOCK_LENGTHS);
    if (strayed > 0) {
      acceleration.addScaledVector(towardsOther, (gathering * GATHERING_PULL * strayed) / distance);
    }
    acceleration.addScaledVector(this.averageVelocity, gathering * GATHERING_MATCH_DIRECTION);
    acceleration.addScaledVector(velocity, -gathering * GATHERING_MATCH_DIRECTION);
  }

  private addPullHome(bird: FlockBird): void {
    const { acceleration, place } = bird;
    const distance = Math.hypot(place.x, place.z);
    const strayed = Math.max(0, distance - this.homeRadius);
    if (strayed > 0) {
      acceleration.x -= (place.x / distance) * strayed * HOME_PULL;
      acceleration.z -= (place.z / distance) * strayed * HOME_PULL;
    }
    acceleration.y -= place.y * HEIGHT_PULL;
  }

  private move(bird: FlockBird, elapsedSeconds: number): void {
    const { velocity, acceleration } = bird;
    velocity.addScaledVector(acceleration, elapsedSeconds);
    // A bird flying straight up or down has no left or right, so keep well away from that.
    const steepest = Math.hypot(velocity.x, velocity.z) * STEEPEST_CLIMB;
    velocity.y = MathUtils.clamp(velocity.y, -steepest, steepest);
    bird.place.addScaledVector(velocity, elapsedSeconds);
    this.movePose(bird, elapsedSeconds);
  }

  /** Leans a bird into its turn, and beats its wings. */
  private movePose(bird: FlockBird, elapsedSeconds: number): void {
    const { velocity, acceleration } = bird;
    const levelSpeed = Math.max(Math.hypot(velocity.x, velocity.z), 0.01);
    const sidewaysPush = (acceleration.x * velocity.z - acceleration.z * velocity.x) / levelSpeed;
    const turningLean = Math.atan2(sidewaysPush, GRAVITY);
    const wantedBank = MathUtils.clamp(turningLean + rockingLean(bird.performance), -STEEPEST_BANK, STEEPEST_BANK);
    bird.bank = MathUtils.damp(bird.bank, wantedBank, 1 / BANK_EASE_SECONDS, elapsedSeconds);

    bird.flightSeconds += elapsedSeconds;
    const wantedFlap = isResting(STEADY_FLAP, bird.flightSeconds) ? 0 : STEADY_FLAP;
    bird.flapStrength = MathUtils.damp(bird.flapStrength, wantedFlap, 1 / FLAP_EASE_SECONDS, elapsedSeconds);
    const wingTurn = this.beatsPerSecond * elapsedSeconds * Math.PI * 2;
    bird.wingPhase = (bird.wingPhase + wingTurn) % (Math.PI * 2);
  }
}
