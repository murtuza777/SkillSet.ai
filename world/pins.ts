import { Vector3, type Camera } from 'three';

/** Words that stick to things in the world: the page gives an element, the world gives a spot. */
const spots = new Map<string, () => Vector3 | null>();
const pinned = new Map<string, Set<HTMLElement>>();
const at = new Vector3();

/** The world says where something is. */
export const spot = (id: string, where: () => Vector3 | null) => { spots.set(id, where); };

/** For a `ref`: keeps this element on that spot. */
export const pin = (id: string) => (element: HTMLElement | null) => {
  if (!element) return;
  const all = pinned.get(id) ?? new Set();
  pinned.set(id, all.add(element));
  return () => { all.delete(element); };
};

export const placePins = (camera: Camera, width: number, height: number) => {
  for (const [id, elements] of pinned) {
    if (!elements.size) continue;
    const where = spots.get(id)?.();
    const seen = where && at.copy(where).project(camera).z < 1 && Math.abs(at.x) < 1.2 && Math.abs(at.y) < 1.2;
    for (const element of elements) {
      element.dataset.seen = seen ? 'yes' : 'no';
      if (seen) element.style.translate = `${(((at.x + 1) / 2) * width).toFixed(1)}px ${(((1 - at.y) / 2) * height).toFixed(1)}px`;
    }
  }
};
