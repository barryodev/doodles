import type { Look } from "./look";
import { columnAt } from "./pool";
import { createWeather, resizeWeather, stepWeather, type Area, type Weather } from "./rain";

// The scene moves in steps of a fixed length, so it behaves the same on every screen.
const STEP_SECONDS = 1 / 60;
// After a pause, such as a hidden tab, carry on from here instead of racing to catch up.
const LONGEST_FRAME_SECONDS = 0.1;

/** Draws the water behind the pooled pixels, as a row of blocks, one for each column. */
function drawWater(context: CanvasRenderingContext2D, weather: Weather, look: Look): void {
  const { area, pool } = weather;
  context.fillStyle = `oklch(${0.72 * look.brightness} 0.08 215 / 0.75)`;
  context.beginPath();
  pool.heights.forEach((height, column) => {
    context.rect(column * pool.columnWidth, area.height - height, pool.columnWidth, height);
  });
  context.fill();
}

function drawPooledPixels(context: CanvasRenderingContext2D, weather: Weather): void {
  const { area, pool } = weather;
  for (const pixel of weather.pooledPixels) {
    const waterHeight = pool.heights[columnAt(pool, pixel.x)]!;
    // In water shallower than itself, a pixel sits on the floor.
    const heightAboveFloor = pixel.level * Math.max(0, waterHeight - pixel.height);
    const top = area.height - heightAboveFloor - pixel.height;
    context.fillStyle = pixel.colour;
    context.fillRect(pixel.x - pixel.width / 2, top, pixel.width, pixel.height);
  }
}

function drawFallingPixels(context: CanvasRenderingContext2D, weather: Weather): void {
  for (const pixel of weather.fallingPixels) {
    context.fillStyle = pixel.colour;
    context.fillRect(pixel.x - pixel.width / 2, pixel.y - pixel.height / 2, pixel.width, pixel.height);
  }
}

function drawWeather(context: CanvasRenderingContext2D, weather: Weather, look: Look): void {
  context.clearRect(0, 0, weather.area.width, weather.area.height);
  drawWater(context, weather, look);
  drawPooledPixels(context, weather);
  drawFallingPixels(context, weather);
}

/** Matches the canvas to the area, at the screen's full sharpness. This also wipes it. */
function fitCanvas(canvas: HTMLCanvasElement, area: Area): void {
  const pixelRatio = window.devicePixelRatio;
  canvas.width = Math.round(area.width * pixelRatio);
  canvas.height = Math.round(area.height * pixelRatio);
  canvas.getContext("2d")!.scale(pixelRatio, pixelRatio);
}

/** Adds a canvas to the window element and makes it rain there forever. */
export function startDrawing(windowElement: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const context = canvas.getContext("2d")!;
  const measureWindow = (): Area => ({ width: windowElement.clientWidth, height: windowElement.clientHeight });

  const weather = createWeather(measureWindow(), look);
  fitCanvas(canvas, weather.area);
  new ResizeObserver(() => {
    const area = measureWindow();
    // A hidden or collapsed window has no size to fit the rain to.
    if (area.width === 0 || area.height === 0) {
      return;
    }
    resizeWeather(weather, area, look);
    fitCanvas(canvas, area);
    drawWeather(context, weather, look);
  }).observe(windowElement);

  let previousTime = performance.now();
  let secondsDue = 0;

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    secondsDue += Math.max(0, elapsedSeconds);

    while (secondsDue >= STEP_SECONDS) {
      secondsDue -= STEP_SECONDS;
      stepWeather(weather, look, STEP_SECONDS);
    }
    drawWeather(context, weather, look);
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
