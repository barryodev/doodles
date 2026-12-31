import { Scene, Vector3, WebGLRenderer } from "three";
import { randomBetween, type Random } from "../shared/random";
import { createSky } from "../shared/sky";
import { advancePose, createPosedBird, orientationFor, type PosedBird } from "../shared/starling/pose";
import { Starlings } from "../shared/starling/starlings";
import { FollowingCamera } from "./camera";
import { advanceFlight, createFlight, type Flight } from "./flight";
import type { Look } from "./look";

// Low in the sky, as it is at the end of the day.
const SUN_DIRECTION = new Vector3(0.75, 0.45, 0.35);
// Sharper than this can't be seen, and makes phones work much harder.
const SHARPEST_PIXEL_RATIO = 2;
// How much room to leave around a single bird, in metres. Its wings are about 0.39 across.
const BIRD_VIEW_SIZE = 0.62;
// The gap between birds in the crowd used for speed tests, in metres.
const CROWD_GAP = 0.45;

/** One bird, with its own flight. spot is where it is shown, which never changes because the camera flies along too. */
interface FlyingBird {
  flight: Flight;
  posed: PosedBird;
  spot: Vector3;
}

/** How many birds are along each edge of a cube-shaped block that has room for all of them. */
function crowdRowLength(birdCount: number): number {
  return Math.ceil(Math.cbrt(birdCount));
}

/** Lines birds up in a block around the middle of the scene. A single bird is exactly in the middle. */
function crowdSpot(birdNumber: number, birdCount: number): Vector3 {
  const rowLength = crowdRowLength(birdCount);
  const column = birdNumber % rowLength;
  const row = Math.floor(birdNumber / rowLength) % rowLength;
  const layer = Math.floor(birdNumber / (rowLength * rowLength));
  const middle = (rowLength - 1) / 2;
  return new Vector3(column - middle, row - middle, layer - middle).multiplyScalar(CROWD_GAP);
}

/** The starling in its sky. birdCount is 1, except when testing how many birds a phone can draw. */
export class StarlingScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly followingCamera: FollowingCamera;
  private readonly birds: FlyingBird[] = [];
  private readonly starlings: Starlings;
  private readonly sky;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly look: Look,
    private readonly random: Random,
    birdCount: number,
  ) {
    const crowdSize = (crowdRowLength(birdCount) - 1) * CROWD_GAP;
    this.followingCamera = new FollowingCamera(BIRD_VIEW_SIZE + 1.4 * crowdSize);
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    for (let birdNumber = 0; birdNumber < birdCount; birdNumber++) {
      this.birds.push({
        flight: createFlight(random),
        posed: createPosedBird(randomBetween(random, 0, 10)),
        spot: crowdSpot(birdNumber, birdCount),
      });
    }
    this.starlings = new Starlings(birdCount, look.plumage, SUN_DIRECTION);
    this.sky = createSky(look);
    this.scene.add(this.sky, this.starlings.mesh);
  }

  /** Fits the picture to a new canvas size, in CSS pixels. */
  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, SHARPEST_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.followingCamera.setAspect(width / height);
  }

  /** Flies on by a short time, which must be more than 0. */
  advance(elapsedSeconds: number): void {
    this.birds.forEach((bird, birdNumber) => {
      const motion = advanceFlight(bird.flight, this.random, elapsedSeconds);
      advancePose(bird.posed, motion, elapsedSeconds, this.look.beatsPerSecond);
      const orientation = orientationFor(motion.velocity, bird.posed.pose.bank);
      this.starlings.setBird(birdNumber, bird.spot, orientation, bird.posed.pose, bird.posed.wingPhase);

      if (birdNumber === 0) {
        this.followingCamera.follow(motion.velocity, elapsedSeconds);
      }
    });
    this.starlings.finish();
  }

  /** Draws the scene as it is now. */
  show(): void {
    const { camera } = this.followingCamera;
    this.sky.position.copy(camera.position);
    this.renderer.render(this.scene, camera);
  }
}
