import type { Table, Trace, TraceBatch } from '@/game/types';

interface Heard { at: number; event: Trace }
interface Seen { at: number; table: Table }
export interface Cue { at: number; long: number; event?: Trace; table?: Table }

/** The app tells us a moment after it happened. This keeps the steps of one parcel evenly spaced. */
const LATE = 0.04;
/** Remember a little more than ten seconds. */
const KEEP = 14000;
const SLOW = 0.35;

/**
 * The film of the machine: takes what the box reports, and says when each thing should be shown.
 * It keeps the last seconds, so they can be shown again, slowly.
 */
export class Player {
  private heard: Heard[] = [];
  private seen: Seen[] = [];
  private cues: Cue[] = [];
  /** The newest truth. */
  table: Table | null = null;
  /** True while the past is shown. */
  again = false;
  private ends = 0;

  /** A new batch. Returns how many events did not fit into the message. */
  hear(batch: TraceBatch, now: number) {
    if (this.again && batch.events.some(({ name }) => name === 'press')) this.stop();
    const base = now - batch.now / 1000 + LATE;
    for (const event of batch.events) {
      this.heard.push({ at: event.at, event });
      if (!this.again) this.cues.push({ event, at: Math.max(now, base + event.at / 1000), long: event.ms / 1000 });
    }
    if (batch.table) {
      this.table = batch.table;
      this.seen.push({ at: batch.now, table: batch.table });
      if (!this.again) this.cues.push({ table: batch.table, at: now + LATE, long: 0 });
    }
    const old = batch.now - KEEP;
    this.heard = this.heard.filter(({ at }) => at > old);
    // One picture from before the window stays: the film starts from it.
    const first = this.seen.findIndex(({ at }) => at > old);
    if (first > 1) this.seen.splice(0, first - 1);
    this.cues.sort((a, b) => a.at - b.at || (a.event?.n ?? 1e9) - (b.event?.n ?? 1e9));
    return batch.cut;
  }

  /** Plans the last ten seconds again. Returns the table they start from, or null when nothing happened yet. */
  rewind(now: number): { table: Table | null } | null {
    if (!this.heard.length) return null;
    const last = this.heard[this.heard.length - 1].at;
    let part = this.heard.filter(({ at }) => at > last - 10000);
    // Start with the hand that started it, not in the middle of a jump.
    const hand = part.findIndex(({ event }) => event.name === 'press' || event.name === 'lever');
    if (hand > 0) part = part.slice(hand);
    const start = part[0].at;
    const before = [...this.seen].reverse().find(({ at }) => at <= start - 20);
    // Short moves run slowly. Nothing happens for a while: that part runs quickly.
    const moves = part.filter(({ event }) => event.ms > 0 && event.ms < 1500).map(({ at, event }) => [at - 60, at + event.ms + 120]).sort((a, b) => a[0] - b[0]);
    const busy: [number, number][] = [];
    for (const [a, b] of moves) { const top = busy[busy.length - 1]; if (top && a <= top[1]) top[1] = Math.max(top[1], b); else busy.push([a, b]); }
    const when = (at: number) => {
      let slow = 0;
      for (const [a, b] of busy) slow += Math.max(0, Math.min(b, at) - Math.max(a, start));
      return (slow / SLOW + (at - start - slow) / 1.5) / 1000;
    };
    this.cues = [
      ...part.map(({ at, event }): Cue => ({ event, at: now + 0.5 + when(at), long: when(at + event.ms) - when(at) })),
      ...this.seen.filter(({ at }) => at > start).map(({ at, table }): Cue => ({ table, at: now + 0.5 + when(at), long: 0 })),
    ].sort((a, b) => a.at - b.at);
    this.ends = Math.max(...this.cues.map(({ at, long }) => at + long));
    this.again = true;
    return { table: before?.table ?? null };
  }
  /** Back to now. */
  stop() { this.again = false; this.cues = []; }

  /** Everything whose time has come. */
  next(now: number, play: (cue: Cue) => void) {
    while (this.cues.length && this.cues[0].at <= now) play(this.cues.shift()!);
    if (this.again && !this.cues.length && now > this.ends + 0.6) this.stop();
  }
  get waiting() { return this.cues.length > 0; }
  reset() { this.heard = []; this.seen = []; this.cues = []; this.table = null; this.again = false; }
}
