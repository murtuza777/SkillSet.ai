'use client';

import { useEffect, useRef } from 'react';

import { setStage, stage, useStage, type StageState } from '@/world/stage';

/** Who has no 3D, or still waits for it, sees a photo of the same place. */
const photoOf = ({ place, shot, stop, look, power, machine }: StageState) => {
  if (place === 'town') {
    if (shot === 'title' || shot === 'drive') return shot === 'title' ? 'town' : 'street';
    const usual = { rosa: 'rosa', theo: 'theo', mina: 'mina', post: 'ines', workshop: 'omar', walt: 'walt' }[stop];
    // The page writes the words onto the board in these two pictures.
    if (shot === 'marquee' || (shot === 'later' && stop === 'walt')) return innerWidth < innerHeight ? 'client-walt' : 'marquee';
    return look && look !== usual ? 'street' : `client-${usual}`;
  }
  if (!power) return 'dark';
  if (shot === 'quill' || shot === 'ledger' || shot === 'press') return shot;
  return machine && shot !== 'room' && shot !== 'shelf' ? `machine-${machine.family}` : 'studio';
};

/** Says which part of the screen the words leave free, so the camera can put the machine there. Every panel cuts off the side where it costs least. */
const measure = () => {
  let [left, top, right, bottom] = [0, 0, innerWidth, innerHeight];
  const panels = [...document.querySelectorAll('[data-over]')].map((panel) => panel.getBoundingClientRect()).filter(({ width, height }) => width > 1 && height > 1);
  for (const box of panels.sort((a, b) => b.width * b.height - a.width * a.height)) {
    if (box.right <= left || box.left >= right || box.bottom <= top || box.top >= bottom) continue;
    const cuts = [[box.right, top, right, bottom], [left, box.bottom, right, bottom], [left, top, box.left, bottom], [left, top, right, box.top]];
    const room = ([a, b, c, d]: number[]) => Math.max(0, c - a) * Math.max(0, d - b);
    [left, top, right, bottom] = cuts.reduce((best, cut) => (room(cut) > room(best) ? cut : best));
  }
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
      {!live && <i className={`photo ${shaken ? 'shaken' : ''}`} key={photo} style={{ backgroundImage: `url(/world/${photo}.webp)`, backgroundPosition: `${photo.startsWith('client') ? 16 : { quill: 84, ledger: 64, marquee: 14 }[photo] ?? 50}% 50%` }} />}
      <canvas ref={canvas} />
    </div>
  );
};
