import { ACESFilmicToneMapping, Color, HalfFloatType, Mesh, MeshBasicMaterial, PCFShadowMap, PlaneGeometry, PMREMGenerator, Raycaster, Scene, UniformsUtils, UnsignedByteType, Vector2, Vector3, WebGLRenderer, type Object3D, type Texture } from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { loadAssets } from './assets';
import { Director, poseFor } from './director';
import { live } from './live';
import { makeGlow } from './paint';
import { placePins } from './pins';
import type { Kit, Place } from './place';
import { hear, setStage, stage, steering, useStage, type Place as PlaceName, type StageState } from './stage';
import { lower, Pulse, type Quality } from './tier';

/** How strong things glow, and how bright they must be for it. Strong lamps stand close to white things, and those must not burn. */
const GLOW = { far: [0.42, 0.92], near: [0.22, 1.6], studio: [0.3, 2.6] };
const glowOf = ({ place, shot }: StageState) => (place === 'studio' ? GLOW.studio : shot === 'title' || shot === 'drive' ? GLOW.far : GLOW.near);

/** Darker edges and a hint of film: everything pulls the eye to the middle. */
const LENS = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, dark: { value: 0.42 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vAt; uniform sampler2D tDiffuse; uniform float time, dark;
    void main() {
      vec4 color = texture2D(tDiffuse, vAt);
      vec2 off = (vAt - 0.5) * vec2(1.1, 1.0);
      color.rgb *= 1.0 - dark * smoothstep(0.32, 0.86, length(off));
      float grain = fract(sin(dot(vAt * 913.0 + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      color.rgb += grain * 0.007;
      gl_FragColor = color;
    }`,
};

export interface Engine {
  dispose: () => void;
  /** For tests and pictures: move time by hand. */
  step: (seconds: number, times?: number) => void;
  director: Director;
  places: Partial<Record<PlaceName, Place>>;
}

export type Build = (kit: Kit) => Promise<Partial<Record<PlaceName, Place>>> | Partial<Record<PlaceName, Place>>;

/** Draws the world into a canvas until it is told to stop. */
export const startEngine = async (canvas: HTMLCanvasElement, first: Quality, build: Build, later?: (kit: Kit, places: Partial<Record<PlaceName, Place>>) => Promise<void>): Promise<Engine> => {
  let quality = first;
  const renderer = new WebGLRenderer({ canvas, antialias: quality.tier !== 'low' && quality.tier !== 'still', powerPreference: 'high-performance', outputBufferType: quality.glow ? HalfFloatType : UnsignedByteType });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor('#071126');

  const assets = await loadAssets();
  await document.fonts?.load("64px 'Dela Gothic One'").catch(() => undefined);
  const director = new Director();
  const glow = makeGlow();
  const kit: Kit = { assets, glow, quality, director, renderer };
  const shine = sheen(renderer);
  const places: Partial<Record<PlaceName, Place>> = {};
  const add = (more: Partial<Record<PlaceName, Place>>) => {
    for (const [name, place] of Object.entries(more) as [PlaceName, Place][]) { place.scene.environment = shine; place.scene.environmentIntensity = 0.3; places[name] = place; }
  };
  add(await build(kit));

  let bloom: UnrealBloomPass | null = null;
  let lens: ShaderPass | null = null;
  if (quality.glow) {
    bloom = new UnrealBloomPass(new Vector2(512, 512), 0.42, 0.62, 0.92);
    lens = new ShaderPass({ ...LENS, uniforms: UniformsUtils.clone(LENS.uniforms) });
    renderer.setEffects([bloom, lens]);
  }

  let width = 0, height = 0;
  const size = () => {
    const box = canvas.parentElement!.getBoundingClientRect();
    if (Math.round(box.width) === width && Math.round(box.height) === height) return;
    width = Math.max(1, Math.round(box.width));
    height = Math.max(1, Math.round(box.height));
    Object.assign(live, { width, height });
    const most = quality.tier === 'high' ? 3.4e6 : quality.tier === 'mid' ? 2e6 : 1.1e6;
    renderer.setPixelRatio(Math.min(devicePixelRatio, quality.sharp, Math.sqrt(most / (width * height))));
    renderer.setSize(width, height, false);
    aim(stage(), 0);
  };

  let frameOf = '';
  /** Turns what the stage asks for into a camera flight. */
  const aim = (state: StageState, seconds = 0.95) => {
    const place = places[state.place];
    if (!place) return;
    const { frame } = place.frame(state);
    const cut = frameOf.split('/')[0] !== state.place;
    frameOf = `${state.place}/${state.shot}/${state.stop}`;
    director.still = state.still;
    director.go(poseFor(frame, width / height, state.free), cut ? 0 : seconds);
  };

  const pulse = new Pulse();
  let time = 0;
  let count = 0;
  const draw = (dt: number) => {
    const state = stage();
    const place = places[state.place];
    if (!place) return;
    time += dt;
    glow.time.value = time;
    if (frameOf !== `${state.place}/${state.shot}/${state.stop}`) aim(state, state.shot === 'drive' ? 1.3 : 0.95);
    place.update(dt, time, state);
    const { frame, moves } = place.frame(state);
    if (moves || frame.whole) director.follow(poseFor(frame, width / height, state.free), dt, moves ? 7 : 4.5);
    director.lean = { x: live.pointer.x, y: live.pointer.y };
    director.update(dt, time, width, height);
    placePins(director.camera, width, height);
    if (lens) lens.uniforms.time.value = time % 10;
    if (bloom) [bloom.strength, bloom.threshold] = glowOf(state);
    renderer.render(place.scene, director.camera);
    count++;
  };

  const step = (seconds: number, times = 1) => { for (let i = 0; i < times; i++) draw(seconds); };
  size();
  aim(stage(), 0);
  // The slow first pictures happen behind the title.
  step(1 / 60, 2);

  let running = true;
  let last = performance.now();
  let handle = 0;
  let wrong = 0;
  const still = quality.tier === 'still';
  const loop = (now: number) => {
    if (!running) return;
    const real = Math.max(0, (now - last) / 1000);
    last = now;
    try {
      draw(Math.min(0.05, real));
      wrong = 0;
    } catch (error) {
      // One bad picture must not stop the film. When nothing works any more, the page goes on without the world.
      if (wrong++ === 0) console.error(error);
      if (wrong > 90) { running = false; setStage({ works: false, ready: false }); return; }
    }
    if (!still && pulse.beat(real) && quality.tier !== 'low') {
      quality = lower(quality);
      renderer.setEffects([]);
      width = 0;
      size();
      pulse.pause();
    }
    handle = still ? window.setTimeout(() => requestAnimationFrame(loop), 260) : requestAnimationFrame(loop);
  };

  const stop = [
    useStage.subscribe((state, before) => {
      if (state.place !== before.place || state.shot !== before.shot) pulse.pause();
      places[state.place]?.change?.(state, before);
      if (state.place !== before.place) for (const [name, place] of Object.entries(places)) if (name !== state.place) place.change?.(state, before);
    }),
    hear('shake', (hard) => director.shake(hard)),
  ];

  const ray = new Raycaster();
  const at = new Vector2();
  const ground = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new MeshBasicMaterial());
  ground.updateMatrixWorld();
  const point = (event: PointerEvent) => {
    live.pointer.set((event.clientX / width) * 2 - 1, 1 - (event.clientY / height) * 2);
    at.copy(live.pointer);
    ray.setFromCamera(at, director.camera);
    const hit = ray.intersectObject(ground)[0];
    if (hit) live.aim.copy(hit.point);
    places[stage().place]?.hover?.(ray);
  };
  const press = (event: PointerEvent) => {
    // Only presses on the world itself, never through a button.
    if (event.target !== canvas) return;
    point(event);
    const { place, shot } = stage();
    const things = places[place]?.touch;
    const hit = things?.length ? ray.intersectObjects(things, true)[0] : undefined;
    let node: Object3D | null = hit?.object ?? null;
    while (node && !node.userData.touch) node = node.parent;
    if (node) (node.userData.touch as () => void)();
    else if (place === 'town' && shot === 'drive') steering.touch = { x: live.aim.x, z: live.aim.z };
  };
  const hide = () => {
    cancelAnimationFrame(handle);
    clearTimeout(handle);
    running = !document.hidden;
    if (running) { last = performance.now(); pulse.pause(); handle = requestAnimationFrame(loop); }
  };
  let lost = 0;
  const gone = (event: Event) => { event.preventDefault(); lost = window.setTimeout(() => setStage({ works: false, ready: false }), 3500); };
  const back = () => clearTimeout(lost);
  window.addEventListener('pointermove', point, { passive: true });
  window.addEventListener('pointerdown', press);
  document.addEventListener('visibilitychange', hide);
  canvas.addEventListener('webglcontextlost', gone);
  canvas.addEventListener('webglcontextrestored', back);
  const watch = new ResizeObserver(size);
  watch.observe(canvas.parentElement!);

  setStage({ ready: true, works: true });
  document.documentElement.dataset.world = 'ready';
  handle = requestAnimationFrame(loop);
  void later?.(kit, places).then(() => {
    add(places);
    const state = stage();
    // Somebody may already be waiting for this place.
    if (places[state.place] && !frameOf.startsWith(state.place)) { places[state.place]!.change?.(state, state); aim(state, 0); }
    pulse.pause();
  });

  return {
    step, director, places,
    dispose: () => {
      running = false;
      cancelAnimationFrame(handle);
      clearTimeout(handle);
      stop.forEach((end) => end());
      watch.disconnect();
      window.removeEventListener('pointermove', point);
      window.removeEventListener('pointerdown', press);
      document.removeEventListener('visibilitychange', hide);
      canvas.removeEventListener('webglcontextlost', gone);
      canvas.removeEventListener('webglcontextrestored', back);
      delete document.documentElement.dataset.world;
      renderer.dispose();
      void count;
    },
  };
};

/** What shiny things mirror: a blue night and two warm strips of light. */
const sheen = (renderer: WebGLRenderer): Texture => {
  const room = new Scene();
  room.background = new Color('#0b2430');
  const card = (color: string, power: number, wide: number, high: number, at: [number, number, number]) => {
    const mesh = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: 2 }));
    mesh.position.copy(new Vector3(...at));
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  card('#9fd3ff', 6, 8, 3, [-6, 7, -3]);
  card('#ffb765', 5, 14, 1.4, [0, 0.4, 9]);
  card('#ffb765', 3, 14, 1.2, [9, 0.6, -2]);
  const maker = new PMREMGenerator(renderer);
  const { texture } = maker.fromScene(room, 0.04);
  maker.dispose();
  return texture;
};
