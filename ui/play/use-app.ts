'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { openApp } from '@/game/box';
import type { CodeFile, Mission, Screen } from '@/game/types';
import { happen, hear, setStage, stage, type MachineState } from '@/world/stage';

import { sound } from '../sound';
import type { Step } from './trick';

export interface App {
  screen: Screen | null;
  crash: string;
  /** Which levers are on. */
  on: Record<string, boolean>;
  press: (id: string) => void;
  lever: (id: string, value: boolean) => void;
  again: () => void;
  /** Everything touched since the start. */
  used: string[];
  /** What is wrong right now, once the coin has landed and everybody saw it. */
  broken: string | null;
  /** The button or lever that is going down right now, also when nobody touches it here. */
  down: string | null;
  /** The machine repeats something by itself. */
  playing: boolean;
  /** Starts clean and does these steps by itself. `done` hears whether it held. */
  replay: (steps: Step[], done?: (held: boolean) => void) => void;
}

/** The app shows its next line after at most 2.7 seconds of silence. After this long, nothing more will come. */
const QUIET = 3200;
const machine = (change: Partial<MachineState>) => { const now = stage().machine; if (now) setStage({ machine: { ...now, ...change } }); };

/**
 * The client's real app, running in the locked box. What happens in it is played by the machine
 * on the table, and touching the machine does the same as the buttons on the page.
 */
export const useApp = (mission: Mission, files: CodeFile[], runs: 'before' | 'after', onBroken?: (what: string, how: string, steps: Step[]) => void, onHeld?: (touched: string[]) => void): App => {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [crash, setCrash] = useState('');
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [used, setUsed] = useState<string[]>([]);
  const [broken, setBroken] = useState<string | null>(null);
  const [down, setDown] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [run, setRun] = useState(0);
  const app = useRef<ReturnType<typeof openApp> | null>(null);
  const steps = useRef<Step[]>([]);
  const levers = useRef<Record<string, boolean>>({});
  const script = useRef<{ steps: Step[]; done?: (held: boolean) => void } | null>(null);
  const cancel = useRef(() => {});
  const tell = useRef(onBroken);
  useEffect(() => { tell.current = onBroken; }, [onBroken]);
  const calm = useRef(onHeld);
  useEffect(() => { calm.current = onHeld; }, [onHeld]);
  const pressed = useRef(false);

  const pull = useCallback((id: string, value: boolean) => {
    levers.current = { ...levers.current, [id]: value };
    setOn(levers.current);
    machine({ levers: levers.current });
  }, []);

  /** Every touch ends up here: from the page, from the table, or repeated by the machine. */
  const touch = useCallback(({ kind, id, on: value = true }: Omit<Step, 'at'>) => {
    const now = performance.now();
    steps.current = [...steps.current, { kind, id, on: value, at: now }];
    setUsed((all) => (all.includes(id) ? all : [...all, id]));
    setDown(id);
    setTimeout(() => setDown((one) => (one === id ? null : one)), 180);
    if (kind === 'press') { pressed.current = !id.startsWith('k-'); sound('press'); app.current?.press(id); return; }
    sound('lever');
    pull(id, value);
    app.current?.lever(id, value);
    // Some levers are a push, not a state: they come back up.
    if (value && mission.levers.find((lever) => lever.id === id)?.kind === 'button') setTimeout(() => pull(id, false), 450);
  }, [mission, pull]);

  useEffect(() => {
    let late: ReturnType<typeof setTimeout> | undefined;
    let said = '';
    let first = true;
    let busy = 0;
    const plan: ReturnType<typeof setTimeout>[] = [];
    // Somebody pressed the button, the whole show is over and nothing went wrong: that held.
    const still = setInterval(() => {
      const last = steps.current.at(-1);
      if (!pressed.current || !last || performance.now() < Math.max(busy, last.at) + QUIET) return;
      pressed.current = false;
      if (!said) calm.current?.(steps.current.map(({ id }) => id));
    }, 200);
    let watch: ReturnType<typeof setInterval> | undefined;
    steps.current = [];
    levers.current = {};

    const alarm = (what: string, crashed = false) => {
      if (said === what) return;
      said = what;
      const before = steps.current;
      const how = crashed ? 'crash' : [...new Set(before.map(({ id }) => id))].join('+') || 'by hand';
      // The coin has to land before the lamp goes red, or the alarm spoils the show.
      late = setTimeout(() => { setBroken(what); machine({ broken: true }); happen('shake', 0.5); sound('alarm'); tell.current?.(what, how, before); }, 900);
    };
    const end = (held?: boolean) => {
      plan.forEach(clearTimeout);
      clearInterval(watch);
      cancel.current = () => {};
      setPlaying(false);
      if (held !== undefined) script.current?.done?.(held);
      script.current = null;
    };
    const begin = () => {
      const now = script.current;
      if (!now) return;
      cancel.current = () => end();
      const start = performance.now() + 450;
      now.steps.forEach((step) => plan.push(setTimeout(() => touch(step), 450 + step.at)));
      busy = start + (now.steps.at(-1)?.at ?? 0);
      watch = setInterval(() => {
        if (said) end(false);
        else if (performance.now() > busy + QUIET) end(true);
      }, 150);
    };

    setStage({ machine: { family: mission.skin.family, levers: {}, broken: false, lit: null, runs } });
    happen('reset', null);
    app.current = openApp(mission, files, {
      screen: (next) => {
        setScreen(next);
        if (first) { first = false; begin(); }
        if (next.broken) alarm(next.broken);
        else if (said) { said = ''; clearTimeout(late); setBroken(null); machine({ broken: false }); }
      },
      crash: (why) => { setCrash(why); alarm(`The ${mission.wording.it} stopped: ${why}`, true); },
      trace: (batch) => {
        // Some of it is still to come: the box sends a whole little show at once.
        const more = Math.max(0, ...batch.events.map(({ at, ms }) => at + ms - batch.now));
        busy = Math.max(busy, performance.now() + more);
        happen('trace', batch);
      },
    });
    return () => { clearInterval(still); clearTimeout(late); plan.forEach(clearTimeout); clearInterval(watch); app.current?.close(); };
  }, [mission, files, runs, run, touch]);

  const again = useCallback(() => { cancel.current(); setScreen(null); setCrash(''); setOn({}); setUsed([]); setBroken(null); setRun((n) => n + 1); }, []);
  const replay = useCallback((what: Step[], done?: (held: boolean) => void) => { again(); script.current = { steps: what, done }; setPlaying(true); }, [again]);
  // "Start again" inside an app would leave old payments running, so it opens a fresh one.
  const press = useCallback((id: string) => { cancel.current(); if (id === 'fresh') again(); else touch({ kind: 'press', id }); }, [touch, again]);
  const lever = useCallback((id: string, value: boolean) => { cancel.current(); touch({ kind: 'lever', id, on: value }); }, [touch]);

  useEffect(() => hear('touch', ({ kind, id }) => {
    if (kind === 'button') press(id);
    if (kind === 'lever') { const what = mission.levers.find((one) => one.id === id); if (what) lever(id, what.kind === 'switch' ? !levers.current[id] : true); }
  }), [mission, press, lever]);

  return { screen, crash, on, press, lever, again, used, broken, down, playing, replay };
};
