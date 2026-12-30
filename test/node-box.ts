import { Worker } from 'node:worker_threads';

import { boxSource } from '../game/kit';
import type { RunBox } from '../game/prove';

/** Runs the same text as the browser's locked box, in a Node worker. As over there, code that does not start or never ends fails every check. */
export const runInNode: RunBox = (job) =>
  new Promise((resolve) => {
    const fail = (why: string) => resolve(Object.fromEntries((job.checks ?? []).map(({ id }) => [id, { ok: false, why }])));
    const bridge = "const { parentPort } = require('node:worker_threads'); var onmessage = null; const postMessage = (m) => parentPort.postMessage(m);";
    // The bridge lives outside strict mode, so the box text keeps its own 'use strict' inside a function.
    // What the code prints goes nowhere: a printed line must never look like an answer.
    const worker = new Worker(`${bridge}\n(function () {\n${boxSource(job)}\n})();`, { eval: true, stdout: true, stderr: true });
    const timer = setTimeout(() => { void worker.terminate(); fail('It never finished, so I stopped it'); }, 4000);
    worker.on('message', (message) => {
      if (message.kind !== 'checks') return;
      clearTimeout(timer);
      void worker.terminate();
      resolve(message.results);
    });
    worker.on('error', (error) => { clearTimeout(timer); fail(String((error as Error)?.message ?? error).slice(0, 160)); });
  });
