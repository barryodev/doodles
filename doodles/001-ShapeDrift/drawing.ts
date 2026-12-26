import type { Look } from "./look";
import { morphOutline } from "./outlines";
import { shapeRadius, startTrail, stepTrail, type Area, type Trail } from "./trail";

// After a pause, such as a hidden tab, carry on from here instead of racing to catch up.
const LONGEST_FRAME_SECONDS = 0.1;

/** Draws the trail's newest shape on top of everything already there. */
function drawShape(context: CanvasRenderingContext2D, trail: Trail, area: Area): void {
  const radius = shapeRadius(trail, area);
  const outline = morphOutline(trail.startOutline, trail.targetOutline, trail.morphProgress);

  context.save();
  context.translate(trail.x, trail.y);
  context.rotate(trail.angle);
  context.beginPath();
  for (const point of outline) {
    context.lineTo(point.x * radius, point.y * radius);
  }
  context.closePath();
  context.restore();

  // Unlike HSL, OKLCH keeps every hue about equally bright.
  context.fillStyle = `oklch(0.75 0.15 ${trail.hue})`;
  context.strokeStyle = `oklch(0.5 0.13 ${trail.hue})`;
  context.lineWidth = 1;
  context.fill();
  context.stroke();
}

/**
 * Makes the canvas at least as large as the area, keeping the drawing.
 *
 * It never shrinks. Phones resize the page whenever the address bar hides, and
 * turning a phone round and back would otherwise crop the drawing.
 */
function growCanvas(canvas: HTMLCanvasElement, area: Area, pixelRatio: number): void {
  const width = Math.max(canvas.width, Math.ceil(area.width * pixelRatio));
  const height = Math.max(canvas.height, Math.ceil(area.height * pixelRatio));
  if (width === canvas.width && height === canvas.height) {
    return;
  }

  const context = canvas.getContext("2d")!;
  const hasDrawing = canvas.width > 0 && canvas.height > 0;
  const savedDrawing = hasDrawing ? context.getImageData(0, 0, canvas.width, canvas.height) : null;

  // Setting a canvas's size wipes it and resets its scale.
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width / pixelRatio}px`;
  canvas.style.height = `${height / pixelRatio}px`;
  if (savedDrawing !== null) {
    context.putImageData(savedDrawing, 0, 0);
  }
  context.scale(pixelRatio, pixelRatio);
}

/** Adds a canvas to the paper element and draws the trail on it forever. */
export function startDrawing(paper: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  canvas.width = 0;
  canvas.height = 0;
  paper.append(canvas);

  const context = canvas.getContext("2d")!;
  const pixelRatio = window.devicePixelRatio;
  const measurePaper = (): Area => ({ width: paper.clientWidth, height: paper.clientHeight });

  let area = measurePaper();
  growCanvas(canvas, area, pixelRatio);
  new ResizeObserver(() => {
    area = measurePaper();
    growCanvas(canvas, area, pixelRatio);
  }).observe(paper);

  let trail = startTrail(area);
  drawShape(context, trail, area);

  let previousTime = performance.now();
  let distanceDue = 0;

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    distanceDue += Math.max(0, elapsedSeconds) * look.speed;

    while (distanceDue >= look.spacing) {
      distanceDue -= look.spacing;
      trail = stepTrail(trail, area, look);
      drawShape(context, trail, area);
    }
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
