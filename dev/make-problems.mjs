import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

import { buildSync } from 'esbuild';

/** npm run problems: packs the scripts and starts them with the same model and prices as the live game. */
mkdirSync('.wrangler', { recursive: true });
const pack = (from, to, format) => buildSync({ entryPoints: [from], outfile: to, bundle: true, platform: 'node', format, alias: { '@': process.cwd() }, logLevel: 'warning' });
pack('dev/make-problems.ts', '.wrangler/make-problems.mjs', 'esm');
pack('dev/prove-child.ts', '.wrangler/prove-child.cjs', 'cjs');
pack('dev/save-problems.ts', '.wrangler/save-problems.cjs', 'cjs');

const config = readFileSync('wrangler.jsonc', 'utf8');
const setting = (name) => JSON.parse(`"${new RegExp(`"${name}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(config)[1]}"`);
const env = Object.fromEntries(['AI_ENDPOINT', 'AI_MODEL', 'AI_OPTIONS', 'AI_PRICE_IN', 'AI_PRICE_OUT'].map((name) => [name, process.env[name] ?? setting(name)]));
const { status } = spawnSync(process.execPath, ['.wrangler/make-problems.mjs'], { stdio: 'inherit', env: { ...process.env, ...env, OUT: '.wrangler/problems.json', CHILD: '.wrangler/prove-child.cjs' } });
process.exit(status ?? 1);
