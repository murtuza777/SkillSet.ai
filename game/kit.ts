import type { CodeFile } from './types';

/**
 * The code that runs inside the locked box. It is text on purpose: it is glued to
 * the mission's files and started as a worker that has no page, storage or network.
 *
 * Time is pretend. In a check, a two-minute wait takes no time at all. On the phone
 * it runs a few times faster than real life.
 */
const KIT = String.raw`
const makeKit = (speed, table) => {
  const mods = {};
  const timers = [];
  const born = Date.now();
  let skipped = 0, count = 0, clock = START, pumping = false;
  const live = speed > 0;
  const tick = () => (live ? (Date.now() - born) * speed : clock - START);
  const now = () => (live ? START + skipped + tick() : clock);
  let out = [], cut = 0, spent = 0, second = 0, free = 0, serial = 0;
  const flush = () => { const events = out; out = []; let state = null; try { state = table(); } catch { /* the next one will do */ } tell({ kind: 'trace', now: tick(), events, cut, table: state }); cut = 0; };
  // Only harness code gets the kit, so the app's files can never call this.
  const trace = (name, data, next) => {
    if (!live) return;
    if (!out.length) setTimeout(flush, 30);
    const s = Math.floor(Date.now() / 1000);
    if (s !== second) { second = s; spent = 0; }
    if (++spent > 60) { cut++; return; }
    const at = next ? Math.min(Math.max(tick(), free), tick() + 4000) : tick();
    const event = { n: ++serial, name, at, ms: 0 };
    for (const key in data) { const v = data[key]; event[key] = typeof v === 'number' || typeof v === 'boolean' ? v : String(v).slice(0, 24); }
    if (next) free = at + event.ms;
    out[out.length] = event;
  };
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
  const settle = () => (live ? wait(Math.max(0, free - tick())) : undefined);
  // A long wait: three seconds on the table, then the clock runs ahead.
  const far = async (ms) => { if (!live || ms <= 3000) return wait(ms); await wait(3000); skipTo(now() + ms - 3000); };
  const load = (name) => {
    if (!FILES[name]) throw new Error('There is no file called ' + name);
    if (!mods[name]) { mods[name] = {}; FILES[name](mods[name]); }
    return mods[name];
  };
  const skipTo = (time) => { const by = Math.max(0, time - now()); if (live) skipped += by; else clock += by; trace('skip', { ms: 900, by }); };
  const two = (n) => String(n).padStart(2, '0');
  const time = (ms) => { const d = new Date(ms); return two(d.getUTCHours()) + ':' + two(d.getUTCMinutes()) + ':' + two(d.getUTCSeconds()); };
  return { now, tick, wait, far, settle, load, skipTo, time, trace };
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
  const kit = makeKit(1, () => world.table());
  const world = makeWorld(kit);
  let pressed = -80;
  onunhandledrejection = (event) => { event.preventDefault(); tell({ kind: 'crash', why: errorText(event.reason) }); };
  const paint = () => { try { tell({ kind: 'screen', screen: world.screen() }); } catch (error) { tell({ kind: 'crash', why: errorText(error) }); } };
  onmessage = async (event) => {
    const { act, id, on } = event.data;
    try {
      // A real button needs 80 ms to come back up.
      if (act === 'press' && kit.tick() - pressed < 80) return;
      if (act === 'press') pressed = kit.tick();
      kit.trace(act === 'lever' ? 'lever' : 'press', { id, on: Boolean(on) });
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

/**
 * This runs before any code of a mission. Nothing the box itself needs can be changed after it, so a file can't
 * make a check say yes by giving `Promise.race` another meaning. Only `Error` stays open: people set the name of an error.
 */
const LOCK = String.raw`
const top = Object.prototype;
// "o.toString = ..." on somebody's own object has to work, although nobody may change it for everybody.
['constructor', 'toString', 'toLocaleString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable'].forEach((name) => { const value = top[name]; Object.defineProperty(top, name, { get() { return value; }, set(own) { if (this !== top) Object.defineProperty(this, name, { value: own, writable: true, enumerable: true, configurable: true }); }, configurable: false }); });
const lock = (thing) => Object.freeze(thing);
[Object, Array, String, Number, Boolean, Math, JSON, Promise, Map, Set, WeakMap, WeakSet, Date, RegExp, Symbol, Reflect, BigInt].forEach((thing) => { lock(thing); if (thing.prototype) lock(thing.prototype); });
lock(Function.prototype);
[[], '', new Map(), new Set(), 'a'.matchAll(/a/g)].forEach((list) => { const steps = Object.getPrototypeOf(list[Symbol.iterator]()); lock(steps); lock(Object.getPrototypeOf(steps)); });
[async () => {}, function* () {}, async function* () {}].forEach((one) => { lock(Object.getPrototypeOf(one)); if (one.prototype) lock(Object.getPrototypeOf(Object.getPrototypeOf(one.prototype))); });
Object.entries({ Object, Array, String, Number, Boolean, Math, JSON, Promise, Map, Set, WeakMap, WeakSet, Date, RegExp, Error, Symbol, Reflect, Proxy, BigInt, parseInt, parseFloat, isNaN, setTimeout, clearTimeout, setInterval, clearInterval, postMessage })
  .forEach(([name, value]) => Object.defineProperty(globalThis, name, { value, writable: false, configurable: false }));
`;

export const wrap = ({ name, code }: Pick<CodeFile, 'name' | 'code'>) =>
  // Handing in empty names keeps mission code away from the worker's own tools.
  `FILES[${JSON.stringify(name)}] = function (exports, postMessage, onmessage, self, globalThis, fetch, importScripts, WebSocket, Worker, tell, makeKit, makeWorld, runLive, runChecks, FILES, CHECKS, dispatchEvent, addEventListener) {\n${code}\n};`;

export interface BoxJob {
  files: Pick<CodeFile, 'name' | 'code'>[];
  harness: string;
  mode: 'checks' | 'live';
  /** Signs every message, so only the harness can speak for the box. */
  key?: string;
  checks?: { id: string; code: string }[];
}

/** Thursday 5 March 2026, 19:42:00. */
const START = Date.UTC(2026, 2, 5, 19, 42);

export const boxSource = ({ files, harness, mode, checks = [], key = '' }: BoxJob) =>
  [
    // Three rooms next to each other: the lock, the files, and the box itself. A file that closes its own function too early is still not in the room with the key.
    `(() => { 'use strict';`,
    LOCK,
    `})(); ((FILES) => { 'use strict'; const post = postMessage.bind(null), tell = (m) => post({ ...m, key: ${JSON.stringify(key)} }); const START = ${START}; const CHECKS = {};`,
    KIT,
    harness,
    ...checks.map(({ id, code }) => `CHECKS[${JSON.stringify(id)}] = async (t) => {\n${code}\n};`),
    mode === 'checks' ? 'runChecks();' : 'runLive();',
    `})((() => { 'use strict'; const FILES = {};`,
    ...files.map(wrap),
    'return FILES; })());',
  ].join('\n');
