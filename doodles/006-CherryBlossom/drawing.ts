import type { Look } from "./look";
import { BlossomScene } from "./scene";
import { momentAt } from "./timeline";

// After a pause, such as a hidden tab, carry on from here instead of jumping ahead.
const LONGEST_FRAME_SECONDS = 0.1;

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/** Adds a canvas to the window element and grows one random tree after another there, forever. */
export function startDrawing(windowElement: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const scene = new BlossomScene(canvas, look);
  scene.resize(windowElement.clientWidth, windowElement.clientHeight);
  scene.plant(randomSeed());
  let sceneSeconds = 0;

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = windowElement;
    // A hidden or collapsed window has no size to fit the picture to.
    if (clientWidth > 0 && clientHeight > 0) {
      scene.resize(clientWidth, clientHeight);
      // Resizing wipes the canvas, so draw straight away to avoid a flash.
      scene.show(sceneSeconds);
    }
  }).observe(windowElement);

  let previousTime = performance.now();

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    sceneSeconds += Math.max(0, elapsedSeconds);

    if (momentAt(sceneSeconds, look).isOver) {
      scene.plant(randomSeed());
      sceneSeconds = 0;
    }
    scene.show(sceneSeconds);
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
