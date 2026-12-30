'use client';

import { useEffect, useRef } from 'react';

import { happen, stage, steering } from '@/world/stage';
import { live } from '@/world/live';

import { engine, sound } from './sound';

import '@/app/css/steer.css';

/** By place on the keyboard, not by letter, so W, A, S and D sit together in every country. */
const KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
/** Pixels: how far a thumb goes for full speed, and how little is only a thumb that rests. */
const REACH = 52, REST = 7;
/** A tap is short and stays where it is. */
const TAP = 180, STILL = 8;
const FAST = 5.6;

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || Boolean(target.closest('input, textarea, select')));
const pressable = (target: EventTarget | null) => target instanceof HTMLElement && Boolean(target.closest('button, a, summary, [role=button], [role=switch]'));

const honk = () => {
  happen('honk', null);
  // Without the live town nobody hears it, and a horn that does nothing is no horn.
  if (!stage().ready) sound('horn');
  navigator.vibrate?.([14, 40, 24]);
};

/** Gives a press to the world, as if nothing lay above it. The world knows what was touched, or drives there. */
const pass = (x: number, y: number, kind: string) => {
  const canvas = document.querySelector('.world canvas');
  canvas?.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, pointerType: kind, isPrimary: true, bubbles: true, cancelable: true }));
};

/**
 * Driving: arrows or W A S D, Space for the horn, and on a touch screen a stick that is wherever the thumb lands.
 * Put it inside `.ui`. It lies under everything there, so only free road becomes a stick.
 */
export const Steer = () => {
  const pad = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const ping = useRef<HTMLElement>(null);

  useEffect(() => {
    const held = new Set<string>();
    let byPointer = false;
    const keys = () => {
      let [x, y] = [0, 0];
      for (const code of held) { x += KEYS[code][0]; y += KEYS[code][1]; }
      const long = Math.hypot(x, y) || 1;
      Object.assign(steering, { x: x / long, y: y / long });
      if (x || y) steering.touch = null;
    };
    const down = (event: KeyboardEvent) => {
      if (event.code === 'Tab') byPointer = false;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || typing(event.target)) return;
      if (event.code === 'Space') {
        if (pressable(event.target)) return;
        event.preventDefault();
        if (!event.repeat) honk();
        return;
      }
      if (!KEYS[event.code]) return;
      event.preventDefault();
      // A button that was clicked with the mouse still has the keyboard, and would eat the horn.
      if (byPointer && pressable(document.activeElement)) (document.activeElement as HTMLElement).blur();
      held.add(event.code);
      keys();
    };
    const up = (event: KeyboardEvent) => {
      // A Mac never says that a key went up while Command is down.
      if (event.key === 'Meta') held.clear();
      else if (!held.delete(event.code)) return;
      keys();
    };
    const pointer = () => { byPointer = true; };

    /** The finger that steers. */
    let thumb: { id: number; x: number; y: number; fromX: number; fromY: number; since: number; on: boolean; late: number } | null = null;
    const box = pad.current!;
    const draw = (x: number, y: number, push: number) => {
      const { style } = stick.current!;
      style.setProperty('--x', `${thumb!.x}px`);
      style.setProperty('--y', `${thumb!.y}px`);
      style.setProperty('--dx', `${x}px`);
      style.setProperty('--dy', `${y}px`);
      style.setProperty('--push', push.toFixed(3));
      if (push) style.setProperty('--turn', `${Math.atan2(x, -y)}rad`);
    };
    const show = () => { if (!thumb || thumb.on) return; thumb.on = true; stick.current!.dataset.on = 'yes'; draw(0, 0, 0); };
    const letGo = () => {
      if (thumb) clearTimeout(thumb.late);
      thumb = null;
      delete stick.current!.dataset.on;
      keys();
    };
    const tap = (event: PointerEvent) => {
      pass(event.clientX, event.clientY, event.pointerType);
      // While one thumb steers, another finger may touch things, but it does not send the van away.
      if (thumb || !steering.touch) { if (thumb) steering.touch = null; return; }
      const mark = ping.current!;
      mark.style.translate = `${event.clientX}px ${event.clientY}px`;
      mark.dataset.on = mark.dataset.on === 'a' ? 'b' : 'a';
    };
    const land = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') { if (event.button === 0) tap(event); return; }
      if (thumb) { extra.set(event.pointerId, { x: event.clientX, y: event.clientY, since: event.timeStamp }); return; }
      event.preventDefault();
      box.setPointerCapture(event.pointerId);
      thumb = { id: event.pointerId, x: event.clientX, y: event.clientY, fromX: event.clientX, fromY: event.clientY, since: event.timeStamp, on: false, late: window.setTimeout(show, 130) };
    };
    const extra = new Map<number, { x: number; y: number; since: number }>();
    const move = (event: PointerEvent) => {
      if (event.pointerId !== thumb?.id) return;
      if (!thumb.on) { if (Math.hypot(event.clientX - thumb.fromX, event.clientY - thumb.fromY) < STILL) return; show(); }
      let [x, y] = [event.clientX - thumb.x, event.clientY - thumb.y];
      const far = Math.hypot(x, y);
      if (far > REACH) {
        // The ring comes along, so turning around is always one short move.
        thumb.x += (x / far) * (far - REACH);
        thumb.y += (y / far) * (far - REACH);
        [x, y] = [event.clientX - thumb.x, event.clientY - thumb.y];
      }
      const push = Math.min(1, Math.max(0, (far - REST) / (REACH - REST)));
      steering.x = push ? (x / Math.min(far, REACH)) * push : 0;
      steering.y = push ? (-y / Math.min(far, REACH)) * push : 0;
      if (push) steering.touch = null;
      draw(x, y, push);
    };
    const lift = (event: PointerEvent) => {
      const other = extra.get(event.pointerId);
      if (other) {
        extra.delete(event.pointerId);
        if (event.type === 'pointerup' && event.timeStamp - other.since < TAP && Math.hypot(event.clientX - other.x, event.clientY - other.y) < STILL) tap(event);
        return;
      }
      if (event.pointerId !== thumb?.id) return;
      const short = event.type === 'pointerup' && event.timeStamp - thumb.since < TAP && Math.hypot(event.clientX - thumb.fromX, event.clientY - thumb.fromY) < STILL;
      letGo();
      if (short) tap(event);
    };
    const reset = () => { held.clear(); extra.clear(); letGo(); };
    const hide = () => { if (document.hidden) reset(); };

    // The motor runs while the van moves, and goes to sleep a moment after it stopped.
    let rest = 0;
    const motor = setInterval(() => {
      const { ready, shot } = stage();
      const speed = ready && shot === 'drive' ? live.van.speed / FAST : 0;
      rest = speed > 0.03 ? 0 : rest + 1;
      engine(rest > 28 || !ready || shot !== 'drive' ? null : speed);
    }, 50);

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('pointerdown', pointer, true);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', hide);
    box.addEventListener('pointerdown', land);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', lift);
    box.addEventListener('pointercancel', lift);
    return () => {
      clearInterval(motor);
      engine(null);
      if (thumb) clearTimeout(thumb.late);
      Object.assign(steering, { x: 0, y: 0, touch: null });
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerdown', pointer, true);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', hide);
      box.removeEventListener('pointerdown', land);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', lift);
      box.removeEventListener('pointercancel', lift);
    };
  }, []);

  return (
    <>
      <div className="steer" ref={pad} aria-hidden="true">
        <i className="ping" ref={ping} />
        <div className="stick" ref={stick}><i className="ring" /><i className="nose" /><b className="knob"><i /></b></div>
      </div>
      {/* The finger that presses this is often the second one, and a second finger never makes a click. */}
      <button type="button" className="honk" onPointerDown={(event) => { if (event.button === 0) honk(); }} onClick={(event) => { if (event.detail === 0) honk(); }}><span>Honk</span></button>
    </>
  );
};
