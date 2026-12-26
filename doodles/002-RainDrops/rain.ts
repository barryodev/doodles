import type { Look } from "./look";
import { averageHeight, columnAt, createPool, flowWater, pourWater, resizePool, waterSpeedAt, type Pool } from "./pool";

/** The visible drawing area, in pixels. */
export interface Area {
  width: number;
  height: number;
}

/** One rectangle of rain. The sizes are in pixels, and colour is any CSS colour. */
interface Pixel {
  width: number;
  height: number;
  colour: string;
}

/**
 * A pixel in the air. A drop is just many of these that start close together
 * and fall at the same speed.
 *
 * x, y: its centre, in pixels from the top left.
 * sidewaysSpeed, downSpeed: how fast it is moving, in pixels per second.
 * steadySpeed: the downward speed it settles at, in pixels per second.
 * isInDrop: false once it has come loose from its drop, or splashed.
 */
export interface FallingPixel extends Pixel {
  x: number;
  y: number;
  sidewaysSpeed: number;
  downSpeed: number;
  steadySpeed: number;
  isInDrop: boolean;
}

/**
 * A pixel floating in the pool.
 *
 * x: its centre, in pixels from the left.
 * level: how high it floats, from 0 at the floor to 1 at the surface.
 * restLevel: the level it is slowly sinking to.
 */
export interface PooledPixel extends Pixel {
  x: number;
  level: number;
  restLevel: number;
}

/**
 * Everything in the doodle at one moment.
 *
 * dropsDue: how many drops should have started by now but haven't. Usually a fraction.
 * leaks: where the floor is leaking, in pixels from the left.
 * isDraining: true while the leaks are wide open and the level is falling,
 *   false while they only trickle and the level is rising.
 */
export interface Weather {
  area: Area;
  fallingPixels: FallingPixel[];
  pooledPixels: PooledPixel[];
  pool: Pool;
  dropsDue: number;
  leaks: number[];
  isDraining: boolean;
}

// The water level goes back and forth between these, as fractions of the screen's height.
export const LOWEST_LEVEL = 0.3;
export const HIGHEST_LEVEL = 0.5;
// How much the leaks let out, compared with the rain coming in. Above 1 the level
// falls. These two make it fall twice as fast as it rises: 1 - 0.25 is 0.75, and 2.5 - 1 is 1.5.
const TRICKLING_LEAKS = 0.25;
const OPEN_LEAKS = 2.5;

const LEAK_COUNT = 3;
// How far each leak reaches to either side, as a fraction of the screen's width.
const LEAK_REACH = 0.04;
// The chance that a leak closes and opens somewhere else during one second.
const LEAK_MOVE_CHANCE_PER_SECOND = 0.12;

// Falling speeds, in screen heights per second.
const DROP_SPEED = 0.75;
const LOOSE_SPEED = 0.35;
// How quickly a pixel in the air settles at its steady speed. Higher is sooner.
const SETTLING_PER_SECOND = 2.5;
// The chance that a pixel comes loose from its drop during one second.
const LOOSE_CHANCE_PER_SECOND = 0.22;
// The chance that a pixel jumps back out when its drop lands.
const SPLASH_CHANCE = 0.16;
// How long a landed pixel takes to sink most of the way to its rest level.
const SINKING_SECONDS = 1.2;

function randomBetween(lowest: number, highest: number): number {
  return lowest + Math.random() * (highest - lowest);
}

/** Returns the side of a typical pixel, in CSS pixels, to suit the size of the screen. */
export function typicalPixelSide(area: Area, look: Look): number {
  const screenScale = 0.45 + (0.55 * Math.min(area.width, area.height)) / 1000;
  return look.pixelSize * screenScale;
}

/**
 * Returns a random colour near the given hue, in degrees round the colour wheel.
 * brightness scales how light it is, from 0 to 1.
 * OKLCH keeps every hue about equally bright: 165 is green, 195 aqua, 215 cyan and 250 blue.
 */
function randomColour(dropHue: number, brightness: number): string {
  // Some pixels ignore their drop's hue, so every drop is a mix.
  const isOddOneOut = Math.random() < 0.35;
  const hue = isOddOneOut ? randomBetween(162, 255) : dropHue + randomBetween(-14, 14);
  const lightness = brightness * randomBetween(0.52, 0.82);
  const chroma = randomBetween(0.1, 0.15);
  return `oklch(${lightness.toFixed(2)} ${chroma.toFixed(3)} ${hue.toFixed(0)})`;
}

/** Returns a new drop just above the screen, as a list of pixels falling together. */
export function createDrop(area: Area, look: Look): FallingPixel[] {
  const typicalSide = typicalPixelSide(area, look);
  const pixelCount = Math.round(look.pixelsPerDrop * randomBetween(0.4, 1.6));
  const dropHue = randomBetween(168, 250);
  const steadySpeed = area.height * DROP_SPEED * randomBetween(0.85, 1.15);

  // Sized so that the pixels overlap a little, and leave only a few gaps.
  const halfWidth = typicalSide * Math.sqrt(pixelCount / 5);
  const dropHeight = halfWidth * 3;
  const centreX = randomBetween(halfWidth, area.width - halfWidth);

  const pixels: FallingPixel[] = [];
  for (let pixelNumber = 0; pixelNumber < pixelCount; pixelNumber += 1) {
    // A teardrop is widest about a third of the way up and tapers to a point at the top.
    const heightInDrop = Math.random();
    const widthThere = halfWidth * Math.sin(Math.PI * heightInDrop ** 0.6);
    pixels.push({
      x: centreX + widthThere * randomBetween(-1, 1),
      y: -typicalSide - heightInDrop * dropHeight,
      width: typicalSide * randomBetween(0.5, 1.5),
      height: typicalSide * randomBetween(0.5, 1.5),
      colour: randomColour(dropHue, look.brightness),
      sidewaysSpeed: 0,
      downSpeed: steadySpeed,
      steadySpeed,
      isInDrop: true,
    });
  }
  return pixels;
}

/**
 * Returns a random place for one leak, within its own section of the floor.
 *
 * Together the sections cover the whole floor. Anywhere that leaks never
 * reached, such as beside a wall, would slowly clog up with pixels.
 */
function randomLeakPlace(section: number, area: Area): number {
  const sectionWidth = area.width / LEAK_COUNT;
  return (section + Math.random()) * sectionWidth;
}

/** Returns a dry scene that is just starting to rain. */
export function createWeather(area: Area, look: Look): Weather {
  const leaks: number[] = [];
  for (let section = 0; section < LEAK_COUNT; section += 1) {
    leaks.push(randomLeakPlace(section, area));
  }

  return {
    area,
    fallingPixels: [],
    pooledPixels: [],
    pool: createPool(area.width, typicalPixelSide(area, look)),
    dropsDue: 1,
    leaks,
    isDraining: false,
  };
}

/** Fits everything to a new screen size. Changes the weather. */
export function resizeWeather(weather: Weather, area: Area, look: Look): void {
  const widthScale = area.width / weather.area.width;
  for (const pixel of [...weather.fallingPixels, ...weather.pooledPixels]) {
    pixel.x *= widthScale;
  }
  weather.leaks = weather.leaks.map((leak) => leak * widthScale);
  weather.pool = resizePool(weather.pool, area.width, typicalPixelSide(area, look));
  weather.area = area;
}

/** Returns the water's average level, as a fraction of the screen's height. */
export function waterLevel(weather: Weather): number {
  return averageHeight(weather.pool) / weather.area.height;
}

/** Starts any drops that are due. Changes the weather. */
function addRain(weather: Weather, look: Look, seconds: number): void {
  const { area } = weather;
  const firstFillArea = area.width * area.height * LOWEST_LEVEL;
  const typicalDropArea = look.pixelsPerDrop * typicalPixelSide(area, look) ** 2;
  const dropsPerSecond = firstFillArea / typicalDropArea / look.fillSeconds;
  weather.dropsDue += dropsPerSecond * seconds;

  while (weather.dropsDue >= 1) {
    // Taking off a random amount makes the gaps between drops uneven.
    weather.dropsDue -= randomBetween(0.4, 1.6);
    weather.fallingPixels.push(...createDrop(area, look));
  }
}

/** Moves one pixel through the air, and sometimes shakes it loose from its drop. Changes the pixel. */
function movePixelInAir(pixel: FallingPixel, area: Area, seconds: number): void {
  if (pixel.isInDrop && Math.random() < LOOSE_CHANCE_PER_SECOND * seconds) {
    pixel.isInDrop = false;
    pixel.steadySpeed = area.height * LOOSE_SPEED * randomBetween(0.7, 1.4);
    pixel.sidewaysSpeed = area.height * randomBetween(-0.015, 0.015);
  }

  const settling = Math.min(1, SETTLING_PER_SECOND * seconds);
  pixel.downSpeed += (pixel.steadySpeed - pixel.downSpeed) * settling;
  pixel.y += pixel.downSpeed * seconds;
  pixel.x += pixel.sidewaysSpeed * seconds;
  pixel.x = Math.min(area.width, Math.max(0, pixel.x));
}

/** Throws a pixel back up into the air, as part of a splash. Changes the pixel. */
function splashPixel(pixel: FallingPixel, area: Area, look: Look): void {
  pixel.isInDrop = false;
  pixel.downSpeed = -area.height * look.splash * randomBetween(0.2, 0.6);
  pixel.steadySpeed = area.height * LOOSE_SPEED * randomBetween(1, 1.6);
  pixel.sidewaysSpeed = area.height * look.splash * randomBetween(-0.12, 0.12);
}

/** Turns a falling pixel into water and a floating pixel. Changes the pool, and returns the floating pixel. */
function landPixel(pixel: FallingPixel, pool: Pool, look: Look): PooledPixel {
  const amount = pixel.width * pixel.height;
  const waterBelow = pool.heights[columnAt(pool, pixel.x)]! * pool.columnWidth;
  // The deeper the water, the less one pixel moves it.
  const shove = (look.splash * pixel.downSpeed * amount) / (amount + 4 * waterBelow);
  pourWater(pool, pixel.x, amount, shove);

  return {
    x: pixel.x,
    width: pixel.width,
    height: pixel.height,
    colour: pixel.colour,
    level: 1,
    // Random rest levels spread the pixels evenly from floor to surface.
    restLevel: Math.random(),
  };
}

/** Moves every falling pixel, and lands or splashes those that reach the water. Changes the weather. */
function moveFallingPixels(weather: Weather, look: Look, seconds: number): void {
  const { area, pool } = weather;
  const stillFalling: FallingPixel[] = [];

  for (const pixel of weather.fallingPixels) {
    movePixelInAir(pixel, area, seconds);
    const waterHeight = pool.heights[columnAt(pool, pixel.x)]!;
    const hasLanded = pixel.downSpeed > 0 && pixel.y + pixel.height / 2 >= area.height - waterHeight;

    if (!hasLanded) {
      stillFalling.push(pixel);
    } else if (pixel.isInDrop && Math.random() < SPLASH_CHANCE) {
      splashPixel(pixel, area, look);
      stillFalling.push(pixel);
    } else {
      weather.pooledPixels.push(landPixel(pixel, pool, look));
    }
  }
  weather.fallingPixels = stillFalling;
}

/** Drifts the pooled pixels along with the water, while new ones sink. Changes the weather. */
function movePooledPixels(weather: Weather, seconds: number): void {
  const sinking = Math.min(1, seconds / SINKING_SECONDS);
  for (const pixel of weather.pooledPixels) {
    pixel.x += waterSpeedAt(weather.pool, pixel.x) * seconds;
    pixel.x = Math.min(weather.area.width, Math.max(0, pixel.x));
    pixel.level += (pixel.restLevel - pixel.level) * sinking;
  }
}

/** Returns how much height each column loses to the leaks, in pixels. */
function leakedHeights(weather: Weather, look: Look, seconds: number): number[] {
  const { area, pool, leaks } = weather;
  const reach = LEAK_REACH * area.width;

  // How fast the rain alone would raise the level, in pixels per second.
  const rainSpeed = (LOWEST_LEVEL * area.height) / look.fillSeconds;
  const averageSpeed = rainSpeed * (weather.isDraining ? OPEN_LEAKS : TRICKLING_LEAKS);
  // The leaks cover only part of the floor, so they drain faster to make up for the rest.
  const floorCovered = LEAK_COUNT * 2 * LEAK_REACH;
  const leakSpeed = averageSpeed / floorCovered;

  return pool.heights.map((height, column) => {
    const columnX = (column + 0.5) * pool.columnWidth;
    const isOverLeak = leaks.some((leak) => Math.abs(leak - columnX) < reach);
    if (isOverLeak) {
      return Math.min(height, leakSpeed * seconds);
    } else {
      return 0;
    }
  });
}

/** Returns a level after the water below it drops by lostHeight. Below 0 means it went through the floor. */
export function levelAfterLeak(level: number, waterHeight: number, lostHeight: number): number {
  const heightLeft = waterHeight - lostHeight;
  if (heightLeft <= 0) {
    return -1;
  }
  return (level * waterHeight - lostHeight) / heightLeft;
}

/** Leaks water, and the pixels floating in it, through the floor. Changes the weather. */
function leakPool(weather: Weather, look: Look, seconds: number): void {
  const { pool } = weather;
  const lostHeights = leakedHeights(weather, look, seconds);

  weather.pooledPixels = weather.pooledPixels.filter((pixel) => {
    const column = columnAt(pool, pixel.x);
    const waterHeight = pool.heights[column]!;
    const lostHeight = lostHeights[column]!;
    pixel.level = levelAfterLeak(pixel.level, waterHeight, lostHeight);
    pixel.restLevel = Math.max(0, levelAfterLeak(pixel.restLevel, waterHeight, lostHeight));
    return pixel.level >= 0;
  });
  pool.heights = pool.heights.map((height, column) => height - lostHeights[column]!);
}

/** Now and then closes a leak and opens it somewhere else. Changes the weather. */
function moveLeaks(weather: Weather, seconds: number): void {
  weather.leaks = weather.leaks.map((leak, section) => {
    if (Math.random() < LEAK_MOVE_CHANCE_PER_SECOND * seconds) {
      return randomLeakPlace(section, weather.area);
    } else {
      return leak;
    }
  });
}

/** Opens the leaks wide at the highest level, and closes them to a trickle at the lowest. Changes the weather. */
export function switchLeaks(weather: Weather): void {
  const level = waterLevel(weather);
  if (level >= HIGHEST_LEVEL) {
    weather.isDraining = true;
  } else if (level <= LOWEST_LEVEL) {
    weather.isDraining = false;
  }
}

/** Moves the whole scene on by a moment. Changes the weather. */
export function stepWeather(weather: Weather, look: Look, seconds: number): void {
  addRain(weather, look, seconds);
  moveFallingPixels(weather, look, seconds);
  flowWater(weather.pool, seconds, look.slosh * weather.area.height);
  movePooledPixels(weather, seconds);
  switchLeaks(weather);
  moveLeaks(weather, seconds);
  leakPool(weather, look, seconds);
}
