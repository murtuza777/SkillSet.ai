/**
 * Gives everybody a real voice: `npm run voices`.
 * Collects every sentence people and robots say (make-voices.ts), then records what is new and
 * deletes what nobody says any more (make-voices.py). Run it again after any change to a spoken line.
 *
 * The recordings are made with Kokoro (Apache 2.0) on this computer. KOKORO is the folder with
 * kokoro.onnx, voices.bin and venv (see make-voices.py for what is in it).
 *   npm run voices -- --list    only show which lines are missing
 *   npm run voices -- --pool https://the-address   read the problems the AI made on that site first, so that their people talk too
 *   npm run voices -- --check   also listen to every new recording again and compare the words
 */
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const work = join(root, '.wrangler/voices');
mkdirSync(work, { recursive: true });

const speaking = ['game', 'ui'].flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).map((name) => join(dir, name)))
  .filter((name) => /\.tsx?$/.test(name) && /export const spoken\b/.test(readFileSync(join(root, name), 'utf8')));
const list = join(work, 'lines.json');
await build({
  absWorkingDir: root, entryPoints: ['dev/make-voices.ts'], outfile: join(work, 'lines.cjs'), bundle: true, platform: 'node', logLevel: 'error', external: ['typescript'],
  plugins: [{
    name: 'spoken', setup: (plugins) => {
      plugins.onResolve({ filter: /^spoken-modules$/ }, () => ({ path: 'spoken-modules', namespace: 'spoken' }));
      plugins.onLoad({ filter: /.*/, namespace: 'spoken' }, () => ({ resolveDir: root, contents: `${speaking.map((name) => `export { spoken as ${JSON.stringify(name)} } from './${name}';`).join('\n')}\nexport {};` }));
    },
  }],
});
const run = (command, args) => {
  const { status, error } = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
  if (error) console.error(`${command} does not start. Set KOKORO to the folder with kokoro.onnx, voices.bin and venv.`);
  if (status !== 0) process.exit(status || 1);
};
const flags = process.argv.slice(2), from = flags.indexOf('--pool') < 0 ? null : flags.splice(flags.indexOf('--pool'), 2)[1].replace(/\/$/, '');
const pool = join(work, 'pool.json');
if (from) {
  // The way a player gets them: one random call after the other, until there is none I do not know.
  const all = [];
  for (const field of ['code', 'marketing', 'business']) for (const size of ['shop', 'mid', 'big']) for (const had = []; had.length < 199;) {
    const answer = await fetch(`${from}/api/calls`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ field, size, had }) });
    const { skin } = await answer.json();
    if (!skin) break;
    had.push(skin.id); all.push(skin);
  }
  if (!all.length) { console.error('No problems came from there. Today\'s limit may be reached.'); process.exit(1); }
  all.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(pool, JSON.stringify(all));
  console.log(`${all.length} problems the AI made.`);
}
run(process.execPath, [join(work, 'lines.cjs'), list, ...(from ? [pool] : [])]);
const home = process.env.KOKORO ?? join(root, '.wrangler/kokoro');
run(process.env.KOKORO_PYTHON ?? join(home, 'venv/bin/python'), ['dev/make-voices.py', list, home, work, ...flags]);
