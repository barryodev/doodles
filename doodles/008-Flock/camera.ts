import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { aimShare, openingWidth, pullBackProgress, type Opening } from "./opening";

// Where the watcher stands, from the middle of the flock's home: a long way off, and far below.
export const WATCHER_PLACE = new Vector3(0, -34, 72);
// How much of the picture's width a flock of typical size fills.
const FLOCK_SHARE_OF_WIDTH = 0.55;
// Upright screens are narrow, so the flock fills more of them. Its longest shapes may poke out at the sides.
const FLOCK_SHARE_OF_UPRIGHT_WIDTH = 0.85;
// How much of the picture's width one bird's open wings fill at the start.
const BIRD_SHARE_OF_WIDTH = 0.33;
const BIRD_SHARE_OF_UPRIGHT_WIDTH = 0.5;
// The watcher turns to follow the flock, but a little late, so the flock is seen to move.
const FOLLOW_SECONDS = 0.8;

/** Someone standing still on the ground, who starts by watching one bird through a long lens, and then the whole flock. */
export class WatchingCamera {
  readonly camera = new PerspectiveCamera(30, 1, 10, 500);
  private readonly followedMiddle = new Vector3();
  private readonly lookingAt = new Vector3();
  private aspect = 1;
  private secondsShown = 0;

  /** flockLength is the flock's typical length, and wingspan is one bird's as drawn. Both are in metres. */
  constructor(
    private readonly flockLength: number,
    private readonly wingspan: number,
    private readonly opening: Opening,
  ) {
    this.camera.position.copy(WATCHER_PLACE);
  }

  /** aspect is the picture's width divided by its height. */
  setAspect(aspect: number): void {
    this.aspect = aspect;
    this.showWidth(this.widthNow());
  }

  /** Watches for a short time longer. birdPlace is the bird seen at the start. Both places are in metres. */
  follow(birdPlace: Vector3, flockMiddle: Vector3, elapsedSeconds: number): void {
    this.secondsShown += elapsedSeconds;
    const followShare = 1 - Math.exp(-elapsedSeconds / FOLLOW_SECONDS);
    this.followedMiddle.lerp(flockMiddle, followShare);

    const width = this.widthNow();
    const share = aimShare(this.closeWidth(), this.fullWidth(), width);
    this.lookingAt.lerpVectors(birdPlace, this.followedMiddle, share);
    this.showWidth(width);
    this.camera.lookAt(this.lookingAt);
  }

  private isUpright(): boolean {
    return this.aspect < 1;
  }

  /** The width of the view that is filled by one bird, in metres. */
  private closeWidth(): number {
    const shareOfWidth = this.isUpright() ? BIRD_SHARE_OF_UPRIGHT_WIDTH : BIRD_SHARE_OF_WIDTH;
    return this.wingspan / shareOfWidth;
  }

  /** The width of the view that fits the whole flock, in metres. */
  private fullWidth(): number {
    const shareOfWidth = this.isUpright() ? FLOCK_SHARE_OF_UPRIGHT_WIDTH : FLOCK_SHARE_OF_WIDTH;
    return this.flockLength / shareOfWidth;
  }

  private widthNow(): number {
    const progress = pullBackProgress(this.opening, this.secondsShown);
    return openingWidth(this.closeWidth(), this.fullWidth(), progress);
  }

  /** Zooms so that the picture is this many metres wide, at the distance of the flock's home. */
  private showWidth(width: number): void {
    const heightSeen = width / this.aspect;
    this.camera.aspect = this.aspect;
    this.camera.fov = MathUtils.radToDeg(2 * Math.atan(heightSeen / 2 / WATCHER_PLACE.length()));
    this.camera.updateProjectionMatrix();
  }
}
