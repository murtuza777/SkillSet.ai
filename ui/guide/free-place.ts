/** A rectangle on the screen, in pixels. */
export interface Box { x: number; y: number; w: number; h: number }
/** Something that is better not covered, and how bad it would be. */
export interface Thing extends Box { weight: number }

const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const gap = (a: Box, b: Box) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
const EDGE = 8, STEP = 14;

/** How much a sentence at this spot would be in the way. */
export const costAt = (spot: Box, target: Box, things: Thing[]) => things.reduce((sum, thing) => sum + over(spot, thing) * thing.weight, 0) + gap(spot, target) * 14;

/**
 * Finds the free place next to the thing it talks about. Every screen and every phone is laid out in another way,
 * so it looks instead of knowing. It stays where it is until another place is clearly better.
 */
export const freePlace = (size: { w: number; h: number }, target: Box, things: Thing[], screen: { w: number; h: number }, old?: { x: number; y: number } | null) => {
  const right = Math.max(EDGE, screen.w - size.w - EDGE), bottom = Math.max(EDGE, screen.h - size.h - EDGE);
  const steps = (end: number) => [...Array.from({ length: Math.ceil((end - EDGE) / STEP) }, (_, i) => EDGE + i * STEP), end];
  let best = { x: EDGE, y: EDGE, cost: Infinity };
  for (const y of steps(bottom)) for (const x of steps(right)) {
    const cost = costAt({ x, y, ...size }, target, things);
    if (cost < best.cost) best = { x, y, cost };
  }
  if (old && old.x <= right && old.y <= bottom && costAt({ ...old, ...size }, target, things) < best.cost * 1.6 + 900) return old;
  return { x: best.x, y: best.y };
};
