import { startEngine } from './engine';
import { Studio } from './studio';
import type { Quality } from './tier';
import { Town } from './town';

/** The town is ready first. The studio is built while people look at it. */
export const openWorld = (canvas: HTMLCanvasElement, quality: Quality) =>
  startEngine(canvas, quality, (kit) => ({ town: new Town(kit) }), async (kit, places) => {
    await new Promise((go) => setTimeout(go, 120));
    places.studio = new Studio(kit);
  });
