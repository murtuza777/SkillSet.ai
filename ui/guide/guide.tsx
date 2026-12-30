'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { FieldId } from '@/game/fields';
import { pin } from '@/world/pins';
import { hear, stage, steering } from '@/world/stage';

import { Say } from '../kit/say';
import { soon } from '../sound/speech';
import { save, savedNow, useSaved } from '../store';
import { RadioFace, ScoutFace } from './faces';
import { freePlace, type Box, type Thing } from './free-place';
import { LESSONS, wordsOf, type Flow, type Lesson } from './lessons';
import type { GuideLine } from './lines';
import { Ring, useAround } from './ring';

import '@/app/css/guide.css';

const still = () => stage().still;
/** After this long without a touch, the hint is more direct. */
const LONG = 12_000;
/** After somebody has spoken there is a short breath. */
const BREATH = 700;
/** While one of these is open the player reads something else. */
const BUSY = '.help, .hit-word, .wipe, .clip.big, .transcript, .flying, .blackout-now';

const boxOf = (element: Element): Box => {
  const { x, y, width: w, height: h } = element.getBoundingClientRect();
  return { x, y, w, h };
};
const shows = (element: Element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
const enabled = (element: Element) => !(element as HTMLButtonElement).disabled;

/** The first thing from the list that a finger could really reach now. */
const reach = (point: string): Element | null => {
  for (const one of point.split(', ')) for (const element of document.querySelectorAll(one)) {
    const { x, y, w, h } = boxOf(element);
    if (w < 12 || h < 12 || x > innerWidth - 12 || y > innerHeight - 12 || x + w < 12 || y + h < 12 || !shows(element) || !enabled(element)) continue;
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

/** Everything a sentence should not lie on. */
const things = (): Thing[] => {
  const list: Thing[] = [];
  const add = (query: string, weight: number) => document.querySelectorAll(query).forEach((element) => { if (!element.closest('.tip-layer, .sr') && shows(element)) list.push({ ...boxOf(element), weight }); });
  add('.ui button, .ui a, .ui input, .ui textarea', 5);
  add('.ui .say .line, .ui .you-said, .ui .hook', 5);
  add('.ui .plate, .ui .goal, .ui .shout, .ui .tape, .ui .bars, .ui .stops, .ui .time', 4);
  add('.ui .sheet, .ui .phone, .ui .telling', 3);
  const { shot, ready } = stage();
  const size = Math.min(innerWidth, innerHeight) * 0.26;
  const face = (x: number, y: number, weight: number) => list.push({ x: x - size / 2, y: y - size / 2, w: size, h: size * 1.15, weight });
  document.querySelectorAll<HTMLElement>('.tip-layer .face-of[data-seen=yes]').forEach((element) => { const { x, y } = boxOf(element); face(x, y, element.dataset.of === 'damage' ? 2 : 4); });
  const photo = !ready && PHOTO[shot.startsWith('client') ? 'client' : shot];
  if (photo) { const [x, y] = innerWidth < innerHeight ? photo.tall : photo.wide; face(x * innerWidth, y * innerHeight, 4); }
  return list;
};

interface Now { lesson: Lesson; key: string; line: GuideLine | null; loud: boolean }

const Teach = ({ flow, scene, field }: GuideProps) => {
  const lessons = useMemo(() => LESSONS[flow].filter((one) => one.scene === scene), [flow, scene]);
  const [now, setNow] = useState<Now | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const spot = useRef<{ x: number; y: number } | null>(null);
  const target = useRef<Element | null>(null);
  const newest = useRef<Now | null>(null);
  useEffect(() => { newest.current = now; }, [now]);
  useEffect(() => {
    const { taught } = savedNow();
    soon(lessons.filter((lesson) => !taught.includes(wordsOf(lesson.id, field).key)).map((lesson) => wordsOf(lesson.id, field).say));
  }, [lessons, field]);

  useEffect(() => {
    if (!lessons.length) return;
    const start = performance.now();
    let touched = start, quiet = start, asked = start;
    const said = new Set<string>(), met = new Set<string>();
    const key = (one: Lesson) => wordsOf(one.id, field).key;
    const change = (next: Now | null) => { newest.current = next; setNow(next); if (!next) { target.current = null; spot.current = null; } };
    const learn = (...keys: string[]) => {
      if (!keys.length) return;
      save(({ taught }) => ({ taught: [...new Set([...taught, ...keys])] }));
      if (newest.current && keys.includes(newest.current.key)) change(null);
    };
    const speak = (lesson: Lesson, line: GuideLine | undefined, loud: boolean) => {
      const fresh = line && !said.has(line.text) ? line : null;
      if (fresh) { said.add(fresh.text); met.add(key(lesson)); asked = performance.now(); }
      spot.current = null;
      change({ lesson, key: key(lesson), line: fresh, loud });
    };
    const hush = () => { const one = newest.current; if (one?.line) change({ ...one, line: null }); };

    const look = () => {
      const time = performance.now();
      const one = newest.current;
      const { talking } = stage();
      const mine = one?.line && talking === one.line.by;
      if ((talking && !mine) || document.querySelector('[data-more]')) { quiet = time; hush(); }
      if (document.querySelector(BUSY)) { quiet = time; if (newest.current) change(null); return; }
      if (time - quiet < BREATH) return;

      const { taught } = savedNow();
      const idle = time - Math.max(touched, quiet, start);
      const wanted = lessons.find((lesson) => !taught.includes(key(lesson)) && (!lesson.needs || taught.includes(wordsOf(lesson.needs, field).key))
        && (lesson === one?.lesson || idle >= (lesson.after ?? 0.4) * 1000) && reach(lesson.point));
      if (!wanted) { if (one) change(null); return; }
      if (wanted.world === 'road' && (Math.hypot(steering.x, steering.y) > 0.12 || steering.touch)) return learn(key(wanted));
      target.current = reach(wanted.point);
      const { say, hint } = wordsOf(wanted.id, field);
      if (wanted !== one?.lesson) speak(wanted, say, false);
      else if (hint && !said.has(hint.text) && idle > LONG && time - asked > LONG) speak(wanted, hint, true);
    };
    const timer = setInterval(look, 160);

    // Who does the right thing knows it, also when nobody had said it yet.
    // We hear a letter before the field does. Drawing the page again right then would wipe it out, so we wait until the field has it.
    const knows = (fits: (lesson: Lesson) => boolean) => {
      const { taught } = savedNow();
      const keys = lessons.filter((lesson) => fits(lesson) && !taught.includes(key(lesson))).map(key);
      if (keys.length) setTimeout(() => learn(...keys));
    };
    const touch = () => { touched = performance.now(); };
    const click = ({ target: hit }: MouseEvent) => {
      if (!(hit instanceof Element) || hit.closest('.help, .hud, .top, .end-top')) return;
      knows(({ point, done }) => Boolean(hit.closest(done ?? point)));
      // Another button is no mistake. The words go, the ring stays.
      if (hit.closest('button, a, input, textarea')) hush();
    };
    const typed = ({ target: hit }: Event) => { touch(); if (hit instanceof Element) knows(({ done, point }) => Boolean(hit.matches(done ?? point))); };
    window.addEventListener('pointerdown', touch, true);
    window.addEventListener('keydown', touch, true);
    window.addEventListener('click', click, true);
    window.addEventListener('input', typed, true);
    const deaf = hear('touch', ({ kind }) => { touch(); if (kind === 'lever' || kind === 'button') knows(({ world }) => world === 'machine'); });
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', touch, true);
      window.removeEventListener('keydown', touch, true);
      window.removeEventListener('click', click, true);
      window.removeEventListener('input', typed, true);
      deaf();
      // Whoever goes on has understood enough. What was said once is not said again.
      if (met.size) save(({ taught }) => ({ taught: [...new Set([...taught, ...met])] }));
    };
  }, [lessons, field]);

  const find = useCallback(() => (target.current?.isConnected ? target.current : null), []);
  const ring = useAround(now ? find : null);

  // The sentence looks for a free place near it.
  const line = now?.line ?? null;
  useLayoutEffect(() => {
    if (!line) return;
    const put = () => {
      const element = tip.current;
      if (!element || !target.current?.isConnected) return;
      const place = freePlace({ w: element.offsetWidth, h: element.offsetHeight }, boxOf(target.current), things(), { w: innerWidth, h: innerHeight }, spot.current);
      spot.current = place;
      element.style.translate = `${place.x}px ${place.y}px`;
      element.dataset.on = 'yes';
    };
    put();
    const timer = setInterval(put, 400);
    return () => clearInterval(timer);
  }, [line]);

  return (
    <div className="tip-layer">
      {FACES.map((id) => <i key={id} className="face-of" data-of={id} ref={pin(id)} aria-hidden="true" />)}
      {ring && now && <Ring key={now.key + now.loud} box={ring} seed={now.key.length + (now.loud ? 3 : 0)} loud={now.loud && !still()} />}
      {line && <div className="tip" ref={tip} key={line.text}>{line.by === 'sana' ? <RadioFace /> : <ScoutFace />}<Say by={line.by} name text={line.text} /></div>}
    </div>
  );
};

export interface GuideProps { flow: Flow; scene: string; field?: FieldId }

/**
 * Somebody who shows a newcomer around: one short sentence when a new kind of screen opens, and a ring around
 * what to touch first. It waits until nobody speaks, never catches a finger, and never comes twice.
 */
export const Guide = (props: GuideProps) => (useSaved()?.tips ? <Teach key={`${props.flow}/${props.scene}`} {...props} /> : null);
