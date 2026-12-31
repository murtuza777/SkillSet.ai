'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Heading } from '../kit/heading';
import type { At } from '../kit/hud';
import { hush, sound } from '../sound';
import film from './chapters.json';
import { HELP, helpFor } from './help-text';

const { chapters } = film;
/** On a phone the film stands upright, and shows the game as it looks there. */
const upright = () => innerWidth < innerHeight;
const chapterAt = (seconds: number) => chapters.findLastIndex(({ at }) => at <= seconds + 0.05);

/** For everybody who would rather read. */
const Words = ({ at }: { at?: At }) => {
  const here = at && helpFor(at.flow, at.scene);
  const all = Object.entries(HELP.job).filter(([scene]) => scene !== 'code');
  return (
    <div className="in-words" tabIndex={0}>
      {here && <><h3>Now: {here.goal}</h3><p>{here.can.join(' ')} {here.good}</p></>}
      {all.filter(([, one]) => one !== here).map(([scene, { goal, can }]) => <div key={scene}><h3>{goal}</h3><p>{can.join(' ')}</p></div>)}
    </div>
  );
};

/** The whole game in one short film, made of the game itself. It opens at the part you are in. */
export const Film = ({ at, onClose }: { at?: At; onClose: () => void }) => {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [name] = useState(() => (upright() ? 'guide-tall' : 'guide'));
  const [reading, setReading] = useState(false);
  const [from] = useState(() => chapters.find(({ scenes }) => at && (scenes as string[]).includes(`${at.flow}/${at.scene}`))?.at ?? 0);
  const [now, setNow] = useState(chapterAt(from));
  const parts = useRef<HTMLOListElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  // On a phone the row of parts is longer than the screen.
  useEffect(() => {
    const row = parts.current, one = row?.children[now] as HTMLElement | undefined;
    if (row && one) row.scrollTo({ left: one.offsetLeft - (row.clientWidth - one.offsetWidth) / 2, behavior: 'smooth' });
  }, [now, reading]);
  // The game holds its breath while the film talks.
  useEffect(() => { hush(true); return () => hush(false); }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close.current(); return; }
      if (event.key === 'Tab') {
        const all = [...(box.current?.querySelectorAll<HTMLElement>('button, video, [tabindex="0"]') ?? [])];
        const [first, last] = [all[0], all.at(-1)];
        const inside = box.current?.contains(document.activeElement);
        if (!inside || document.activeElement === (event.shiftKey ? first : last)) { event.preventDefault(); (event.shiftKey ? last : first)?.focus(); }
        return;
      }
      event.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const start = useCallback((video: HTMLVideoElement | null) => {
    player.current = video;
    if (!video) return;
    video.currentTime = from;
    // Without a finger on the screen a browser may refuse sound. Then the big play button is there.
    void video.play().catch(() => undefined);
  }, [from]);
  const jump = (seconds: number) => { const video = player.current; if (!video) return; video.currentTime = seconds; void video.play().catch(() => undefined); };

  return createPortal(
    <div className="film" ref={box} role="dialog" aria-modal="true" aria-labelledby={id}>
      <header><Heading level="h2"><span id={id}>How to play</span></Heading><div className="pair"><button type="button" className="word" onClick={() => { sound('paper'); setReading(!reading); }}>{reading ? 'Watch it' : 'Read it'}</button><button type="button" className="word" onClick={onClose}>Close</button></div></header>
      {reading ? <Words at={at} /> : (
        <video ref={start} src={`/guide/${name}.mp4`} poster={`/guide/${name}.webp`} controls playsInline preload="auto" onTimeUpdate={({ currentTarget }) => setNow(chapterAt(currentTarget.currentTime))}>
          <track kind="captions" srcLang="en" label="English" src="/guide/guide.vtt" />
        </video>
      )}
      {!reading && <ol ref={parts} aria-label="Parts of the film">{chapters.map((one, i) => <li key={one.id}><button type="button" aria-current={i === now} onClick={() => jump(one.at)}>{one.name}</button></li>)}</ol>}
    </div>,
    document.body,
  );
};
