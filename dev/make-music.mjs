/**
 * Lets the band play all its pieces once and saves them as small files. The game only plays those files,
 * so music costs a slow computer nothing. Run this again after every change in dev/make-music/ or in the room
 * and the glue of ui/sound/desk.ts, and commit what it writes:
 *
 *   NODE_PATH=$(npm root -g) node dev/make-music.mjs
 *
 * It needs Playwright with Chromium, and ffmpeg. It writes public/sound/*.mp3 and ui/sound/pieces.ts.
 * Every file has a bit of the end before its start, and a bit of the start after its end: mp3 adds some
 * silence at both ends, different in every browser, and like this a loop never touches it.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildSync } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'public/sound'), temp = mkdtempSync(join(tmpdir(), 'music-'));
/** Seconds of extra music at both ends. */
const AROUND = 0.25;
/** Kilobits a second. Under 56 the brushes and the crickets lose their shine; the sad one has none. */
const RATES = { town: 56, studio: 56, tense: 56, dark: 56, party: 56, sad: 48 };

const page = buildSync({ entryPoints: [join(root, 'dev/make-music/record.ts')], bundle: true, minify: true, write: false, format: 'iife', logLevel: 'warning' }).outputFiles[0].text;
// The name changes with the tunes, so a browser may keep a file for ever. Not with the bytes: two runs differ in the seventh digit.
const version = createHash('sha256').update(page + JSON.stringify([AROUND, RATES])).digest('hex').slice(0, 8);
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.goto('about:blank');
await tab.addScriptTag({ content: page });

mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (old.endsWith('.mp3')) rmSync(join(out, old));
const lines = [];
let rate = 0, bar = 0;
for (const name of await tab.evaluate(() => globalThis.pieces)) {
  const { pcm, ...piece } = await tab.evaluate(([name, around]) => globalThis.record(name, around), [name, AROUND]);
  const raw = join(temp, `${name}.f32`), mp3 = join(temp, `${name}.mp3`);
  writeFileSync(raw, Buffer.from(pcm, 'base64'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(piece.rate), '-ac', '2', '-i', raw, '-c:a', 'libmp3lame', '-b:a', `${RATES[name]}k`, '-compression_level', '0', '-map_metadata', '-1', '-id3v2_version', '0', '-fflags', '+bitexact', '-flags:a', '+bitexact', mp3]);
  const bytes = readFileSync(mp3);
  const file = `${name}-${version}.mp3`;
  writeFileSync(join(out, file), bytes);
  if (process.env.KEEP) { writeFileSync(join(process.env.KEEP, `${name}.f32`), readFileSync(raw)); }
  ({ rate, bar } = piece);
  lines.push(`  ${name}: { file: '${file}', long: ${piece.long}, loud: ${piece.loud.toFixed(4)}, waits: ${piece.waits} },`);
  console.log(file, `${piece.long.toFixed(1)} s`, `${(bytes.length / 1024).toFixed(0)} KB`);
}
await browser.close();
rmSync(temp, { recursive: true });

writeFileSync(join(root, 'ui/sound/pieces.ts'), `/** Written by dev/make-music.mjs. Do not change it by hand. */
export const PIECES = {
${lines.join('\n')}
} as const satisfies Record<string, Piece>;

export interface Piece {
  /** In public/sound. */
  file: string;
  /** Seconds until it starts again. */
  long: number;
  /** Brings it to its place in the mix. */
  loud: number;
  /** On which beats it may take over from another piece: 4 is a new bar, 1 is the next beat. */
  waits: 1 | 2 | 4;
}

export const RATE = ${rate};
/** One beat in seconds. */
export const BEAT = ${bar / 4};
/** Every file has this many seconds of its end before its start, and of its start after its end. */
export const AROUND = ${AROUND};
`);
