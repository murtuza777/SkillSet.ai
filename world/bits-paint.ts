import { MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';

import type { Glow } from './paint';

/** The paint for things from `shapes.ts`: colour per corner, `light` makes a part shine by itself. */
export const bitsPaint = (glow?: Glow, options: MeshStandardMaterialParameters = {}) => {
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.02, ...options });
  const power = glow?.power ?? { value: 1 };
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.uPower = power;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float light;\nvarying float vLight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uPower;\nvarying float vLight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vLight * uPower;');
  };
  paint.customProgramCacheKey = () => 'bits-paint-2';
  return paint;
};
