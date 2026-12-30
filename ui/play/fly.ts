import { stage } from '@/world/stage';

interface Spot { x: number; y: number }

/**
 * Sends a copy of a paper through the air, in an arc. The real one is already where it belongs,
 * so nothing depends on this: it is only the show. A click, Enter and a drag all end up here.
 */
export const fly = async (paper: HTMLElement, to: Spot, { back = false } = {}) => {
  if (stage().still || !paper.animate) return;
  const box = paper.getBoundingClientRect();
  const home = paper.closest('.scene') ?? document.body;
  const copy = paper.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.classList.add('flying');
  copy.classList.remove('gone');
  Object.assign(copy.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, transform: 'none' });
  home.append(copy);
  const dx = to.x - box.left - box.width / 2, dy = to.y - box.top - box.height / 2;
  const lift = Math.min(150, 60 + Math.hypot(dx, dy) * 0.16);
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, part = back ? 1 - t : t;
    const size = 1 - part ** 1.6 * 0.82;
    return { transform: `translate(${dx * part}px, ${dy * part - Math.sin(Math.PI * part) * lift}px) rotate(${part * (dx < 0 ? -34 : 34)}deg) scale(${size}, ${size * (1 - Math.max(0, part - 0.8) * 2.4)})` };
  });
  try {
    await copy.animate(frames, { duration: back ? 300 : 360, easing: back ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.35,.1,.5,1)', fill: 'forwards' }).finished;
  } catch {
    // The scene closed under it.
  }
  copy.remove();
};

/** The middle of an element, or where it would be when the world can not say. */
export const middle = (element: HTMLElement | null): Spot => {
  const box = element?.getBoundingClientRect();
  return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: innerWidth * 0.68, y: innerHeight * 0.4 };
};
