import type { Object3D, Raycaster, Scene, WebGLRenderer } from 'three';

import type { Assets } from './assets';
import type { Director, Frame } from './director';
import type { Glow } from './paint';
import type { Quality } from './tier';
import type { StageState } from './stage';

export interface Kit { assets: Assets; glow: Glow; quality: Quality; director: Director; renderer: WebGLRenderer }

/** A place in the world. The engine draws one at a time. */
export interface Place {
  scene: Scene;
  /** The camera for what the stage asks. `moves` means: follow it, it changes all the time. */
  frame: (state: StageState) => { frame: Frame; moves?: boolean };
  /** Called with every picture while this place is on the screen. */
  update: (dt: number, time: number, state: StageState) => void;
  /** The stage says something new. */
  change?: (state: StageState, before: StageState) => void;
  /** Things a pointer can touch: `userData.touch` is called with a click. */
  touch?: Object3D[];
  hover?: (ray: Raycaster) => void;
}
