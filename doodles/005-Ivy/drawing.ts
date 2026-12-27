import type { AnimalKind } from "./animals";
import type { Look } from "./look";
import { Painter } from "./painter";
import { createPattern } from "./pattern";
import { fitPattern, unitFor, type Area, type Print } from "./print";
import { momentAt, type Moment } from "./timeline";

// After a pause, such as a hidden tab, carry on from here instead of jumping ahead.
const LONGEST_FRAME_SECONDS = 0.1;

/** Makes the print for this seed and size of screen. previousKind is the last print's animal, or null. */
export function makePrint(seed: number, area: Area, previousKind: AnimalKind | null, look: Look): Print {
  const panelHeight = area.height / unitFor(area);
  return fitPattern(createPattern(seed, panelHeight, previousKind), area, look);
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/** Adds a canvas to the window element and grows one random print after another there, forever. */
export function startDrawing(windowElement: HTMLElement, look: Look): void {
  const canvas = document.createElement("canvas");
  windowElement.append(canvas);
  const measureWindow = (): Area => ({ width: windowElement.clientWidth, height: windowElement.clientHeight });

  let print = makePrint(randomSeed(), measureWindow(), null, look);
  let painter = new Painter(canvas, print, look);
  let printSeconds = 0;
  let paintedMoment: Moment | null = null;

  function showPrint(nextPrint: Print): void {
    print = nextPrint;
    painter = new Painter(canvas, print, look);
    paintedMoment = null;
  }

  /** Paints the current moment, unless it looks the same as what is already there. */
  function paintMoment(): void {
    const moment = momentAt(printSeconds, print.pattern.groupCount, look);
    const isUnchanged =
      paintedMoment?.growthSeconds === moment.growthSeconds && paintedMoment.shadeLeft === moment.shadeLeft;
    if (!isUnchanged) {
      painter.paint(moment);
      paintedMoment = moment;
    }
  }

  new ResizeObserver(() => {
    const area = measureWindow();
    const isSameSize = area.width === print.area.width && area.height === print.area.height;
    // A hidden or collapsed window has no size to fit the print to.
    if (isSameSize || area.width === 0 || area.height === 0) {
      return;
    }
    const { seed, previousKind } = print.pattern;
    showPrint(makePrint(seed, area, previousKind, look));
    paintMoment();
  }).observe(windowElement);

  let previousTime = performance.now();

  function drawFrame(currentTime: number): void {
    const elapsedSeconds = Math.min((currentTime - previousTime) / 1000, LONGEST_FRAME_SECONDS);
    previousTime = currentTime;
    printSeconds += Math.max(0, elapsedSeconds);

    if (momentAt(printSeconds, print.pattern.groupCount, look).isOver) {
      showPrint(makePrint(randomSeed(), print.area, print.pattern.animal.kind, look));
      printSeconds = 0;
    }
    paintMoment();
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
