import { BackSide, Color, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';

import type { Glow } from './paint';

export const NIGHT = { top: '#05101f', mid: '#0c2f49', low: '#1d6070', glow: '#c9783f', haze: '#123a4a', sea: '#0a2c40' };

/** The night above and around: one ball seen from inside, with stars and a moon in the shader. */
export const makeSky = (moon: Vector3) => {
  const paint = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new Color(NIGHT.top) }, mid: { value: new Color(NIGHT.mid) }, low: { value: new Color(NIGHT.low) }, glow: { value: new Color(NIGHT.glow) }, moon: { value: moon.clone().normalize() }, time: { value: 0 } },
    vertexShader: `varying vec3 vWay; void main() { vWay = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vWay; uniform vec3 top, mid, low, glow, moon; uniform float time;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 way = normalize(vWay);
        float h = clamp(way.y, 0.0, 1.0);
        // A thin warm line where the sun went down, then teal, then ink.
        vec3 color = mix(glow, low, smoothstep(0.0, 0.055, h));
        color = mix(color, mid, smoothstep(0.06, 0.26, h));
        color = mix(color, top, smoothstep(0.22, 0.7, h));
        vec3 cell = floor(way * 95.0);
        float pick = hash(cell);
        float far = length(fract(way * 95.0) - 0.5);
        float star = step(0.984, pick) * smoothstep(0.34, 0.0, far) * smoothstep(0.06, 0.24, h);
        color += vec3(0.85, 0.92, 1.0) * star * (0.6 + 0.4 * sin(time * (1.0 + pick * 3.0) + pick * 80.0)) * 1.3;
        float d = distance(way, moon);
        color += vec3(0.55, 0.7, 1.0) * 0.32 * exp(-d * 7.0);
        float face = smoothstep(0.085, 0.079, d);
        vec3 spots = vec3(1.0) - 0.12 * step(0.55, hash(floor(way * 55.0)));
        color = mix(color, vec3(1.0, 0.95, 0.82) * 1.25 * spots, face);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(90, 32, 20), paint);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return { sky, tick: (time: number) => { paint.uniforms.time.value = time; } };
};

/** The sea: slow swell, a moon path, and the lamps of the quay smeared over the water. */
export const makeSea = (glow: Glow, shore: number) => {
  const paint = new ShaderMaterial({
    uniforms: { time: glow.time, lamps: glow.lamps, area: glow.area, power: glow.power, deep: { value: new Color(NIGHT.sea) }, haze: { value: new Color(NIGHT.haze) }, shore: { value: shore } },
    vertexShader: `varying vec3 vSpot; uniform float time; void main() { vec4 p = modelMatrix * vec4(position, 1.0); p.y += sin(p.x * 0.9 + time) * 0.03 + sin(p.z * 1.3 - time * 0.8) * 0.03; vSpot = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `
      varying vec3 vSpot; uniform float time, power, shore; uniform sampler2D lamps; uniform vec3 area, deep, haze;
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = i.x + i.y * 57.0;
        float a = fract(sin(n) * 43758.5), b = fract(sin(n + 1.0) * 43758.5), c = fract(sin(n + 57.0) * 43758.5), d = fract(sin(n + 58.0) * 43758.5);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      void main() {
        vec2 p = vSpot.xz;
        float wave = noise(p * vec2(1.5, 7.5) + vec2(time * 0.35, -time * 0.55)) * 0.4 + noise(p * vec2(4.2, 19.0) - vec2(time * 0.7, time * 0.4)) * 0.36 + noise(p * vec2(9.0, 41.0) + time * 0.6) * 0.24;
        vec3 color = deep * (0.75 + 0.5 * wave);
        float crest = smoothstep(0.71, 0.8, wave);
        color += vec3(0.32, 0.55, 0.66) * crest * 0.22;
        // moon path
        float drift = (p.x + 6.0 + (p.y - shore) * 0.12) / (1.6 + max(0.0, p.y - shore) * 0.16);
        float path = exp(-drift * drift);
        color += vec3(0.75, 0.85, 1.0) * path * smoothstep(0.54, 0.74, wave) * 0.5;
        // lamps on the quay, mirrored and drawn long
        float out1 = p.y - shore;
        if (out1 > 0.0) {
          vec2 mirror = vec2(p.x + (wave - 0.5) * 0.7, shore - 0.9 - out1 * 0.18);
          vec3 lamp = texture2D(lamps, (mirror - area.xy) * area.z).rgb;
          color += lamp * exp(-out1 * 0.5) * smoothstep(0.5, 0.74, wave) * 0.34 * power;
        }
        float foam = (1.0 - smoothstep(0.0, 0.35, abs(out1) - 0.05 - 0.1 * sin(p.x * 3.0 + time * 1.4))) * step(0.0, out1) * step(abs(p.x), 15.6);
        color = mix(color, vec3(0.7, 0.86, 0.95), foam * 0.22);
        float far = smoothstep(26.0, 70.0, distance(cameraPosition, vSpot));
        gl_FragColor = vec4(mix(color, haze, far), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sea = new Mesh(new PlaneGeometry(150, 150, 60, 60).rotateX(-Math.PI / 2), paint);
  sea.position.y = -0.42;
  return sea;
};
