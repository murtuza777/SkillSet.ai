'use client';

import { useEffect, useRef } from 'react';

import { setStage, stage, useStage, type StageState, type StopId } from '@/world/stage';

/** Who has no 3D, or still waits for it, sees a photo of the same place. */
const photoOf = ({ place, shot, stop, look, power, machine }: StageState) => {
  if (place === 'town') {
    if (shot === 'title' || shot === 'drive') return shot === 'title' ? 'town' : 'street';
    const usual = ({ rosa: 'rosa', theo: 'theo', mina: 'mina', post: 'ines', workshop: 'omar', walt: 'walt', june: 'june' } as Partial<Record<StopId, string>>)[stop];
    // The page writes the words onto the board in these two pictures.
    if (shot === 'marquee' || (shot === 'later' && stop === 'walt')) return innerWidth < innerHeight ? 'client-walt' : 'marquee';
    // Whoever calls stands at a door of that size, and the page says who it is.
    const door = ({ shop: 'door-shop', mid: 'door-office', big: 'door-tower' } as Record<string, string>)[stop.replace(/\d$/, '')];
    return door ?? (!usual || (look && look !== usual) ? 'street' : `client-${usual}`);
  }
  if (!power) return 'dark';
  if (shot === 'quill' || shot === 'ledger' || shot === 'press') return shot;
  return machine && shot !== 'room' && shot !== 'shelf' ? `machine-${machine.family}` : 'studio';
};

type Box = [left: number, top: number, right: number, bottom: number];
const room = ([left, top, right, bottom]: Box) => Math.max(0, right - left) * Math.max(0, bottom - top);

/** The largest empty part. Every panel cuts off one of four sides, and all ways are tried: on a phone the best first cut can be the wrong one. */
const largest = (box: Box, [panel, ...rest]: DOMRect[]): Box => {
  if (!panel) return box;
  const [left, top, right, bottom] = box;
  if (panel.right <= left || panel.left >= right || panel.bottom <= top || panel.top >= bottom) return largest(box, rest);
  const cuts: Box[] = [[panel.right, top, right, bottom], [left, panel.bottom, right, bottom], [left, top, panel.left, bottom], [left, top, right, panel.top]];
  return cuts.filter((cut) => room(cut) > 0).map((cut) => largest(cut, rest)).reduce((best, one) => (room(one) > room(best) ? one : best), [left, top, left, top]);
};

/** Says which part of the screen the words leave free, so the camera can put the machine there. */
const measure = () => {
  // On a phone the bench has no box of its own, but its levers do.
  const panels = [...document.querySelectorAll('[data-over], [data-over] .levers')].map((panel) => panel.getBoundingClientRect()).filter(({ width, height }) => width > 1 && height > 1);
  const [left, top, right, bottom] = largest([0, 0, innerWidth, innerHeight], panels);
  const part = (value: number, of: number) => Math.round((value / of) * 100) / 100;
  const free = { left: part(left, innerWidth), top: part(top, innerHeight), right: part(right, innerWidth), bottom: part(bottom, innerHeight) };
  if (JSON.stringify(free) !== JSON.stringify(stage().free)) setStage({ free });
};

/** The live world behind everything. When a computer can not draw it, a picture of it hangs there. */
export const WorldView = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ready, works } = useStage();
  const photo = useStage(photoOf);
  const shaken = useStage(({ bug }) => bug?.state === 'out');

  useEffect(() => {
    let here = true;
    let end = () => {};
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const calm = () => setStage({ still: quiet.matches });
    calm();
    quiet.addEventListener('change', calm);
    void (async () => {
      try {
        const { pickQuality } = await import('@/world/tier');
        const quality = pickQuality();
        if (!quality) throw new Error('No 3D here');
        const { openWorld } = await import('@/world/world');
        if (!here || !canvas.current) return;
        const engine = await openWorld(canvas.current, quality);
        if (here) end = engine.dispose;
        else engine.dispose();
      } catch (error) {
        console.warn('The 3D world stays off.', error);
        if (here) setStage({ works: false, ready: false });
      }
    })();
    return () => { here = false; quiet.removeEventListener('change', calm); end(); setStage({ ready: false }); };
  }, []);

  const live = works && ready;
  useEffect(() => {
    if (!live) return;
    const look = setInterval(measure, 150);
    return () => clearInterval(look);
  }, [live]);
  return (
    <div className={`world ${live ? 'ready' : ''} ${works ? '' : 'flat'}`} aria-hidden="true">
      {!live && <i className={`photo ${shaken ? 'shaken' : ''}`} key={photo} style={{ backgroundImage: `url(/world/${photo}.webp)`, backgroundPosition: `${photo.startsWith('client') ? 16 : photo.startsWith('door') ? 27 : { quill: 84, ledger: 64, marquee: 14 }[photo] ?? 50}% 50%` }} />}
      <canvas ref={canvas} />
    </div>
  );
};
