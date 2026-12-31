import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from "three";

/** The sky's CSS colours, from overhead, through the glow at the horizon, to below it. */
export interface SkyColours {
  skyTop: string;
  skyMiddle: string;
  skyGlow: string;
  skyBottom: string;
}

/** The soft evening sky behind the starlings. */
export const PASTEL_SKY: SkyColours = {
  skyTop: "#6f8fbf",
  skyMiddle: "#b9c1d9",
  skyGlow: "#f6d9cf",
  skyBottom: "#a7a9c4",
};

const SKY_RADIUS = 200;

const VERTEX_CODE = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_CODE = /* glsl */ `
  uniform vec3 skyTop;
  uniform vec3 skyMiddle;
  uniform vec3 skyGlow;
  uniform vec3 skyBottom;
  varying vec3 direction;

  void main() {
    float height = normalize(direction).y;
    vec3 above = mix(skyGlow, skyMiddle, smoothstep(0.0, 0.35, height));
    above = mix(above, skyTop, smoothstep(0.25, 0.95, height));
    vec3 below = mix(skyGlow, skyBottom, smoothstep(0.0, 0.6, -height));
    gl_FragColor = vec4(height > 0.0 ? above : below, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Makes the backdrop, a huge ball seen from inside. Keep it centred on the camera. */
export function createSky(colours: SkyColours): Mesh {
  const material = new ShaderMaterial({
    vertexShader: VERTEX_CODE,
    fragmentShader: FRAGMENT_CODE,
    side: BackSide,
    depthWrite: false,
    uniforms: {
      skyTop: { value: new Color(colours.skyTop) },
      skyMiddle: { value: new Color(colours.skyMiddle) },
      skyGlow: { value: new Color(colours.skyGlow) },
      skyBottom: { value: new Color(colours.skyBottom) },
    },
  });
  const sky = new Mesh(new SphereGeometry(SKY_RADIUS, 32, 24), material);
  // Draw it first, behind everything else.
  sky.renderOrder = -1;
  return sky;
}
