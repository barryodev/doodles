import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { seededRandom } from "../shared/random";
import { createBark } from "./bark";
import { createBudMesh, createBuds, createPetalMesh } from "./blossom";
import { createGrass, createGround } from "./grass";
import type { Look } from "./look";
import { proportionsFor, WIDE_SCREEN } from "./proportions";
import { createClock } from "./reshape";
import { momentAt } from "./timeline";
import { createTree, reachOf } from "./tree";

const CAMERA_ANGLE_DEGREES = 30;
// Room for the flowers that stick out past the tips of the branches, in scene units.
const BLOSSOM_MARGIN = 0.2;
// Sharper than this can't be seen, and makes phones work much harder.
const SHARPEST_PIXEL_RATIO = 2;

/** The 3D scene on a canvas. It shows any moment of any tree, and keeps no track of time itself. */
export class BlossomScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(CAMERA_ANGLE_DEGREES);
  private readonly clock = createClock();
  private proportions = WIDE_SCREEN;
  private treeReach = 0;
  private plants = new Group();
  private treeGroup = new Group();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly look: Look,
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.addLights();
  }

  private addLights(): void {
    const sky = new HemisphereLight("#ffffff", "#ecd6d4", 2.1);
    const sun = new DirectionalLight("#fff3df", 2.2);
    sun.position.set(5, 9, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -5.5;
    sun.shadow.camera.right = 5.5;
    sun.shadow.camera.top = 5.5;
    sun.shadow.camera.bottom = -5.5;
    sun.shadow.camera.far = 20;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    sun.shadow.intensity = 0.75;
    this.scene.add(sky, sun);
  }

  /**
   * Replaces everything that grows with a new tree and new grass, in proportions that suit the canvas, so set its
   * size first. The same seed and proportions always give the same tree.
   */
  plant(seed: number): void {
    this.removePlants();
    this.proportions = proportionsFor(this.camera.aspect);
    const { patchRadius } = this.proportions;
    const random = seededRandom(seed);
    const tree = createTree(random, this.look, this.proportions);
    this.treeReach = reachOf(tree);
    const buds = createBuds(tree, random, this.look);
    const treeParts = [
      createBark(tree, random, this.look, this.clock),
      createBudMesh(buds, random, this.look, this.clock),
      createPetalMesh(buds, random, this.look, patchRadius, this.clock),
    ];
    for (const part of treeParts) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
    this.treeGroup = new Group().add(...treeParts);
    const ground = createGround(this.look, patchRadius, this.clock);
    const grass = createGrass(random, this.look, patchRadius, this.clock);
    this.plants = new Group().add(ground, grass, this.treeGroup);
    this.scene.add(this.plants);
  }

  /** Takes away the old plants. The graphics card's memory has to be given back by hand. */
  private removePlants(): void {
    this.scene.remove(this.plants);
    this.plants.traverse((part) => {
      if (part instanceof Mesh) {
        part.geometry.dispose();
        (part.material as Material).dispose();
        part.customDepthMaterial?.dispose();
      }
    });
  }

  /** Fits the picture to a new canvas size, in CSS pixels. */
  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, SHARPEST_PIXEL_RATIO));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Draws the scene as it is this many seconds after the grass began to pop up. */
  show(seconds: number): void {
    const moment = momentAt(seconds, this.look);
    this.clock.grassSeconds.value = seconds;
    this.clock.windSeconds.value = seconds;
    this.clock.grownShare.value = moment.grownShare;
    this.clock.bloomShare.value = moment.bloomShare;
    this.clock.fallingSeconds.value = moment.fallingSeconds;

    // A sapling is a small tree, not just the bottom of a big one, so the whole tree also stretches as it grows.
    this.treeGroup.scale.setScalar(0.35 + 0.65 * Math.pow(moment.grownShare, 0.8));
    this.treeGroup.visible = moment.grownShare > 0;
    this.placeCamera((seconds / this.look.turnSeconds) * Math.PI * 2);

    this.canvas.style.filter = `grayscale(${moment.greyShare})`;
    this.canvas.style.opacity = String(moment.opacity);
    this.renderer.render(this.scene, this.camera);
  }

  /** Puts the camera on a circle around the tree, far enough away to fit everything in. angle is in radians. */
  private placeCamera(angle: number): void {
    const { viewWidth, viewHeight, viewMiddle, viewTilt } = this.proportions;
    const halfAngle = (CAMERA_ANGLE_DEGREES / 2) * (Math.PI / 180);
    // The camera turns, so the widest branch will point straight sideways at some moment.
    const treeWidth = 2 * (this.treeReach + BLOSSOM_MARGIN);
    const visibleWidth = Math.max(viewWidth, treeWidth);
    const visibleHeight = Math.max(viewHeight, visibleWidth / this.camera.aspect);
    const distance = visibleHeight / 2 / Math.tan(halfAngle);
    const across = Math.cos(viewTilt) * distance;
    const height = viewMiddle + Math.sin(viewTilt) * distance;
    this.camera.position.set(Math.sin(angle) * across, height, Math.cos(angle) * across);
    this.camera.lookAt(0, viewMiddle, 0);
  }
}
