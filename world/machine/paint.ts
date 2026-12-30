import { AdditiveBlending, CanvasTexture, Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';

import { toyPaint } from '../paint';
import type { Kit } from '../place';

/**
 * One paint for all toy parts. The `light` number of a corner says what it is made of:
 *   0 enamel   -1 takes the colour of its copy   -2 metal   -3 a bulb, the colour of its copy is its light
 *   1 and up   a lamp: how bright it shines is `lamps[number]`, so one mesh can hold many lamps.
 */
export const COPY = -1;
export const METAL = -2;
export const BULB = -3;
/** Which lamp is which. Families may use the last ones as they like. */
export const LAMP = { base: 1, mast: 2, window: 3, moon: 4, ring: 5, sleepy: 6, go: 7, back: 8, door: 9, hut: 10, here: 11, london: 12, page: 13, card: 14 } as const;

export interface Paints {
  toy: MeshStandardMaterial;
  /** For models from the toy box. */
  sheet: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  /** Light you can see: beams and shine on the floor. Colour per corner. */
  shine: MeshBasicMaterial;
  lamps: Float32Array;
  /** 0 to 1: how much current the whole machine has. */
  power: { value: number };
  /** 0 is worn, 1 is freshly painted. */
  fresh: { value: number };
  /** Height of the board in the world, for soft shade at the feet of things. */
  floor: { value: number };
}

export const makePaints = (kit: Kit): Paints => {
  const lamps = new Float32Array(16).fill(1);
  const power = { value: 1 }, fresh = { value: 1 }, floor = { value: 0 };
  const toy = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0 });
  toy.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uLamps: { value: lamps }, uPower: power, uFresh: fresh, uFloor: floor });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float light;\nvarying float vLight;\nvarying float vHigh;\nuniform float uFloor;')
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          if (light > -0.5 || abs(light + 2.0) < 0.5) vColor.rgb = color;
        #endif
        vLight = light;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 stands = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          stands = instanceMatrix * stands;
        #endif
        vHigh = (modelMatrix * stands).y - uFloor;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLamps[16];\nuniform float uPower, uFresh;\nvarying float vLight;\nvarying float vHigh;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        int lamp = vLight > 0.5 ? int(vLight + 0.5) : 0;
        float lit = lamp > 0 ? uLamps[lamp] * uPower : 0.0;
        if (lamp > 0) diffuseColor.rgb *= mix(0.2, 1.0, min(1.0, lit));
        else if (vLight > -2.5) {
          // Only the machine itself gets old, never the things that run through it.
          float worn = abs(vLight + 1.0) < 0.5 ? 1.0 : uFresh;
          float grey = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb = mix(mix(vec3(grey), diffuseColor.rgb, 0.8) * 0.88, diffuseColor.rgb, worn);
          if (vHigh > 0.004) diffuseColor.rgb *= mix(0.7, 1.0, smoothstep(0.0, 0.2, vHigh));
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (abs(vLight + 2.0) < 0.5) roughnessFactor = 0.32;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (abs(vLight + 2.0) < 0.5) metalnessFactor = 0.75;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * lit;
        if (vLight < -2.5) totalEmissiveRadiance += diffuseColor.rgb;
        // A thin cool edge, as if a window were behind every toy.
        float edge = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);
        totalEmissiveRadiance += vec3(0.1, 0.27, 0.27) * edge * (0.15 + 0.85 * uPower);`);
  };
  toy.customProgramCacheKey = () => 'machine-toy-1';

  const glass = new MeshStandardMaterial({ color: '#d5f3f1', transparent: true, opacity: 0.62, roughness: 0.05, metalness: 0, envMapIntensity: 3, depthWrite: false });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - saturate(abs(dot(normalize(vNormal), normalize(vViewPosition)))), 2.2);
      diffuseColor.a *= 0.2 + 0.8 * rim;
      #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => 'machine-glass-1';

  // The street lamps of the town must not shine in here, so this one has its own power and no lamp picture.
  const sheet = toyPaint({ ...kit.glow, power, area: { value: new Vector3(0, 0, 0) } }, kit.assets.toySheet);
  const shine = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  return { toy, sheet, glass, shine, lamps, power, fresh, floor };
};

/** Orders, people and days, always in the same colours. */
export const WISH = ['#ffc83d', '#4d8dff', '#5fd6b0', '#fff0cf'];
export const UNKNOWN = '#8a93a3';
export const wishColor = (wish: number) => (wish > 0 ? WISH[(wish - 1) % 4] : UNKNOWN);
export const PERSON: Record<string, string> = { You: '#ffc83d', Ana: '#4d8dff', 'Mr Hill': '#5fd6b0' };
export const personColor = (who: string) => PERSON[who] ?? UNKNOWN;
export const DAY: Record<string, string> = { Mon: '#ff9f6b', Tue: '#8fd06a', Wed: '#5fd6b0', Thu: '#4d8dff', Fri: '#ffc83d', Sat: '#b08cff', Sun: '#fff0cf' };
export const dayColor = (day: string) => DAY[day] ?? UNKNOWN;

export const INK = '#0b2733', CREAM = '#f8ead0', PAPER = '#fff6e0', TEAL = '#2b8c86', DEEP = '#1e5c6b', BRASS = '#d9a24a', PLUM = '#7a5bb5', WOOD = '#c69a66', STEEL = '#8fa5ad', MINT = '#3ec6a4', TOMATO = '#e4503a';

const spot = (() => {
  let picture: CanvasTexture | null = null;
  return () => {
    if (picture) return picture;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const pen = canvas.getContext('2d')!;
    const soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    soft.addColorStop(0, '#fff');
    soft.addColorStop(0.25, '#888');
    soft.addColorStop(0.6, '#1d1d1d');
    soft.addColorStop(1, '#000');
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 64, 64);
    return (picture = new CanvasTexture(canvas));
  };
})();
/** A soft round shine that adds light. Tinted per copy. */
export const haloPaint = () => {
  const paint = new MeshBasicMaterial({ map: spot(), transparent: true, blending: AdditiveBlending, depthWrite: false, color: new Color('#ffffff') });
  // Always turned to the camera, whatever the parents do.
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float wide = length(instanceMatrix[0].xyz);
      mvPosition.xyz += vec3(position.xy * wide, 0.0) + normalize(-mvPosition.xyz) * wide * 0.3;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  paint.customProgramCacheKey = () => 'machine-halo-1';
  return paint;
};
