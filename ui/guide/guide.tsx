'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { Size } from '@/game/types';
import { pin } from '@/world/pins';
import { hear, setStage, stage, steering } from '@/world/stage';

import { soon, speak } from '../sound/speech';
import { save, savedNow, useSaved } from '../store';
import { RadioFace, ScoutFace } from './faces';
import { freePlace, type Box, type Thing } from './free-place';
import { leads, lessonsAt, type Flow, type Lesson } from './lessons';
import { LINES, type GuideLine, type LineId, type Words } from './lines';
import { around, Ring, useAround } from './ring';

import '@/app/css/guide.css';

const still = () => stage().still || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The first words of a screen come this fast, also while somebody else is talking. */
const SOON = 350;
/** A new step comes this long after the last touch. */
const AFTER = 500;
/** Nobody does anything for so long? Then the hint, a louder ring, and the thing itself moves. */
const LONG = 8000;
/** After the first jobs the guide only comes when somebody is stuck. With something new that is sooner. */
const STUCK = 20_000, STUCK_NEW = 7000;
/** After somebody has spoken there is a short breath. */
const BREATH = 600;
/** The machine has stopped. Whether it broke is only seen a moment later. */
const RESULT = 1300;
/** Nobody waits longer than this for somebody who talks and talks. */
const PATIENCE = 4000;
/** While one of these is open the player reads something else, or can not touch anything. */
const BUSY = '.help, .hit-word, .wipe, .transcript, .flying, .blackout-now';

const boxOf = (element: Element): Box => {
  const { x, y, width: w, height: h } = element.getBoundingClientRect();
  return { x, y, w, h };
};
const shows = (element: Element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
/** What is still flying in can not be read yet. */
const there = (element: Element | null): boolean => !element || (Number(getComputedStyle(element).opacity) > 0.5 && there(element.parentElement));
const enabled = (element: Element) => !(element as HTMLButtonElement).disabled;

/** The first thing from the list that a finger could really reach now. */
const reach = (point: string): Element | null => {
  for (const one of point.split(', ')) for (const element of document.querySelectorAll(one)) {
    const { x, y, w, h } = boxOf(element);
    if (w < 12 || h < 12 || x > innerWidth - 12 || y > innerHeight - 12 || x + w < 12 || y + h < 12 || !enabled(element) || !shows(element) || !there(element)) continue;
    if (getComputedStyle(element).pointerEvents === 'none') return element;
    const [left, right, top, bottom] = [Math.max(0, x), Math.min(innerWidth, x + w), Math.max(0, y), Math.min(innerHeight, y + h)];
    const free = [0.5, 0.2, 0.8].some((a) => [0.5, 0.15, 0.85].some((b) => element.contains(document.elementFromPoint(left + (right - left) * a, top + (bottom - top) * b))));
    if (free) return element;
  }
  return null;
};

/** Where the faces are when only a photo of the world hangs there. */
const PHOTO: Record<string, { wide: [number, number]; tall: [number, number] }> = { client: { wide: [0.31, 0.46], tall: [0.6, 0.45] }, quill: { wide: [0.81, 0.55], tall: [0.6, 0.55] } };
const FACES = ['client-head', 'quill-head', 'damage'];

/** Everything a sentence should not lie on, and most of all the thing it talks about. */
const things = (target: Element): Thing[] => {
  const list: Thing[] = [];
  const add = (query: string, weight: number) => document.querySelectorAll(query).forEach((element) => { if (!element.closest('.tip-layer, .sr') && shows(element)) list.push({ ...boxOf(element), weight }); });
  add('.ui button, .ui a, .ui input, .ui textarea', 5);
  add('.ui .say .line, .ui .you-said, .ui .hook, .ui .how-it p, .ui .cutting', 5);
  add('.ui .note-line', 6);
  add('.ui .plate, .ui .goal, .ui .shout, .ui .tape, .ui .bars, .ui .stops, .ui .time, .ui .fixed-sign', 4);
  add('.ui .sheet, .ui .phone, .ui .telling', 3);
  add('.ui .hang .sheet-on', 5);
  const it = around(target);
  if (it) list.push({ ...it, weight: 30 });
  const { shot, ready } = stage();
  const size = Math.min(innerWidth, innerHeight) * 0.26;
  const face = (x: number, y: number, weight: number) => list.push({ x: x - size / 2, y: y - size / 2, w: size, h: size * 1.15, weight });
  document.querySelectorAll<HTMLElement>('.tip-layer .face-of[data-seen=yes]').forEach((element) => { const { x, y } = boxOf(element); face(x, y, element.dataset.of === 'damage' ? 2 : 4); });
  const photo = !ready && PHOTO[shot.startsWith('client') ? 'client' : shot];
  if (photo) { const [x, y] = innerWidth < innerHeight ? photo.tall : photo.wide; face(x * innerWidth, y * innerHeight, 4); }
  return list;
};

/** For people who can not see the ring: the name of the thing in it. */
const nameOf = (element: Element) => {
  const name = element.getAttribute('aria-label') ?? element.querySelector('[aria-label]')?.getAttribute('aria-label') ?? element.textContent ?? '';
  return name.trim().replace(/\s+/g, ' ').slice(0, 60);
};

/** The thing itself moves a little, as if somebody tapped on it. The ring goes with it. */
const wiggle = (element: Element) => {
  if (still()) return;
  // A whole list only leans a little, a button really hops.
  const far = Math.min(7, 900 / Math.max(120, element.getBoundingClientRect().width));
  element.animate({ translate: ['0 0', `0 ${-far * 1.4}px`, '0 0', `${far}px 0`, `${-far}px 0`, `${far * 0.6}px 0`, '0 0'] }, { duration: 900, composite: 'add', easing: 'ease-in-out' });
};

interface Now { lesson: Lesson; line: GuideLine; loud: boolean; name: string }

/** The sentence is there at once. The voice waits until nobody else speaks, so it never cuts anybody off. */
const useVoice = (line: GuideLine | undefined, said: { current: Set<string> }) => {
  useEffect(() => {
    if (!line || said.current.has(line.text)) return;
    let quiet = 0;
    let talk: ReturnType<typeof speak> | undefined;
    const face = line.by === 'scout';
    const mute = () => { if (face && stage().talking === 'scout') setStage({ talking: null }); };
    const timer = setInterval(() => {
      if (stage().talking || document.querySelector('[data-more]')) quiet = 0;
      else if ((quiet += 160) > BREATH) {
        clearInterval(timer);
        said.current.add(line.text);
        talk = speak(line.by, line.text);
        if (face) setStage({ talking: 'scout' });
        void talk.done.then(mute);
      }
    }, 160);
    return () => { clearInterval(timer); if (talk) { talk.stop(); mute(); } };
  }, [line, said]);
};

const Teach = ({ flow, scene, size, led }: GuideProps & { led: boolean }) => {
  const lessons = useMemo(() => lessonsAt(flow, scene, size), [flow, scene, size]);
  const [now, setNow] = useState<Now | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const spot = useRef<{ x: number; y: number } | null>(null);
  const target = useRef<Element | null>(null);
  const newest = useRef<Now | null>(null);
  const voiced = useRef(new Set<string>());
  useEffect(() => { newest.current = now; }, [now]);
  useEffect(() => { if (led) soon(lessons.slice(0, 5).map(({ id }) => LINES[id].say)); }, [lessons, led]);

  useEffect(() => {
    if (!lessons.length) return;
    // `seen`: since when somebody can look at this screen. `quiet`: since when nobody talks.
    let seen = 0, touched = 0, quiet = performance.now(), since = 0, wiggled = 0, ran = -RESULT;
    let spoken = false, changed = false;
    /** What was done on this visit, and how often. */
    const did = new Map<LineId, number>();
    const met = new Set<LineId>();
    const { taught } = savedNow();

    const change = (next: Now | null) => { newest.current = next; setNow(next); if (!next) { target.current = null; spot.current = null; } };
    const learn = (...ids: LineId[]) => {
      for (const id of new Set(ids)) { did.set(id, (did.get(id) ?? 0) + 1); met.add(id); }
      if (newest.current && ids.includes(newest.current.lesson.id)) change(null);
    };
    /** Could this be the thing to do now? */
    const fits = ({ id, needs, when, often = 1 }: Lesson) => (did.get(id) ?? 0) < often && (!needs || needs.some((one) => did.has(one))) && (!when || when === (changed ? 'changed' : 'tried'));
    const speakUp = (lesson: Lesson, line: GuideLine, loud: boolean, element: Element) => {
      met.add(lesson.id);
      spoken = true;
      since = wiggled = performance.now();
      if (!loud) spot.current = null;
      change({ lesson, line, loud, name: around(element) ? nameOf(element) : '' });
    };

    const look = () => {
      const time = performance.now();
      const one = newest.current;
      if (document.querySelector(BUSY)) { seen = 0; quiet = time; if (one) change(null); return; }
      seen ||= time;
      // While the machine works everybody looks at it.
      if (document.querySelector('.keys button:disabled')) ran = time;
      if (spoken && time - ran < RESULT && !document.querySelector('.phone.wrong')) { if (one) change(null); return; }
      const talks = stage().talking;
      if ((talks && talks !== one?.line.by) || document.querySelector('[data-more]')) quiet = Math.max(quiet, time);
      const idle = time - Math.max(touched, seen);
      const early = !spoken && time - seen >= SOON;
      const free = led ? early || time - quiet >= BREATH || idle >= PATIENCE : time - quiet >= BREATH;
      const wait = (lesson: Lesson) => {
        const own = (lesson.after ?? 0) * 1000;
        return led ? Math.max(own, spoken ? AFTER : 0) : Math.max(own, taught.includes(lesson.id) ? STUCK : STUCK_NEW);
      };

      const wanted = lessons.find((lesson) => fits(lesson) && (lesson === one?.lesson || (free && idle >= wait(lesson))) && reach(lesson.point));
      if (!wanted) {
        if (one?.lesson.brief) learn(one.lesson.id); else if (one) change(null);
        return;
      }
      if (wanted.world === 'road' && (Math.hypot(steering.x, steering.y) > 0.12 || steering.touch)) return learn(wanted.id);
      const element = reach(wanted.point)!;
      target.current = element;
      const { say, hint } = LINES[wanted.id] as Words;
      if (wanted !== one?.lesson) return speakUp(wanted, say, false, element);
      if (time - Math.max(since, touched) > LONG && time - wiggled > LONG) {
        if (wanted.brief) return learn(wanted.id);
        if (hint && !one.loud) speakUp(wanted, hint, true, element); else wiggled = time;
        wiggle(element);
      }
    };
    const timer = setInterval(look, 160);

    // Who does the right thing knows it, also when nobody had said it yet.
    // We hear a letter before the field does. Drawing the page again right then would wipe it out, so we wait until the field has it.
    const knows = (hit: (lesson: Lesson) => boolean) => {
      const ids = lessons.filter((lesson) => fits(lesson) && hit(lesson) && document.querySelector(lesson.point)).map(({ id }) => id);
      if (ids.length) setTimeout(() => learn(...ids));
    };
    const touch = () => { touched = performance.now(); };
    const machine = (kind: 'button' | 'lever') => setTimeout(() => { changed = kind === 'lever'; });
    const click = ({ target: hit }: MouseEvent) => {
      if (!(hit instanceof Element) || hit.closest('.help, .hud, .top, .end-top')) return;
      touch();
      knows(({ point, done }) => Boolean(hit.closest(done ?? point)));
      if (hit.closest('.keys button:not(.over)')) machine('button'); else if (hit.closest('.lever, .knob')) machine('lever');
    };
    const typed = ({ target: hit }: Event) => { touch(); if (hit instanceof Element) knows(({ done, point }) => Boolean(hit.matches(done ?? point))); };
    window.addEventListener('pointerdown', touch, true);
    window.addEventListener('keydown', touch, true);
    window.addEventListener('click', click, true);
    window.addEventListener('input', typed, true);
    const deaf = hear('touch', ({ kind }) => {
      touch();
      if (kind !== 'lever' && kind !== 'button') return;
      knows(({ world }) => world === kind || world === 'machine');
      machine(kind);
    });
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', touch, true);
      window.removeEventListener('keydown', touch, true);
      window.removeEventListener('click', click, true);
      window.removeEventListener('input', typed, true);
      deaf();
      // Later, when nobody needs to be led any more, this is no longer new.
      if (met.size) save(({ taught: old }) => ({ taught: [...new Set([...old, ...met])] }));
    };
  }, [lessons, led]);

  const find = useCallback(() => (target.current?.isConnected ? target.current : null), []);
  const ring = useAround(now ? find : null);

  // The sentence looks for a free place near it.
  const line = now?.line;
  useVoice(line, voiced);
  useLayoutEffect(() => {
    if (!line) return;
    // The tape is as long as its longest line, not as long as it could be.
    const words = tip.current?.querySelector('span');
    if (words) words.parentElement!.style.maxWidth = `calc(${words.offsetWidth + 2}px + 1.95em)`;
    const put = () => {
      const element = tip.current;
      if (!element || !target.current?.isConnected) return;
      const place = freePlace({ w: element.offsetWidth, h: element.offsetHeight }, around(target.current) ?? boxOf(target.current), things(target.current), { w: innerWidth, h: innerHeight }, spot.current);
      spot.current = place;
      element.style.translate = `${place.x}px ${place.y}px`;
      element.dataset.on = 'yes';
    };
    put();
    const timer = setInterval(put, 300);
    return () => clearInterval(timer);
  }, [line]);

  return (
    <div className="tip-layer">
      {FACES.map((id) => <i key={id} className="face-of" data-of={id} ref={pin(id)} aria-hidden="true" />)}
      <p className="sr" role="status">{now && `${now.line.by === 'sana' ? 'Sana' : 'Scout'} helps you: ${now.line.text}${now.name && ` It is about: ${now.name}.`}`}</p>
      {ring && now && <Ring key={`${now.lesson.id}${now.loud}`} box={ring} seed={now.lesson.id.length + (now.loud ? 3 : 0)} loud={now.loud && !still()} />}
      {line && (
        <div className="tip" ref={tip} key={line.text} aria-hidden="true">
          {line.by === 'sana' ? <RadioFace /> : <ScoutFace />}
          <p className="says"><span>{line.text}</span></p>
        </div>
      )}
    </div>
  );
};

export interface GuideProps { flow: Flow; scene: string; size?: Size }

/** The job that is open, by its name in the save. */
const jobNow = (flow: Flow) => { const { job, page, ad } = savedNow(); return flow === 'job' ? job?.play.id : flow === 'page' ? page?.id : flow === 'ad' ? ad?.id : undefined; };
const LAST = ['later', 'friday'];

/**
 * Somebody who shows a newcomer around: one short sentence on every screen, and a ring around what to touch.
 * It never catches a finger. After three jobs it only comes when somebody is stuck.
 */
export const Guide = (props: GuideProps) => {
  const { flow, scene } = props;
  const saved = useSaved();
  const id = saved ? jobNow(flow) : undefined;
  useEffect(() => {
    if (id && LAST.includes(scene) && !savedNow().guide.done.includes(id)) save(({ guide }) => ({ guide: { ...guide, done: [...guide.done, id] } }));
  }, [id, scene]);
  if (!saved?.tips) return null;
  return <Teach key={`${flow}/${scene}`} {...props} led={flow === 'open' || leads(saved.guide.done, id)} />;
};
