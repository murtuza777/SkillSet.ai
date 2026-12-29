import type { CodeFile } from './types';

/**
 * The code that runs inside the locked box. It is text on purpose: it is glued to
 * the mission's files and started as a worker that has no page, storage or network.
 *
 * Time is pretend. In a check, a two-minute wait takes no time at all. On the phone
 * it runs a few times faster than real life.
 */
const KIT = String.raw`
const makeKit = (speed) => {
  const mods = {};
  const timers = [];
  const born = Date.now();
  let skipped = 0, count = 0, clock = START, pumping = false;
  const live = speed > 0;
  const now = () => (live ? START + skipped + (Date.now() - born) * speed : clock);
  const pump = () => { if (!pumping) { pumping = true; setTimeout(step, 0); } };
  const step = () => {
    pumping = false;
    if (!timers.length) return;
    timers.sort((a, b) => a.at - b.at || a.n - b.n);
    const next = timers.shift();
    clock = Math.max(clock, next.at);
    next.go();
    if (timers.length) pump();
  };
  const wait = (ms) => new Promise((go) => {
    if (live) return setTimeout(go, ms / speed);
    timers.push({ at: clock + ms, n: count++, go });
    pump();
  });
  const load = (name) => {
    if (!FILES[name]) throw new Error('There is no file called ' + name);
    if (!mods[name]) { mods[name] = {}; FILES[name](mods[name]); }
    return mods[name];
  };
  const skipTo = (time) => { if (live) skipped += Math.max(0, time - now()); else clock = Math.max(clock, time); };
  const two = (n) => String(n).padStart(2, '0');
  const time = (ms) => { const d = new Date(ms); return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds()); };
  return { now, wait, load, skipTo, time };
};
const errorText = (error) => String((error && error.message) || error).slice(0, 160);
const runChecks = async () => {
  const results = {};
  for (const id of Object.keys(CHECKS)) {
    try {
      const world = makeWorld(makeKit(0));
      const late = new Promise((_, no) => setTimeout(() => no(new Error('It never finished')), 700));
      const answer = await Promise.race([CHECKS[id](world.t), late]);
      results[id] = { ok: answer === true };
    } catch (error) {
      results[id] = { ok: false, why: errorText(error) };
    }
  }
  tell({ kind: 'checks', results });
};
const runLive = () => {
  const world = makeWorld(makeKit(4));
  const paint = () => { try { tell({ kind: 'screen', screen: world.screen() }); } catch (error) { tell({ kind: 'crash', why: errorText(error) }); } };
  onmessage = async (event) => {
    const { act, id, on } = event.data;
    try {
      const doing = act === 'lever' ? world.lever(id, on) : world.press(id);
      paint();
      await doing;
    } catch (error) { tell({ kind: 'crash', why: errorText(error) }); }
    paint();
  };
  paint();
  setInterval(paint, 250);
};
`;

const wrap = ({ name, code }: Pick<CodeFile, 'name' | 'code'>) =>
  // Handing in empty names keeps mission code away from the worker's own tools.
  `FILES[${JSON.stringify(name)}] = function (exports, postMessage, onmessage, self, globalThis, fetch, importScripts, WebSocket, Worker) {\n${code}\n};`;

export interface BoxJob {
  files: Pick<CodeFile, 'name' | 'code'>[];
  harness: string;
  mode: 'checks' | 'live';
  checks?: { id: string; code: string }[];
}

/** Thursday 5 March 2026, 19:42:00. */
const START = Date.UTC(2026, 2, 5, 19, 42);

export const boxSource = ({ files, harness, mode, checks = [] }: BoxJob) =>
  [
    `'use strict'; const tell = postMessage.bind(null); const START = ${START}; const FILES = {}; const CHECKS = {};`,
    KIT,
    ...files.map(wrap),
    harness,
    ...checks.map(({ id, code }) => `CHECKS[${JSON.stringify(id)}] = async (t) => {\n${code}\n};`),
    mode === 'checks' ? 'runChecks();' : 'runLive();',
  ].join('\n');
