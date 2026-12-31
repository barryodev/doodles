import { MathUtils, PerspectiveCamera, Vector3 } from "three";

const VIEW_ANGLE_DEGREES = 32;
const ORBIT_SECONDS = 38;
// The camera follows a smoothed copy of the bird's movement, so sudden moves are seen from outside instead of cancelled out.
const FOLLOW_SECONDS = 0.7;
// How far the bird slides across the picture for each metre per second it changes by.
const SLIDE_SECONDS = 0.014;
const LONGEST_SLIDE = 0.13;

/** A camera that flies along with a bird at the middle of the scene, slowly circling it. */
export class FollowingCamera {
  readonly camera = new PerspectiveCamera(VIEW_ANGLE_DEGREES, 1, 0.05, 500);
  private readonly smoothVelocity = new Vector3(0, 0, 10);
  private seconds = 0;

  /** viewSize is the width and height that must fit in the picture, in metres. */
  constructor(private readonly viewSize: number) {}

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** velocity is the bird's, in metres per second. */
  follow(velocity: Vector3, elapsedSeconds: number): void {
    this.seconds += elapsedSeconds;
    const followShare = 1 - Math.exp(-elapsedSeconds / FOLLOW_SECONDS);
    this.smoothVelocity.lerp(velocity, followShare);

    const heading = Math.atan2(this.smoothVelocity.x, this.smoothVelocity.z);
    const orbit = (this.seconds / ORBIT_SECONDS) * Math.PI * 2;
    // Starts beside and a little behind the bird.
    const angle = heading + MathUtils.degToRad(125) + orbit;
    const tilt = MathUtils.degToRad(12 + 20 * Math.sin(orbit * 1.7));

    const halfViewAngle = MathUtils.degToRad(VIEW_ANGLE_DEGREES / 2);
    // An upright screen is narrow, so step back until everything fits across it.
    const narrowness = Math.min(1, this.camera.aspect);
    const distance = this.viewSize / 2 / Math.tan(halfViewAngle) / narrowness;
    const away = new Vector3(
      Math.sin(angle) * Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(angle) * Math.cos(tilt),
    ).multiplyScalar(distance);

    const slide = velocity.clone().sub(this.smoothVelocity).multiplyScalar(SLIDE_SECONDS).clampLength(0, LONGEST_SLIDE);
    const lookingAt = slide.multiplyScalar(-1);
    this.camera.position.copy(lookingAt).add(away);
    this.camera.lookAt(lookingAt);
  }
}
