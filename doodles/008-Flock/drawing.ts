import { seededRandom } from "../shared/random";
import type { Look } from "./look";
import { FlockScene } from "./scene";

// After a pause, such as a hidden tab, carry on from here instead of jumping ahead.
const LONGEST_FRAME_SECONDS = 0.05;

/** Adds a canvas to the window element and flies the flock there, forever. The same seed always flies the same way. */
export function startDrawing(windowElement: HTMLElement, look: Look, seed: number): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const scene = new FlockScene(canvas, look, seededRandom(seed));
  scene.resize(windowElement.clientWidth, windowElement.clientHeight);

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = windowElement;
    // A hidden or collapsed window has no size to fit the picture to.
    if (clientWidth > 0 && clientHeight > 0) {
      scene.resize(clientWidth, clientHeight);
      // Resizing wipes the canvas, so draw straight away to avoid a flash.
      scene.show();
    }
  }).observe(windowElement);

  let previousTime = performance.now();

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    if (elapsedSeconds > 0) {
      scene.advance(elapsedSeconds);
    }
    scene.show();
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
