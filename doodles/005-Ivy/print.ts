import { drawAnimal, toAnimalPaths, type AnimalPaths } from "./animal-drawing";
import type { Berry, Leaf, Strand } from "./ivy";
import { LEAF_REACH, LEAF_SHAPES, leafOutline, leafShading, leafVeins } from "./leaves";
import { strokePart, toDrawnLine, type DrawnLine } from "./lines";
import type { Look } from "./look";
import { HALF_WIDTH, type Pattern } from "./pattern";
import { easeInOut, outlineStage, progressOf, shadeStage, type Moment, type Stage } from "./timeline";

/** The visible drawing area, in CSS pixels. */
export interface Area {
  width: number;
  height: number;
}

/** When something is outlined and when it is shaded. */
interface Stages {
  outlining: Stage;
  shading: Stage;
}

interface StrandPaths {
  stages: Stages;
  strand: Strand;
  line: DrawnLine;
}

/**
 * outline, veins and strokes are in the units of the leaf's own upright drawing. The stalk is in panel units.
 * strokes: shading for the left and right halves of the panel. They differ because the light doesn't mirror.
 */
export interface LeafPaths {
  stages: Stages;
  leaf: Leaf;
  stalk: DrawnLine;
  outline: DrawnLine;
  veins: DrawnLine[];
  strokes: { left: Path2D; right: Path2D };
  colour: string;
}

interface BerryPaths {
  stages: Stages;
  berry: Berry;
}

/**
 * A pattern turned into paths for one size of screen.
 *
 * panelCount: how many copies of the mirrored panel stand side by side.
 * unit: the length of one panel unit, in CSS pixels.
 * lineWidth: the width of the outlines, in panel units.
 */
export interface Print {
  area: Area;
  panelCount: number;
  unit: number;
  lineWidth: number;
  pattern: Pattern;
  animal: AnimalPaths;
  groups: GroupPaths[];
}

/** The strands that are drawn together, and everything that grows on them. */
interface GroupPaths {
  strands: StrandPaths[];
  leaves: LeafPaths[];
  berries: BerryPaths[];
}

// A panel is about this wide compared with the height of the screen.
const PANEL_SHAPE = 0.85;
const NARROWEST_PANEL = 340;
// Closer strokes than this blur together, in CSS pixels.
const SMALLEST_STROKE_GAP = 3;
// The direction of the shadows on screen, in radians clockwise from right: down and a little to the right.
const SHADOW_DIRECTION = 1.1;
// Outlines are drawn for the first part of a leaf's time, and then its veins.
const EDGE_SHARE = 0.75;
// A shaded berry is a ring with a dot in it, this big compared with the ring.
const BERRY_CENTRE_SHARE = 0.4;

function countPanels(area: Area): number {
  const idealWidth = Math.max(NARROWEST_PANEL, area.height * PANEL_SHAPE);
  return Math.max(1, Math.round(area.width / idealWidth));
}

/** The length of one panel unit in CSS pixels, for this size of screen. */
export function unitFor(area: Area): number {
  return area.width / countPanels(area) / (HALF_WIDTH * 2);
}

/** Whether the shadow falls on the right (1) or left (-1) side of a leaf at this angle. */
function shadedSideOf(angle: number): 1 | -1 {
  if (Math.cos(angle - SHADOW_DIRECTION) > 0) {
    return 1;
  } else {
    return -1;
  }
}

function toLeafPaths(leaf: Leaf, group: number, unit: number, look: Look): LeafPaths {
  const shape = LEAF_SHAPES[leaf.shape]!;
  const strokeGap = Math.max(5, SMALLEST_STROKE_GAP / (leaf.scale * unit));
  const [root, bend, joint] = leaf.stalk;
  const stalkPath = new Path2D();
  stalkPath.moveTo(...root);
  stalkPath.quadraticCurveTo(...bend, ...joint);
  const stalkLength = Math.hypot(bend[0] - root[0], bend[1] - root[1]) + Math.hypot(joint[0] - bend[0], joint[1] - bend[1]);
  // Mirroring a leaf turns its angle the other way, and swaps its sides.
  const mirroredSide = shadedSideOf(-leaf.angle) === 1 ? -1 : 1;
  return {
    stages: stagesFor(group, leaf.along, look),
    leaf,
    stalk: { path: stalkPath, length: stalkLength },
    outline: toDrawnLine(leafOutline(shape)),
    veins: leafVeins(shape).map(toDrawnLine),
    strokes: {
      left: leafShading(shape, strokeGap, shadedSideOf(leaf.angle)),
      right: leafShading(shape, strokeGap, mirroredSide),
    },
    colour: look.leafGolds[Math.floor(leaf.tone * look.leafGolds.length)]!,
  };
}

function stagesFor(group: number, along: number, look: Look): Stages {
  return { outlining: outlineStage(group, along, look), shading: shadeStage(group, along, look) };
}

/** Turns a pattern into paths for this size of screen. */
export function fitPattern(pattern: Pattern, area: Area, look: Look): Print {
  const unit = unitFor(area);
  const { ivy, animal } = pattern;
  const groups: GroupPaths[] = [];
  for (let group = 0; group < pattern.groupCount; group += 1) {
    const isInGroup = ({ strandNumber }: { strandNumber: number }): boolean => ivy.strands[strandNumber]!.group === group;
    groups.push({
      strands: ivy.strands
        .filter((strand) => strand.group === group)
        .map((strand) => ({ strand, line: toDrawnLine(strand.points), stages: strandStages(group, look) })),
      leaves: ivy.leaves.filter(isInGroup).map((leaf) => toLeafPaths(leaf, group, unit, look)),
      berries: ivy.berries.filter(isInGroup).map((berry) => ({ berry, stages: stagesFor(group, berry.along, look) })),
    });
  }
  return {
    area,
    panelCount: countPanels(area),
    unit,
    lineWidth: Math.max(0.42, 1.15 / unit),
    pattern,
    animal: toAnimalPaths(animal, Math.max(3.4, SMALLEST_STROKE_GAP / (animal.scale * unit))),
    groups,
  };
}

/** A strand grows steadily for most of its group's time, reaching each leaf just as that leaf starts. */
function strandStages(group: number, look: Look): Stages {
  const root = stagesFor(group, 0, look);
  const tip = stagesFor(group, 1, look);
  return {
    outlining: { start: root.outlining.start, end: tip.outlining.start },
    shading: { start: root.shading.start, end: tip.shading.end },
  };
}

function shadeProgress(stages: Stages, moment: Moment): number {
  return easeInOut(progressOf(stages.shading, moment.growthSeconds)) * moment.shadeLeft;
}

/** Draws the stems as two pale lines with olive between them, which turns gold when shaded. */
function drawStrands(context: CanvasRenderingContext2D, strands: StrandPaths[], print: Print, look: Look, moment: Moment): void {
  const { lineWidth } = print;
  const strokeAll = (colour: string, widthOf: (strand: Strand) => number, progressFor: (paths: StrandPaths) => number): void => {
    context.strokeStyle = colour;
    for (const paths of strands) {
      context.lineWidth = widthOf(paths.strand);
      strokePart(context, paths.line, progressFor(paths));
    }
  };
  const outlineProgress = ({ stages }: StrandPaths): number => progressOf(stages.outlining, moment.growthSeconds);
  const insideWidth = (strand: Strand): number => strand.width - lineWidth * 1.5;

  // One colour at a time across all the strands, so that branches join without a line between them.
  strokeAll(look.lineGold, (strand) => strand.width, outlineProgress);
  strokeAll(look.olive, insideWidth, outlineProgress);
  strokeAll(look.stemGold, insideWidth, ({ stages }) => shadeProgress(stages, moment));
}

/** A circle around the stalk that grows until it covers the whole leaf, as progress goes from 0 to 1. */
function spreadFromStalk(progress: number): Path2D {
  const circle = new Path2D();
  circle.arc(0, 0, LEAF_REACH * progress, 0, Math.PI * 2);
  return circle;
}

/** Fills the part of a leaf that has been reached by a colour spreading from its stalk. */
function fillSpreading(context: CanvasRenderingContext2D, outline: Path2D, colour: string, progress: number): void {
  if (progress === 0) {
    return;
  }
  context.save();
  if (progress < 1) {
    context.clip(spreadFromStalk(progress));
  }
  context.fillStyle = colour;
  context.fill(outline);
  context.restore();
}

function drawLeaf(
  context: CanvasRenderingContext2D,
  paths: LeafPaths,
  print: Print,
  look: Look,
  moment: Moment,
  side: Side,
): void {
  const progress = progressOf(paths.stages.outlining, moment.growthSeconds);
  if (progress === 0) {
    return;
  }
  const { leaf } = paths;
  context.strokeStyle = look.lineGold;
  context.lineWidth = print.lineWidth * 1.4;
  strokePart(context, paths.stalk, Math.min(1, progress * 4));

  context.save();
  context.translate(...leaf.stalk[2]);
  context.rotate(leaf.angle);
  context.scale(leaf.scale, leaf.scale);
  const lineWidth = print.lineWidth / leaf.scale;

  const veinProgress = Math.max(0, (progress - EDGE_SHARE) / (1 - EDGE_SHARE));
  // While the veins are drawn, olive spreads out from the stalk to hide the stems behind the leaf.
  fillSpreading(context, paths.outline.path, look.olive, veinProgress);

  const shaded = shadeProgress(paths.stages, moment);
  if (shaded > 0) {
    context.save();
    context.clip(paths.outline.path);
    if (shaded < 1) {
      context.clip(spreadFromStalk(shaded));
    }
    context.strokeStyle = paths.colour;
    context.lineWidth = lineWidth * 0.75;
    context.stroke(paths.strokes[side]);
    context.restore();
  }

  context.strokeStyle = look.lineGold;
  context.lineWidth = lineWidth;
  strokePart(context, paths.outline, progress / EDGE_SHARE);
  paths.veins.forEach((vein) => strokePart(context, vein, veinProgress));
  context.restore();
}

function drawBerry(context: CanvasRenderingContext2D, paths: BerryPaths, print: Print, look: Look, moment: Moment): void {
  const progress = progressOf(paths.stages.outlining, moment.growthSeconds);
  if (progress === 0) {
    return;
  }
  const { centre, radius } = paths.berry;
  const shaded = shadeProgress(paths.stages, moment);
  if (shaded > 0) {
    context.beginPath();
    context.arc(...centre, radius * BERRY_CENTRE_SHARE * shaded, 0, Math.PI * 2);
    context.fillStyle = look.detailGold;
    context.fill();
  }
  context.beginPath();
  context.arc(...centre, radius, 0, Math.PI * 2 * progress);
  context.strokeStyle = look.lineGold;
  context.lineWidth = print.lineWidth;
  context.stroke();
}

type Side = "left" | "right";

/** Draws one group in one half of a panel, except for the leaves to skip. */
function drawHalfGroup(
  context: CanvasRenderingContext2D,
  print: Print,
  groupNumber: number,
  look: Look,
  moment: Moment,
  leavesToSkip: Set<LeafPaths>,
  side: Side,
): void {
  const { strands, leaves, berries } = print.groups[groupNumber]!;
  drawStrands(context, strands, print, look, moment);
  berries.forEach((berry) => drawBerry(context, berry, print, look, moment));
  for (const leaf of leaves) {
    if (!leavesToSkip.has(leaf)) {
      drawLeaf(context, leaf, print, look, moment, side);
    }
  }
}

/** Draws something in the left half of a panel canvas, then again in the right half, mirrored. */
function drawMirrored(canvas: HTMLCanvasElement, drawHalf: (context: CanvasRenderingContext2D, side: Side) => void): void {
  const context = canvas.getContext("2d")!;
  const scale = canvas.width / (HALF_WIDTH * 2);
  context.save();
  context.lineJoin = "round";
  context.lineCap = "round";
  context.setTransform(scale, 0, 0, scale, 0, 0);
  drawHalf(context, "left");
  // A negative scale mirrors everything from here on.
  context.setTransform(-scale, 0, 0, scale, canvas.width, 0);
  drawHalf(context, "right");
  context.restore();
}

/** Draws one group in both halves of a panel, on a canvas the size of one panel, except for the leaves to skip. */
export function drawGroup(
  canvas: HTMLCanvasElement,
  print: Print,
  groupNumber: number,
  look: Look,
  moment: Moment,
  leavesToSkip: Set<LeafPaths>,
): void {
  drawMirrored(canvas, (context, side) => drawHalfGroup(context, print, groupNumber, look, moment, leavesToSkip, side));
}

/** Draws some leaves in both halves of a panel. */
export function drawLeaves(canvas: HTMLCanvasElement, print: Print, leaves: LeafPaths[], look: Look, moment: Moment): void {
  drawMirrored(canvas, (context, side) => leaves.forEach((leaf) => drawLeaf(context, leaf, print, look, moment, side)));
}

/** The leaves of a group that have been fully shaded by this moment. */
export function shadedLeaves(print: Print, groupNumber: number, moment: Moment): LeafPaths[] {
  return print.groups[groupNumber]!.leaves.filter((leaf) => leaf.stages.shading.end <= moment.growthSeconds);
}

/** Draws the pair of animals, with this much of their outlines, from 0 for none to 1 for all. */
export function drawAnimalPair(canvas: HTMLCanvasElement, print: Print, look: Look, lineProgress: number, isShaded: boolean): void {
  drawMirrored(canvas, (context) => {
    drawAnimal(context, print.animal, look, print.lineWidth * 1.15, lineProgress, isShaded);
  });
}

/**
 * How far along the animals are, each from 0 to 1.
 * They are outlined for as long as the first strands, and shaded for as long as the first leaves.
 */
export function animalProgress(look: Look, moment: Moment): { outlined: number; shaded: number } {
  const stages = strandStages(0, look);
  return {
    outlined: easeInOut(progressOf(stages.outlining, moment.growthSeconds)),
    shaded: shadeProgress(stages, moment),
  };
}
