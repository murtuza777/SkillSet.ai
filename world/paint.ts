import { CanvasTexture, Color, LinearFilter, MathUtils, MeshStandardMaterial, NoColorSpace, Vector3, Vector4, type IUniform, type MeshStandardMaterialParameters, type Texture } from 'three';

/**
 * One paint for every still thing. It adds what a plain material cannot do:
 *  - soft shade in corners (baked, in `info.r`),
 *  - windows and lamps that light up one by one (`info.g` is a number per window),
 *  - light from any number of street lamps, read from one small picture seen from above,
 *  - houses that duck when they stand between the camera and the van, and wobble when it hits them.
 */
export interface Glow {
  /** How much of the town has power. Lights come on from the middle, 0 to 1. */
  power: IUniform<number>;
  time: IUniform<number>;
  lamps: IUniform<Texture>;
  /** x, z of the corner and 1 / width of the lamp picture. */
  area: IUniform<Vector3>;
  /** Where the van is, as x and z, and the way from there to the camera. */
  hero: IUniform<Vector4>;
  duck: IUniform<number>;
  /** The last bump: x, z, seconds ago, how hard. */
  bump: IUniform<Vector4>;
}

const nothing = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  return new CanvasTexture(canvas);
};

export const makeGlow = (): Glow => ({
  power: { value: 1 }, time: { value: 0 }, lamps: { value: nothing() }, area: { value: new Vector3(0, 0, 0) },
  hero: { value: new Vector4(0, 0, 0, 1) }, duck: { value: 0 }, bump: { value: new Vector4(0, 0, 99, 0) },
});

export const toyPaint = (glow: Glow, sheet: Texture | null, options: MeshStandardMaterialParameters = {}, house = false) => {
  const paint = new MeshStandardMaterial({ map: sheet, roughness: 0.82, metalness: 0, ...options });
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPower: glow.power, uTime: glow.time, uLamps: glow.lamps, uArea: glow.area, uHero: glow.hero, uDuck: glow.duck, uBump: glow.bump });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 info;
        varying vec4 vInfo;
        varying vec3 vSpot;
        varying float vSeed;
        uniform vec4 uHero, uBump;
        uniform float uDuck;`)
      .replace('#include <begin_vertex>', house ? `#include <begin_vertex>
        {
          vec2 base = modelMatrix[3].xz;
          #ifdef USE_INSTANCING
            base += instanceMatrix[3].xz;
          #endif
          vec2 off = base - uHero.xy;
          float along = dot(off, uHero.zw);
          float across = abs(dot(off, vec2(-uHero.w, uHero.z)));
          float duck = uDuck * (1.0 - smoothstep(1.15, 1.9, across)) * smoothstep(0.35, 1.1, along) * (1.0 - smoothstep(2.9, 4.0, along));
          transformed.y *= mix(1.0, 0.24, duck);
          transformed.xz *= 1.0 + 0.06 * duck;
          float hit = uBump.w * exp(-uBump.z * 5.0) * step(distance(base, uBump.xy), 1.5);
          transformed.xz += vec2(sin(uBump.z * 34.0), cos(uBump.z * 29.0)) * hit * transformed.y * 0.05;
        }` : '#include <begin_vertex>')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vInfo = info;
        vec4 spot = vec4(transformed, 1.0);
        vec3 home = vec3(0.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix * spot;
          home = instanceMatrix[3].xyz;
        #endif
        spot = modelMatrix * spot;
        home += modelMatrix[3].xyz;
        vSpot = spot.xyz;
        vSeed = fract(sin(dot(home.xz, vec2(12.9898, 78.233))) * 43758.5453);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uPower, uTime;
        uniform sampler2D uLamps;
        uniform vec3 uArea;
        varying vec4 vInfo;
        varying vec3 vSpot;
        varying float vSeed;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(0.24, 0.26, 0.42), vec3(1.0), smoothstep(0.0, 0.95, vInfo.r));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float wave = smoothstep(0.0, 0.08, uPower * 1.25 - length(vSpot.xz) / 26.0 * 0.9 - 0.02);
        if (vInfo.b > 0.75) {
          float dice = fract(vInfo.g * 91.7 + vSeed * 17.3);
          float lit = step(0.42, dice) * wave;
          vec3 warm = mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.8, 0.45), fract(dice * 13.0));
          float screenBlue = step(0.94, dice);
          warm = mix(warm, vec3(0.35, 0.62, 1.0) * (0.7 + 0.3 * sin(uTime * 9.0 + dice * 60.0) * sin(uTime * 3.7)), screenBlue);
          diffuseColor.rgb = mix(vec3(0.05, 0.09, 0.14), diffuseColor.rgb, 0.12);
          totalEmissiveRadiance += warm * lit * (1.1 + 0.5 * fract(dice * 7.0)) * smoothstep(0.7, 0.98, vInfo.b);
        } else if (vInfo.b > 0.25) {
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.34) * 2.2 * wave;
        }
        if (uArea.z > 0.0) {
          vec2 on = (vSpot.xz - uArea.xy) * uArea.z;
          vec3 pool = texture2D(uLamps, on).rgb;
          float step1 = 0.006;
          float gx = texture2D(uLamps, on + vec2(step1, 0.0)).r - pool.r;
          float gz = texture2D(uLamps, on + vec2(0.0, step1)).r - pool.r;
          vec3 toward = normalize(vec3(gx, 0.03, gz) + 1e-5);
          vec3 facing = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
          float lean = max(0.0, dot(facing, normalize(toward + vec3(0.0, 0.9, 0.0))));
          float high = 1.0 - smoothstep(0.7, 2.6, vSpot.y);
          totalEmissiveRadiance += diffuseColor.rgb * pool * lean * high * wave * 2.6;
        }`);
  };
  paint.customProgramCacheKey = () => (house ? 'toy-paint-house' : 'toy-paint');
  return paint;
};

/** How low a house stands right now: 1 is as built. The same sum as in the paint, for the things on a house that are not painted with it. */
export const lowered = ({ hero, duck }: Glow, x: number, z: number) => {
  if (duck.value < 0.001) return 1;
  const { x: hx, y: hz, z: ax, w: az } = hero.value;
  const [dx, dz] = [x - hx, z - hz];
  const along = dx * ax + dz * az, across = Math.abs(dz * ax - dx * az);
  return 1 - 0.76 * duck.value * (1 - MathUtils.smoothstep(across, 1.15, 1.9)) * MathUtils.smoothstep(along, 0.35, 1.1) * (1 - MathUtils.smoothstep(along, 2.9, 4));
};

/** Draws all lamps of a place into one picture, seen from above. */
export const lampPicture = (lamps: { at: [number, number]; size: number; color: string; strength?: number }[], corner: [number, number], width: number, pixels = 512) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, pixels, pixels);
  pen.globalCompositeOperation = 'lighter';
  const scale = pixels / width;
  const tint = new Color();
  for (const { at, size, color, strength = 1 } of lamps) {
    const [x, y, r] = [(at[0] - corner[0]) * scale, (at[1] - corner[1]) * scale, size * scale];
    const light = pen.createRadialGradient(x, y, 0, x, y, r);
    tint.set(color);
    const step = (part: number) => `rgba(${Math.round(tint.r * 255)}, ${Math.round(tint.g * 255)}, ${Math.round(tint.b * 255)}, ${(part * strength).toFixed(3)})`;
    light.addColorStop(0, step(0.95));
    light.addColorStop(0.25, step(0.55));
    light.addColorStop(0.55, step(0.18));
    light.addColorStop(1, step(0));
    pen.fillStyle = light;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const picture = new CanvasTexture(canvas);
  picture.flipY = false;
  picture.colorSpace = NoColorSpace;
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.generateMipmaps = false;
  return picture;
};
