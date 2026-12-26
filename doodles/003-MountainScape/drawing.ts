import type { Look } from "./look";
import { blend, heightOfWaves, type Ridge } from "./ridges";
import { createScene, type Scene } from "./scene";
import { ridgeColour } from "./sunsets";
import { easeInOut, progressOf } from "./timeline";

/** The visible drawing area, in CSS pixels. */
interface Area {
  width: number;
  height: number;
}

/**
 * A ridge turned into shapes for one size of screen.
 *
 * line: the pencil line.
 * lineLength: at least the length of that line, in pixels.
 * body: the line, closed off below the bottom of the screen, ready to fill.
 */
interface RidgeShape {
  ridge: Ridge;
  colour: string;
  line: Path2D;
  lineLength: number;
  body: Path2D;
}

/** The sun's centre and radius, in pixels. */
interface SunShape {
  x: number;
  y: number;
  radius: number;
}

/** A scene fitted to one size of screen. */
interface SceneShapes {
  area: Area;
  scene: Scene;
  ridges: RidgeShape[];
  sun: SunShape;
}

// After a pause, such as a hidden tab, carry on from here instead of jumping ahead.
const LONGEST_FRAME_SECONDS = 0.1;
// Lines and fills run this far past the screen, so their ends are never seen.
const MARGIN = 20;
// The gap between points along the edge of the poured paint, in pixels.
const PAINT_EDGE_STEP = 4;
// How far the fastest drips run ahead: 0.45 means 45% faster than the slowest paint.
const DRIP_LEAD = 0.45;
// The widest screen shows this many scene units, which is as far as the ridges reach.
const MOST_UNITS_ACROSS = 2.9;
// The sun's centre sits this far above the furthest ridge, as a fraction of its radius.
const SUN_LIFT = 0.35;
// The sunset is stretched sideways, so its bands lie flatter than circles.
const SKY_STRETCH = 1.5;

/** The length of one scene unit in pixels: the side of a square with the screen's area. */
function pixelsPerUnit(area: Area): number {
  return Math.max(Math.sqrt(area.width * area.height), area.width / MOST_UNITS_ACROSS);
}

/** The height of the ground at x, in pixels from the top of the screen. The trees aren't counted. */
function groundY(ridge: Ridge, x: number, area: Area): number {
  const unit = pixelsPerUnit(area);
  const across = (x - area.width / 2) / unit;
  return ridge.baseline * area.height - heightOfWaves(ridge.hills, across) * unit;
}

function fitRidge(ridge: Ridge, scene: Scene, area: Area): RidgeShape {
  const unit = pixelsPerUnit(area);
  const line = new Path2D();
  let lineLength = 0;
  let previous: { x: number; y: number } | null = null;
  let firstX = 0;

  for (const point of ridge.outline) {
    const x = area.width / 2 + point.across * unit;
    const y = ridge.baseline * area.height - point.up * unit;
    if (x < -MARGIN || x > area.width + MARGIN) {
      continue;
    }
    if (previous === null) {
      line.moveTo(x, y);
      firstX = x;
    } else {
      line.lineTo(x, y);
      lineLength += Math.hypot(x - previous.x, y - previous.y);
    }
    previous = { x, y };
  }

  const lastX = previous?.x ?? area.width;
  const bottom = area.height + MARGIN;
  const body = new Path2D(line);
  body.lineTo(lastX, bottom);
  body.lineTo(firstX, bottom);
  body.closePath();
  return { ridge, colour: ridgeColour(ridge.nearness, scene.greenHue, scene.sunset.haze), line, lineLength, body };
}

function fitScene(scene: Scene, area: Area, look: Look): SceneShapes {
  const sunX = scene.sunAcross * area.width;
  const sunRadius = look.sunRadius * pixelsPerUnit(area);
  const horizon = groundY(scene.ridges[0]!, sunX, area);
  return {
    area,
    scene,
    ridges: scene.ridges.map((ridge) => fitRidge(ridge, scene, area)),
    sun: { x: sunX, y: horizon - sunRadius * SUN_LIFT, radius: sunRadius },
  };
}

/** Everything above the edge of the paint, when the pour is this far along from 0 to 1. */
function pouredArea(ridge: Ridge, shapes: SceneShapes, pourProgress: number): Path2D {
  const { area, scene } = shapes;
  const unit = pixelsPerUnit(area);
  const poured = new Path2D();
  poured.moveTo(-MARGIN, -MARGIN);
  for (let x = -MARGIN; x <= area.width + MARGIN; x += PAINT_EDGE_STEP) {
    const treeTops = groundY(ridge, x, area) - ridge.tallestTree * unit;
    // The waves run from -1 to 1, and each ridge drips in different places.
    const dripSpeed = (1 + heightOfWaves(scene.drips, x / unit + ridge.nearness * 7)) / 2;
    const distance = Math.min(1, pourProgress * (1 + DRIP_LEAD * dripSpeed));
    poured.lineTo(x, blend(treeTops, area.height + MARGIN, distance));
  }
  poured.lineTo(area.width + MARGIN + PAINT_EDGE_STEP, -MARGIN);
  poured.closePath();
  return poured;
}

function drawRidge(
  context: CanvasRenderingContext2D,
  shapes: SceneShapes,
  shape: RidgeShape,
  lineProgress: number,
  pourProgress: number,
): void {
  if (lineProgress === 0) {
    return;
  }
  context.save();
  context.strokeStyle = shape.colour;
  context.fillStyle = shape.colour;

  if (pourProgress === 1) {
    context.fill(shape.body);
  } else if (pourProgress > 0) {
    context.save();
    context.clip(pouredArea(shape.ridge, shapes, pourProgress));
    context.fill(shape.body);
    context.restore();
  }

  // One dash as long as the part drawn so far, then a gap longer than the rest of the line.
  if (lineProgress < 1) {
    context.setLineDash([shape.lineLength * lineProgress, shape.lineLength + MARGIN]);
  }
  context.stroke(shape.line);
  context.restore();
}

/** Draws the sunset, spread this far from the sun, from 0 to 1. The rest of the sky stays grey. */
function drawSky(context: CanvasRenderingContext2D, shapes: SceneShapes, look: Look, spread: number): void {
  if (spread === 0) {
    return;
  }
  const { area, sun, scene } = shapes;
  const furthestX = Math.max(sun.x, area.width - sun.x) / SKY_STRETCH;
  const furthestCorner = Math.hypot(furthestX, sun.y);

  const sky = context.createRadialGradient(0, 0, sun.radius * 0.8, 0, 0, furthestCorner);
  scene.sunset.sky.forEach((colour, colourNumber) => {
    sky.addColorStop(colourNumber / (scene.sunset.sky.length - 1), colour);
  });

  context.save();
  context.translate(sun.x, sun.y);
  context.scale(SKY_STRETCH, 1);
  const paintAll = (): void => {
    context.fillRect(-sun.x / SKY_STRETCH, -sun.y, area.width / SKY_STRETCH, area.height);
  };
  context.fillStyle = sky;
  paintAll();

  if (spread < 1) {
    // Cover what the sunset hasn't reached yet, with a soft edge.
    const softEdge = furthestCorner * 0.35;
    const reach = spread * (furthestCorner + softEdge);
    const cover = context.createRadialGradient(0, 0, Math.max(0, reach - softEdge), 0, 0, reach);
    // Two more hex digits set the opacity. The keyword "transparent" is see-through black, which looks dirty here.
    cover.addColorStop(0, `${look.grey}00`);
    cover.addColorStop(1, look.grey);
    context.fillStyle = cover;
    paintAll();
  }
  context.restore();
}

/** Draws the sun like the hills: first its outline, from left to right, then the colour from the top down. */
function drawSun(
  context: CanvasRenderingContext2D,
  shapes: SceneShapes,
  lineProgress: number,
  pourProgress: number,
): void {
  if (lineProgress === 0) {
    return;
  }
  const { sun, scene } = shapes;
  context.save();
  context.fillStyle = scene.sunset.sun;
  context.strokeStyle = scene.sunset.sun;

  // Angles run clockwise from the right. Start and end just behind the ridge.
  const startAngle = Math.PI * 0.8;
  const fullTurn = Math.PI * 1.4;
  context.beginPath();
  context.arc(sun.x, sun.y, sun.radius, startAngle, startAngle + fullTurn * lineProgress);
  context.stroke();

  if (pourProgress > 0) {
    const size = sun.radius * 2;
    context.beginPath();
    context.rect(sun.x - sun.radius, sun.y - sun.radius, size, size * pourProgress);
    context.clip();
    context.beginPath();
    context.arc(sun.x, sun.y, sun.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** Fades the finished picture, first to black and white and then to plain grey. Both run from 0 to 1. */
function fadeScene(
  context: CanvasRenderingContext2D,
  area: Area,
  look: Look,
  drainProgress: number,
  greyProgress: number,
): void {
  context.save();
  context.fillStyle = look.grey;
  if (drainProgress > 0) {
    // This mode keeps the light and dark of the picture, and takes only its colourfulness from the grey.
    context.globalCompositeOperation = "saturation";
    context.globalAlpha = drainProgress;
    context.fillRect(0, 0, area.width, area.height);
  }
  if (greyProgress > 0) {
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = greyProgress;
    context.fillRect(0, 0, area.width, area.height);
  }
  context.restore();
}

/** Draws the whole scene as it is this many seconds after it started. */
function drawScene(context: CanvasRenderingContext2D, shapes: SceneShapes, look: Look, seconds: number): void {
  const { area, scene } = shapes;
  const { timeline } = scene;
  const easedProgress = (stage: { start: number; end: number }): number => easeInOut(progressOf(stage, seconds));

  context.lineWidth = look.pencilWidth;
  context.lineJoin = "round";
  context.fillStyle = look.grey;
  context.fillRect(0, 0, area.width, area.height);

  // Back to front, so everything hides what is behind it.
  drawSky(context, shapes, look, easedProgress(timeline.sky));
  drawSun(context, shapes, easedProgress(timeline.sunLine), easedProgress(timeline.sunPour));
  shapes.ridges.forEach((shape, ridgeNumber) => {
    const lineProgress = easedProgress(timeline.lines[ridgeNumber]!);
    const pourProgress = easedProgress(timeline.pours[ridgeNumber]!);
    drawRidge(context, shapes, shape, lineProgress, pourProgress);
  });
  fadeScene(context, area, look, easedProgress(timeline.drain), easedProgress(timeline.grey));
}

/** Matches the canvas to the area, at the screen's full sharpness. This also wipes it. */
function fitCanvas(canvas: HTMLCanvasElement, area: Area): void {
  const pixelRatio = window.devicePixelRatio;
  canvas.width = Math.round(area.width * pixelRatio);
  canvas.height = Math.round(area.height * pixelRatio);
  canvas.getContext("2d")!.scale(pixelRatio, pixelRatio);
}

/** Adds a canvas to the window element and draws one random scene after another there, forever. */
export function startDrawing(windowElement: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const context = canvas.getContext("2d")!;
  const measureWindow = (): Area => ({ width: windowElement.clientWidth, height: windowElement.clientHeight });

  let shapes = fitScene(createScene(look, null), measureWindow(), look);
  let sceneSeconds = 0;
  fitCanvas(canvas, shapes.area);

  new ResizeObserver(() => {
    const area = measureWindow();
    // A hidden or collapsed window has no size to fit the scene to.
    if (area.width === 0 || area.height === 0) {
      return;
    }
    shapes = fitScene(shapes.scene, area, look);
    fitCanvas(canvas, area);
    drawScene(context, shapes, look, sceneSeconds);
  }).observe(windowElement);

  let previousTime = performance.now();

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    sceneSeconds += Math.max(0, elapsedSeconds);

    if (sceneSeconds >= shapes.scene.timeline.grey.end) {
      shapes = fitScene(createScene(look, shapes.scene.sunset), shapes.area, look);
      sceneSeconds = 0;
    }
    drawScene(context, shapes, look, sceneSeconds);
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
