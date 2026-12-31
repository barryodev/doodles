import { Mesh, MeshDepthMaterial, MeshLambertMaterial, type BufferGeometry, type IUniform, type Side } from "three";

/**
 * The numbers that change every frame. All the shaders read the same ones, so
 * setting a value here moves everything at once.
 *
 * grassSeconds: time since the grass began to pop up.
 * windSeconds: time that drives the swaying.
 * The rest are explained in timeline.ts.
 */
export interface Clock {
  [name: string]: IUniform<number>;
  grassSeconds: IUniform<number>;
  grownShare: IUniform<number>;
  bloomShare: IUniform<number>;
  fallingSeconds: IUniform<number>;
  windSeconds: IUniform<number>;
}

export function createClock(): Clock {
  return {
    grassSeconds: { value: 0 },
    grownShare: { value: 0 },
    bloomShare: { value: 0 },
    fallingSeconds: { value: 0 },
    windSeconds: { value: 0 },
  };
}

/**
 * Shader code (GLSL) that bends, moves and colours a shape on the graphics card.
 *
 * name: different for every kind of shape. three.js uses it to tell the shaders apart.
 * attributes: the inputs for each corner of the shape.
 * varyings: values passed from the corners to the pixels between them.
 * functions: must include `vec3 placeCorner(vec3 corner)` and `vec3 placeNormal(vec3 facing)`.
 *   placeCorner also sets the varyings.
 * colour: statements that set `diffuseColor.rgb`, the colour before lighting.
 * finish: optional statements that change `outgoingLight`, the colour after light and shadow.
 */
export interface Reshaping {
  name: string;
  attributes: string;
  varyings: string;
  functions: string;
  colour: string;
  finish?: string;
}

const SHARED_VERTEX_CODE = /* glsl */ `
  uniform float grassSeconds;
  uniform float grownShare;
  uniform float bloomShare;
  uniform float fallingSeconds;
  uniform float windSeconds;

  // How far the breeze moves a part of the tree. Everything on the tree uses this, so buds stay on their twigs.
  vec3 treeSway(vec3 place) {
    float strength = 0.0035 * place.y * place.y;
    float across = sin(windSeconds * 0.9 + place.x * 0.5) + 0.4 * sin(windSeconds * 2.3 + place.z * 1.7);
    float along = cos(windSeconds * 0.7 + place.z * 0.6);
    return vec3(across, 0.0, 0.6 * along) * strength;
  }
`;

const SHARED_FRAGMENT_CODE = /* glsl */ `
  // A number from 0 to 1 that looks random, but is always the same for the same corner.
  float randomAt(vec3 corner) {
    vec3 mixed = fract(corner * vec3(0.1031, 0.1030, 0.0973));
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
  }

  // Smooth random blotches, from 0 to 1, about one unit across. It blends the eight corners of the cube around a place.
  float smoothNoise(vec3 place) {
    vec3 corner = floor(place);
    vec3 within = fract(place);
    vec3 blend = within * within * (3.0 - 2.0 * within);
    vec2 pick = vec2(0.0, 1.0);
    vec4 near = vec4(randomAt(corner + pick.xxx), randomAt(corner + pick.yxx), randomAt(corner + pick.xyx), randomAt(corner + pick.yyx));
    vec4 far = vec4(randomAt(corner + pick.xxy), randomAt(corner + pick.yxy), randomAt(corner + pick.xyy), randomAt(corner + pick.yyy));
    vec4 slice = mix(near, far, blend.z);
    vec2 line = mix(slice.xz, slice.yw, blend.x);
    return mix(line.x, line.y, blend.y);
  }
`;

/** Makes a softly lit mesh, bent into shape by the given shader code. Its shadow is bent the same way. */
export function createReshapedMesh(
  geometry: BufferGeometry,
  reshaping: Reshaping,
  clock: Clock,
  side: Side,
): Mesh<BufferGeometry, MeshLambertMaterial> {
  const surface = new MeshLambertMaterial({ side });
  addShaderCode(surface, reshaping, clock, true);
  const shadow = new MeshDepthMaterial({ side });
  addShaderCode(shadow, reshaping, clock, false);

  const mesh = new Mesh(geometry, surface);
  mesh.customDepthMaterial = shadow;
  // three.js can't tell where the shader moves things to, so it must not skip shapes it thinks are off screen.
  mesh.frustumCulled = false;
  return mesh;
}

/** Slots the reshaping into three.js's own shader at the marked places. isLit is false for the shadow's shader. */
function addShaderCode(
  material: MeshLambertMaterial | MeshDepthMaterial,
  reshaping: Reshaping,
  clock: Clock,
  isLit: boolean,
): void {
  const { attributes, varyings, functions, colour, finish = "" } = reshaping;
  material.customProgramCacheKey = () => `${reshaping.name}-${isLit}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock);
    const vertexCode = shader.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = placeNormal(objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = placeCorner(transformed);");
    shader.vertexShader = [SHARED_VERTEX_CODE, attributes, varyings, functions, vertexCode].join("\n");
    if (isLit) {
      const fragmentCode = shader.fragmentShader
        .replace("#include <color_fragment>", colour)
        // By default the back of a thin shape is lit from behind. Petals and grass look softer lit the same on both sides.
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);")
        .replace("#include <opaque_fragment>", `${finish}\n#include <opaque_fragment>`);
      shader.fragmentShader = [SHARED_FRAGMENT_CODE, varyings, fragmentCode].join("\n");
    }
  };
}
