import { createInterface } from 'node:readline';

import type { BoxJob } from '../game/kit';
import { runInNode } from '../test/node-box';

/**
 * Runs code that an AI wrote. It is started without any secret in its environment and without
 * the right to read files or start programs, see `dev/make-problems.ts`.
 */
createInterface({ input: process.stdin }).on('line', (line) => {
  const { n, job } = JSON.parse(line) as { n: number; job: BoxJob };
  const all = (why: string) => Object.fromEntries((job.checks ?? []).map(({ id }) => [id, { ok: false, why }]));
  void runInNode(job).catch((error: unknown) => all(String((error as Error)?.message ?? error).slice(0, 160))).then((results) => process.stdout.write(`${JSON.stringify({ n, results })}\n`));
});
