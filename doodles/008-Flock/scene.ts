import { Scene, Vector3, WebGLRenderer, type Mesh } from "three";
import type { Random } from "../shared/random";
import { createSky } from "../shared/sky";
import { orientationFor, type Pose } from "../shared/starling/pose";
import { Starlings } from "../shared/starling/starlings";
import { WatchingCamera, WATCHER_PLACE } from "./camera";
import { Flock, typicalFlockLength, type FlockBird } from "./flock";
import type { Look } from "./look";
import { chooseFirstBird } from "./opening";

// Low in the sky, as it is at the end of the day.
const SUN_DIRECTION = new Vector3(0.75, 0.45, 0.35);
// Sharper than this can't be seen, and makes phones work much harder.
const SHARPEST_PIXEL_RATIO = 2;
// From wing tip to wing tip, for a life-size starling, in metres.
const WINGSPAN = 0.39;
// The birds start at random places. Flying for a moment before anyone sees them lets them settle into even gaps.
const SETTLING_SECONDS = 1;
const SETTLING_STEP_SECONDS = 1 / 30;

/** How a bird in the flock holds itself. It opens its tail as it leans into a turn. */
function flockPose(bird: FlockBird): Pose {
  const { bank, flapStrength } = bird;
  const tailSpread = Math.min(1, Math.abs(bank));
  return { bank, flapStrength, wingFold: 0, tailSpread };
}

/** The flock in its sky. */
export class FlockScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly watcher: WatchingCamera;
  private readonly flock: Flock;
  /** The bird that the opening starts with. */
  private readonly firstBird: FlockBird;
  private readonly starlings: Starlings;
  private readonly sky: Mesh;

  constructor(canvas: HTMLCanvasElement, look: Look, random: Random) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.watcher = new WatchingCamera(typicalFlockLength(look.birdCount), WINGSPAN * look.birdScale, look.opening);
    this.flock = new Flock(look.birdCount, look.beatsPerSecond, random);
    for (let seconds = 0; seconds < SETTLING_SECONDS; seconds += SETTLING_STEP_SECONDS) {
      this.flock.advance(SETTLING_STEP_SECONDS);
    }
    const places = this.flock.birds.map((bird) => bird.place);
    this.firstBird = this.flock.birds[chooseFirstBird(places, WATCHER_PLACE)]!;
    this.starlings = new Starlings(look.birdCount, look.plumage, SUN_DIRECTION, look.birdScale);
    this.sky = createSky(look);
    this.scene.add(this.sky, this.starlings.mesh);
  }

  /** Fits the picture to a new canvas size, in CSS pixels. */
  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, SHARPEST_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.watcher.setAspect(width / height);
  }

  /** Flies on by a short time, which must be more than 0. */
  advance(elapsedSeconds: number): void {
    this.flock.advance(elapsedSeconds);
    this.flock.birds.forEach((bird, birdNumber) => {
      const orientation = orientationFor(bird.velocity, bird.bank);
      this.starlings.setBird(birdNumber, bird.place, orientation, flockPose(bird), bird.wingPhase);
    });
    this.starlings.finish();
    this.watcher.follow(this.firstBird.place, this.flock.middle, elapsedSeconds);
  }

  /** Draws the scene as it is now. */
  show(): void {
    const { camera } = this.watcher;
    this.sky.position.copy(camera.position);
    this.renderer.render(this.scene, camera);
  }
}
