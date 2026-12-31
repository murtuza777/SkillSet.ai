import type { Env } from './env';
import type { Job, Result } from './ai';
import { shape } from './ai';

/**
 * Many players send Quill off with exactly the same papers. The AI is paid for the first few of them, and after that one
 * of its answers is drawn by chance, so not everybody gets the same one. Only for questions without a word that a player
 * typed: those are never kept.
 */
const keyOf = async (env: Env, job: Job<unknown>) => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode([env.AI_MODEL, env.AI_OPTIONS ?? '', shape(job), job.user].join('\n\n'))));
  return [...bytes.slice(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

/** `good`: is this answer worth giving to others too? */
export const reused = async <T>(env: Env, job: Job<T>, ask: () => Promise<Result<T>>, good: (value: T) => boolean): Promise<Result<T>> => {
  const keep = Number(env.AI_ANSWERS_KEPT);
  if (!(keep > 0)) return ask();
  const key = await keyOf(env, job);
  const { results: kept } = await env.DB.prepare('SELECT n, value FROM answers WHERE question = ?').bind(key).all<{ n: number; value: string }>();
  if (kept.length >= keep) return { live: true, value: JSON.parse(kept[Math.floor(Math.random() * kept.length)].value) as T };
  const result = await ask();
  if (result.live && good(result.value)) {
    // A lost answer is only paid for again, so nobody has to hear about it.
    await env.DB.prepare('INSERT OR IGNORE INTO answers (question, n, value) VALUES (?, ?, ?)').bind(key, [...Array(keep).keys()].find((n) => !kept.some((one) => one.n === n)), JSON.stringify(result.value)).run().catch((error: unknown) => console.error(JSON.stringify({ event: 'not-kept', error: String(error).slice(0, 200) })));
  }
  return result;
};
