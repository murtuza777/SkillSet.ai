import { MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

import { poseFor, type Frame } from '@/world/director';

const shot: Frame = { at: new Vector3(), yaw: 0, pitch: 0, lens: 28, high: 2.1, across: 2.1, wide: [0.5, 0.5], tall: [0.5, 0.5] };
/** How much of the world fits from left to right, at the subject. */
const width = (frame: Frame, aspect: number) => { const { far, lens } = poseFor(frame, aspect); return 2 * far * Math.tan(MathUtils.degToRad(lens) / 2) * aspect; };
// From a long phone to a very wide window.
const screens = [0.462, 0.56, 0.75, 0.99, 1, 1.3, 1.78, 2.4];

describe('the camera', () => {
  it('shows the whole subject on every shape of screen', () => {
    for (const aspect of screens) expect(width(shot, aspect)).toBeGreaterThanOrEqual(2.09);
  });

  it('never backs into the houses across the street, and still shows everything', () => {
    for (const aspect of screens) {
      const close = { ...shot, most: 2.3 };
      expect(poseFor(close, aspect).far).toBeLessThanOrEqual(2.31);
      expect(width(close, aspect)).toBeGreaterThanOrEqual(2.09);
    }
  });
});
