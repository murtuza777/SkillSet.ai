'use client';

import { useEffect, useState } from 'react';

import type { Mission, Trace } from '@/game/types';
import { hear, useStage } from '@/world/stage';

import { sound } from '../sound';

const DAYS: Record<string, string> = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const day = (short?: string) => DAYS[short ?? ''] ?? '?';
const hour = (at = 0) => `${String(Math.floor(at)).padStart(2, '0')}:${at % 1 ? '30' : '00'}`;

/** Words on their way to the table are cut short. On paper there is room for all of them, or at least for an honest end. */
const whole = (text = '', known: string[] = []) => (known.find((one) => one.startsWith(text)) ?? (text.length >= 24 ? `${text.trim()}...` : text)).replace(/^(\d+): /, (_, n: string) => (n === '1' ? '1 thing, ' : `${n} things, `));

/** Any kind of work: something goes in, every step makes something of it, and something comes out. */
const caseLine = ({ files, skin, wording }: Mission, { name, text, by = 0, ok }: Trace): string | null => {
  const step = files[Number(by)]?.name ?? 'The next step';
  switch (name) {
    case 'load': return `Now on the table: ${whole(text, [...(skin.case?.tries.map(({ label }) => label) ?? []), 'Your own idea'])}.`;
    case 'feed': return `Goes in: ${whole(text)}.`;
    case 'work': return text === 'nothing new' ? `${step} changes nothing.` : `${step} makes: ${whole(text)}.`;
    case 'fall': return `${step} stops. It falls off the belt.`;
    case 'done': return `The ${wording.it} says: ${whole(text)}. ${ok ? 'That is right.' : 'That is not right.'}`;
    default: return null;
  }
};

/** What the machine shows, in words. It says what happens, never why it is wrong. */
const tell = (mission: Mission, event: Trace, trips: Map<string, Trace>): string | null => {
  if (mission.family === 'case') return caseLine(mission, event)?.replace(/\.{4,}/g, '...') ?? null;
  const { skin } = mission;
  const { name, id = '', what, from, to, where, who = '', free, text, count = 0 } = event;
  const { one } = skin.thing;
  if (name === 'go') trips.set(id, event);
  const lost = trips.get(id);
  switch (name) {
    case 'tap': return `You tap ${event.later ? 'Pay later' : skin.button}.`;
    case 'fall': return where === 'mast' ? (lost?.what === 'answer' ? 'The answer falls off the wifi mast.' : `The ${one} falls off the wifi mast.`) : `The app says: ${text}.`;
    case 'wait': return 'The phone waits for an answer.';
    case 'keep': return `The ${one} goes on the shelf.`;
    case 'known': return where === 'server' ? `The server has seen this ${one} already.` : 'The till has seen this message already.';
    case 'coin': return 'A coin drops into the till.';
    case 'skip': return 'The clock runs ahead.';
    case 'shut': return who && who !== 'You' ? `${who}'s page says: ${text}.` : text ? `Your page says: ${text}.` : 'The button does nothing.';
    case 'ring': return `The phone rings. It is ${who}.`;
    case 'letgo': return `${who}'s name is crossed out.`;
    case 'look':
      if (where === 'list') return `${who === 'server' ? 'The server looks' : who === 'desk' ? 'The front desk looks' : who === 'ana' ? "Ana's page looks" : 'Your page looks'} at the list: ${free ? 'free' : 'taken'}.`;
      return `${who === 'press' ? 'The printer' : who === 'phone' ? 'The app' : 'It'} looks at the clock ${where === 'london' ? 'in London' : 'here'}: ${day(event.day)}, ${hour(event.hour)}.`;
    case 'write': return `The diary writes: ${day(event.day)}, ${hour(event.hour)}.`;
    case 'turn': return `The day wheel turns ${event.by === 1 ? 'one day on' : 'one day back'}: ${day(event.day)}.`;
    case 'pin': return `A reminder is printed: ${day(event.day)}.`;
    case 'press': if (id === 'report') trips.clear(); return null;
    case 'heap': return where === 'card' ? `The card machine's list goes on the pile too: ${count} sales.` : `The till's list goes on the pile: ${count} sales.`;
    case 'out': return where === 'till' ? 'One Monday is left out. The till was off.' : `${count} sales were on the pile twice. They count once now.`;
    case 'sum': {
      // Seven days, seven numbers: one line when the week is full.
      trips.set(`sum-${event.day}`, event);
      const week = Object.keys(DAYS).map((one) => trips.get(`sum-${one}`)).filter((one) => one !== undefined);
      return event.day === 'Sun' ? `The report says: ${[...week.slice(1), week[0]].map((one) => `${day(one.day)} ${one.count}`).join(', ')}.` : null;
    }
    case 'sign': return `The sign turns over: Close on ${text}s.`;
    case 'hand': return `June counts ${day(event.day)}s by hand: ${text}. A normal ${day(event.day)} is ${count}.`;
    case 'go':
      if (what === 'parcel') return from === 'phone' ? `The ${one} leaves the phone.` : null;
      if (what === 'ask') return 'The card company is asked for the money.';
      if (what === 'slip') return 'A message comes from the card company.';
      if (what === 'clerk') return from === 'night' ? 'The closing clerk walks to the shelf.' : null;
      if (what === 'person') return `${who} ${who === 'You' ? 'ask' : 'asks'} for ${text}.`;
      if (what === 'coin') return `${who} ${who === 'You' ? 'pay' : 'pays'} by card.`;
      if (what === 'no' && to === 'server') return `${who === 'You' ? 'Your' : `${who}'s`} card is refused.`;
      if (what === 'yes') return `${who} ${who === 'You' ? 'get' : 'gets'} ${skin.spots[0]}.`;
      if (what === 'no') return `${who} ${who === 'You' ? 'hear' : 'hears'}: ${text}.`;
      if (what === 'note') return `The reminder goes out: ${day(event.day)}.`;
      return null;
    default: return null;
  }
};

/**
 * The machine on paper: for people who hear the game instead of seeing it, and for computers
 * that can not draw the table. Then it hangs where the machine would stand.
 */
export const Tape = ({ mission }: { mission: Mission }) => {
  const drawn = useStage(({ works, ready }) => works && ready);
  const [lines, setLines] = useState<{ n: string; text: string }[]>([]);
  useEffect(() => {
    let run = 0;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const trips = new Map<string, Trace>();
    const clear = () => { timers.forEach(clearTimeout); timers = []; trips.clear(); run++; setLines([]); };
    const stop = [
      hear('reset', clear),
      hear('trace', ({ now, events }) => events.forEach((event) => {
        const text = tell(mission, event, trips);
        if (!text) return;
        const n = `${run}-${event.n}`;
        timers.push(setTimeout(() => { setLines((all) => [...all, { n, text }].slice(-7)); if (!drawn) sound(event.name === 'coin' ? 'coin' : event.name === 'fall' ? 'fall' : 'tick'); }, Math.max(0, event.at - now)));
      })),
    ];
    return () => { stop.forEach((end) => end()); timers.forEach(clearTimeout); };
  }, [mission, drawn]);
  // The phone of an invented job shows every step itself, and a quiet machine has nothing to tell.
  if (drawn || mission.skin.case || !lines.length) return <div className="sr" role="log" aria-label="What the machine does">{lines.map(({ n, text }) => <p key={n}>{text}</p>)}</div>;
  return (
    <div className="telling">
      <div role="log" aria-label="What the machine does">{lines.length ? lines.map(({ n, text }) => <p key={n}>{text}</p>) : <p>The machine is quiet.</p>}</div>
    </div>
  );
};
