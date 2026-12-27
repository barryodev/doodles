import type { Look } from "./look";
import { animalProgress, drawAnimalPair, drawGroup, drawLeaves, shadedLeaves, type LeafPaths, type Print } from "./print";
import type { Moment } from "./timeline";

// More detail than this can't be seen, and slows phones down.
const SHARPEST_PIXEL_RATIO = 2;

/**
 * Pictures of the groups that have finished changing, so they don't need drawing again in every frame.
 *
 * canvas: the size of one panel, and see-through where nothing is drawn.
 * groupCount: how many whole groups it holds, counting from the first.
 * leaves: leaves it already holds from the next group.
 */
interface FinishedGroups {
  canvas: HTMLCanvasElement;
  groupCount: number;
  leaves: Set<LeafPaths>;
}

/**
 * Draws a print on a canvas at any moment.
 * Later groups go behind earlier ones, so branches come out from behind the strand they grow from.
 */
export class Painter {
  private readonly shaded: FinishedGroups;
  private readonly outlined: FinishedGroups;
  // Pictures of the finished animals. They are full of fine lines, which are slow to draw in every frame.
  private readonly outlinedAnimals: HTMLCanvasElement;
  private readonly shadedAnimals: HTMLCanvasElement;
  private readonly panel: HTMLCanvasElement;
  private readonly oneGroup: HTMLCanvasElement;
  private readonly screen: CanvasRenderingContext2D;

  /** Resizes the canvas to fit the print, which also wipes it. */
  constructor(
    canvas: HTMLCanvasElement,
    private readonly print: Print,
    private readonly look: Look,
  ) {
    const pixelRatio = Math.min(window.devicePixelRatio, SHARPEST_PIXEL_RATIO);
    // Round up to whole pixels, so there are no seams between panels.
    const panelWidth = Math.ceil((print.area.width / print.panelCount) * pixelRatio);
    const height = Math.round(print.area.height * pixelRatio);
    canvas.width = Math.round(print.area.width * pixelRatio);
    canvas.height = height;
    this.screen = canvas.getContext("2d")!;

    const createPanelCanvas = (): HTMLCanvasElement => {
      const panelCanvas = document.createElement("canvas");
      panelCanvas.width = panelWidth;
      panelCanvas.height = height;
      return panelCanvas;
    };
    this.panel = createPanelCanvas();
    this.oneGroup = createPanelCanvas();
    this.outlinedAnimals = createPanelCanvas();
    this.shadedAnimals = createPanelCanvas();
    drawAnimalPair(this.outlinedAnimals, print, look, 1, false);
    drawAnimalPair(this.shadedAnimals, print, look, 1, true);
    this.shaded = { canvas: createPanelCanvas(), groupCount: 0, leaves: new Set() };
    this.outlined = { canvas: createPanelCanvas(), groupCount: 0, leaves: new Set() };
  }

  paint(moment: Moment): void {
    const panel = this.panel.getContext("2d")!;
    panel.fillStyle = this.look.olive;
    panel.fillRect(0, 0, this.panel.width, this.panel.height);

    if (moment.isRetreating) {
      this.paintRetreat(panel, moment);
    } else if (moment.shadeLeft < 1) {
      this.paintDrain(panel, moment);
    } else {
      this.paintGrowth(panel, moment);
    }
    this.paintAnimals(panel, moment);

    for (let panelNumber = 0; panelNumber < this.print.panelCount; panelNumber += 1) {
      this.screen.drawImage(this.panel, panelNumber * this.panel.width, 0);
    }
  }

  /** While the ivy grows, one group is being outlined and the one before it is being shaded. */
  private paintGrowth(panel: CanvasRenderingContext2D, moment: Moment): void {
    const outlining = this.groupBeingOutlined(moment);
    const lastGroup = this.print.groups.length - 1;
    const finishedCount = Math.max(0, outlining - 1);
    // By this time, all of these groups have been shaded.
    const finishedAt = (finishedCount + 1) * this.look.strandSeconds;
    this.fillUpTo(this.shaded, finishedCount, { ...moment, growthSeconds: finishedAt });
    if (finishedCount <= lastGroup) {
      this.keepShadedLeaves(finishedCount, moment);
    } else {
      // The print is complete. Get the outlines ready now, while nothing is moving.
      this.fillUpTo(this.outlined, finishedCount, { ...moment, shadeLeft: 0 });
    }
    for (let groupNumber = Math.min(outlining, lastGroup); groupNumber >= finishedCount; groupNumber -= 1) {
      drawGroup(this.panel, this.print, groupNumber, this.look, moment, this.shaded.leaves);
    }
    panel.drawImage(this.shaded.canvas, 0, 0);
  }

  /** Adds each leaf to the finished picture as soon as it is shaded, without waiting for the rest of its group. */
  private keepShadedLeaves(groupNumber: number, moment: Moment): void {
    const newLeaves = shadedLeaves(this.print, groupNumber, moment).filter((leaf) => !this.shaded.leaves.has(leaf));
    if (newLeaves.length === 0) {
      return;
    }
    this.shaded.canvas.getContext("2d")!.globalCompositeOperation = "source-over";
    drawLeaves(this.shaded.canvas, this.print, newLeaves, this.look, moment);
    newLeaves.forEach((leaf) => this.shaded.leaves.add(leaf));
  }

  /** The shading fades away, leaving the outlines. */
  private paintDrain(panel: CanvasRenderingContext2D, moment: Moment): void {
    const groupCount = this.print.groups.length;
    this.fillUpTo(this.shaded, groupCount, { ...moment, shadeLeft: 1 });
    this.fillUpTo(this.outlined, groupCount, { ...moment, shadeLeft: 0 });
    panel.drawImage(this.outlined.canvas, 0, 0);
    panel.globalAlpha = moment.shadeLeft;
    panel.drawImage(this.shaded.canvas, 0, 0);
    panel.globalAlpha = 1;
  }

  /** The outlines are pulled back, one group at a time, starting with the last. */
  private paintRetreat(panel: CanvasRenderingContext2D, moment: Moment): void {
    const retreating = Math.min(this.groupBeingOutlined(moment), this.print.groups.length);
    if (this.outlined.groupCount > retreating) {
      // Groups can't be taken out of the picture, so draw it again without this one.
      this.outlined.canvas.getContext("2d")!.clearRect(0, 0, this.panel.width, this.panel.height);
      this.outlined.groupCount = 0;
    }
    this.fillUpTo(this.outlined, retreating, moment);
    if (retreating < this.print.groups.length) {
      drawGroup(this.panel, this.print, retreating, this.look, moment, this.outlined.leaves);
    }
    panel.drawImage(this.outlined.canvas, 0, 0);
  }

  /** The animals go in front of all the ivy. */
  private paintAnimals(panel: CanvasRenderingContext2D, moment: Moment): void {
    const { outlined, shaded } = animalProgress(this.look, moment);
    if (outlined < 1) {
      drawAnimalPair(this.panel, this.print, this.look, outlined, false);
    } else {
      panel.drawImage(this.outlinedAnimals, 0, 0);
      panel.globalAlpha = shaded;
      panel.drawImage(this.shadedAnimals, 0, 0);
      panel.globalAlpha = 1;
    }
  }

  private groupBeingOutlined(moment: Moment): number {
    return Math.floor(moment.growthSeconds / this.look.strandSeconds);
  }

  /** Adds finished groups to a picture until it holds this many. moment decides how they look. */
  private fillUpTo(finished: FinishedGroups, groupCount: number, moment: Moment): void {
    const picture = finished.canvas.getContext("2d")!;
    const oneGroup = this.oneGroup.getContext("2d")!;
    while (finished.groupCount < groupCount) {
      oneGroup.clearRect(0, 0, this.oneGroup.width, this.oneGroup.height);
      drawGroup(this.oneGroup, this.print, finished.groupCount, this.look, moment, finished.leaves);
      // This mode adds the new group behind what is already there.
      picture.globalCompositeOperation = "destination-over";
      picture.drawImage(this.oneGroup, 0, 0);
      finished.groupCount += 1;
      finished.leaves.clear();
    }
  }
}
