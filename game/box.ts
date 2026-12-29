import { boxSource, type BoxJob } from './kit';
import type { CheckResults, Mission, Screen } from './types';

/**
 * The locked box, browser side. Code written by an AI, or by a player, runs in a
 * worker inside a frame with no origin and a policy that allows no network at all.
 * It can't see the game, the page, saved data or the internet.
 */
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:"><script>
let worker, timer;
const stop = () => { clearTimeout(timer); if (worker) worker.terminate(); worker = null; };
const up = (message) => parent.postMessage(message, '*');
const beat = (ms) => { clearTimeout(timer); timer = setTimeout(() => { stop(); up({ kind: 'crash', why: 'It never finished, so I stopped it' }); }, ms); };
onmessage = ({ data }) => {
  if (data.kind === 'stop') return stop();
  if (data.kind === 'act') { if (worker) worker.postMessage(data.act); return; }
  stop();
  worker = new Worker(URL.createObjectURL(new Blob([data.source], { type: 'text/javascript' })));
  worker.onmessage = (event) => { if (data.mode === 'checks') clearTimeout(timer); else beat(3000); up(event.data); if (data.mode === 'checks') stop(); };
  worker.onerror = (event) => { event.preventDefault(); stop(); up({ kind: 'crash', why: event.message || 'The code does not start' }); };
  beat(data.mode === 'checks' ? 7000 : 3000);
};
up({ kind: 'ready' });
<\/script>`;

type Message = { kind: 'ready' } | { kind: 'crash'; why: string } | { kind: 'checks'; results: CheckResults } | { kind: 'screen'; screen: Screen };

const openBox = (onMessage: (message: Message) => void) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.title = 'Locked box';
  frame.setAttribute('aria-hidden', 'true');
  frame.style.display = 'none';
  let ready = false;
  let waiting: object[] = [];
  const send = (message: object) => (ready ? frame.contentWindow?.postMessage(message, '*') : waiting.push(message));
  const listen = (event: MessageEvent<Message>) => {
    if (event.source !== frame.contentWindow) return;
    if (event.data.kind === 'ready') {
      ready = true;
      waiting.forEach(send);
      waiting = [];
      return;
    }
    onMessage(event.data);
  };
  window.addEventListener('message', listen);
  frame.srcdoc = FRAME;
  document.body.append(frame);
  return {
    run: (job: BoxJob) => send({ kind: 'run', mode: job.mode, source: boxSource(job) }),
    act: (act: object) => send({ kind: 'act', act }),
    close: () => {
      window.removeEventListener('message', listen);
      frame.remove();
    },
  };
};

/** Code that does not even start fails every check, with the reason. */
export const runChecks = (job: BoxJob): Promise<CheckResults> =>
  new Promise((resolve) => {
    const box = openBox((message) => {
      if (message.kind === 'screen') return;
      const results =
        message.kind === 'checks'
          ? message.results
          : Object.fromEntries((job.checks ?? []).map(({ id }) => [id, { ok: false, why: message.kind === 'crash' ? message.why : '' }]));
      box.close();
      resolve(results);
    });
    box.run(job);
  });

export const checkMission = (mission: Mission, files: Mission['files'], checks = mission.checks) =>
  runChecks({ files, harness: mission.harness, mode: 'checks', checks });

/** The client's app, running on the phone. */
export const openApp = (mission: Mission, files: Mission['files'], on: { screen: (screen: Screen) => void; crash: (why: string) => void }) => {
  const box = openBox((message) => {
    if (message.kind === 'screen') on.screen(message.screen);
    if (message.kind === 'crash') on.crash(message.why);
  });
  box.run({ files, harness: mission.harness, mode: 'live' });
  return {
    press: (id: string) => box.act({ act: 'press', id }),
    lever: (id: string, value: boolean) => box.act({ act: 'lever', id, on: value }),
    close: box.close,
  };
};
