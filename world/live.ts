import { Vector2, Vector3 } from 'three';

/** Numbers that change with every picture. Read them, never put them in React. */
export const live = {
  /** The pointer, -1 to 1 from the middle of the screen. */
  pointer: new Vector2(),
  /** Where the pointer hits the ground or the thing in front of the camera. */
  aim: new Vector3(),
  /** The van. */
  van: { x: 0, z: 0, speed: 0, drift: false },
  /** How loud the person who is talking is right now, 0 to 1. The sound code writes it. */
  voice: 0,
  width: 1,
  height: 1,
};
