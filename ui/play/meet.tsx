'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { MAX_QUESTIONS, matchQuestion } from '@/game/play';
import { happen } from '@/world/stage';

import { api } from '../api';
import { Heading } from '../kit/heading';
import { Note } from '../kit/paper';
import { Say } from '../kit/say';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { useEnter } from '../open';
import { sound } from '../sound';
import type { SceneProps } from './kit';

interface Line { text: string; by: 'client' | 'sana'; close?: boolean }

/** Long speeches become short subtitles, one breath each. */
const breaths = (text: string, most = 64) => {
  const parts = text.match(/[^.!?]+[.!?]+["”]?\s*|[^.!?]+$/g)?.map((part) => part.trim()).filter(Boolean) ?? [text];
  return parts.reduce<string[]>((all, part) => {
    const last = all.at(-1);
    if (last && `${last} ${part}`.length <= most) all[all.length - 1] = `${last} ${part}`;
    else all.push(part);
    return all;
  }, []);
};
const LEFT = ['No more questions.', 'Ask one more.', 'Ask two more.', 'Ask three more.', 'You can ask four.'];

export const Meet = ({ mission, play, move, live }: SceneProps) => {
  const { client } = mission.skin;
  const fresh = play.asked.length === 0;
  const opening = useMemo(() => mission.opening.flatMap((text, i) => breaths(text).map((line): Line => ({ text: line, by: 'client', close: i === 1 }))), [mission]);
  const [lines, setLines] = useState<Line[]>(() => (fresh ? opening : [{ text: play.chat.at(-1)!.text, by: 'client' }]));
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(false);
  const [mine, setMine] = useState('');
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [paper, setPaper] = useState(false);
  const [told, setTold] = useState(!fresh);
  const waited = useRef(0);
  const line = lines[Math.min(at, lines.length - 1)];
  const last = at >= lines.length - 1;
  const left = MAX_QUESTIONS - play.asked.length;
  const asking = told || last;

  useShot({ place: 'town', shot: line.close ? 'client-close' : 'client', power: true, bug: null, machine: null });

  const speak = (next: Line[]) => { setLines(next); setAt(0); setDone(false); };
  const next = () => { if (!done || last) return; setAt(at + 1); setDone(false); };

  // They go on by themselves. Whoever reads faster clicks.
  useEffect(() => {
    if (!done) return;
    const go = setTimeout(() => { if (last) { setTold(true); return; } setAt((n) => n + 1); setDone(false); }, last ? 0 : 700 + line.text.length * 26);
    return () => clearTimeout(go);
  }, [done, last, line.text]);

  // Somebody who does nothing for a while hears Sana on the radio.
  useEffect(() => {
    if (!told || !left || waiting || text || line.by === 'sana') return;
    const call = setTimeout(() => { if (waited.current++ < 1) { sound('ring'); setMine(''); speak([{ text: mission.sana.meet, by: 'sana' }]); } }, 20_000);
    return () => clearTimeout(call);
  }, [told, left, waiting, text, line.by, play.asked.length, mission.sana.meet]);

  /** The words go up at once, the answer follows in the client's own time. */
  const answer = (you: string, say: string, clue?: string) => {
    const news = Boolean(clue && !play.clues.includes(clue));
    setMine(you);
    speak(breaths(say).map((part) => ({ text: part, by: 'client', close: news })));
  };
  const ask = (id: string) => {
    const question = mission.questions.find((one) => one.id === id);
    if (!question || waiting) return;
    answer(question.label, question.say, question.clue);
    move({ type: 'ask', id });
  };
  const say = async () => {
    const said = text.trim();
    if (!said || waiting) return;
    if (live) {
      setWaiting(true);
      setMine(said);
      speak([{ text: 'Hmm. Let me think...', by: 'client' }]);
      const reply = await api.talk({ mission: mission.id, cause: mission.cause, text: said, before: play.chat });
      setWaiting(false);
      if (reply.live) {
        setText('');
        answer(said, reply.say, reply.clue);
        return move({ type: 'said', you: said, client: reply.say, clue: reply.clue });
      }
    }
    const known = matchQuestion(mission, play, said);
    if (!known) { setMine(said); return speak([{ text: 'Sorry? Ask me when, where, who, or what changed.', by: 'client' }]); }
    setText('');
    ask(known.id);
  };

  // A clue tears off and lands in the notebook. The first one is only what the client believes, and nobody says so.
  const notes = told ? play.clues : play.clues.slice(1);
  const count = useRef(notes.length);
  useEffect(() => {
    if (notes.length <= count.current) return;
    count.current = notes.length;
    const land = setTimeout(() => { sound('paper'); sound('thump', 0.6); happen('shake', 0.12); }, 420);
    return () => clearTimeout(land);
  }, [notes.length]);

  const enough = () => { sound('swoosh'); move({ type: 'go', scene: 'plan' }); };
  useEnter(!last || !done ? next : left ? null : enough);
  const by = line.by === 'sana' ? 'sana' : client.look;

  return (
    <div className="scene meet">
      <Heading level="h2" className="sr">{`${client.name}, who ${client.job}`}</Heading>

      <div className="they-say" data-more={last ? undefined : ''} onClick={next}>
        {mine && line.by === 'client' && <p className="you-said" key={mine}>{mine}</p>}
        <Say key={`${at}-${line.text}`} by={by} name={line.by === 'sana'} text={line.text} onDone={() => setDone(true)} />
        {!last && <button type="button" className="next" aria-label="Next" disabled={!done} data-on={done}><i aria-hidden="true" /></button>}
      </div>

      <section className="notebook" aria-label="Your notebook">
        {notes.map((id, i) => <Note key={id} tilt={[-3, 2.2, -1.4, 3][i % 4]}>{mission.clues.find((clue) => clue.id === id)?.text}</Note>)}
      </section>

      {asking && (
        <section className="ask" aria-label="Ask">
          {left > 0 ? (
            <>
              <Slabs label="Questions" className="questions">{mission.questions.filter(({ id }) => !play.asked.includes(id)).map(({ id, label }) => <Slab key={id} size="small" disabled={waiting} onClick={() => ask(id)}>{label}</Slab>)}</Slabs>
              <form className="speak" onSubmit={(event) => { event.preventDefault(); void say(); }}>
                <input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or ask in your own words" aria-label="Your own question" disabled={waiting} />
                <button type="submit" disabled={!text.trim() || waiting}>Ask</button>
              </form>
            </>
          ) : <p className="goal">{client.name} has to go. Time to work.</p>}
          <div className="ask-end">
            {left > 0 && <p className="goal">{LEFT[left]}</p>}
            <Slab size={left ? 'small' : undefined} tone={left ? 'ink' : 'sun'} onClick={enough}>{play.asked.length ? 'That is enough' : 'I ask nothing'}</Slab>
          </div>
        </section>
      )}

      <button type="button" className="word said-word" aria-expanded={paper} onClick={() => { sound('paper'); setPaper(!paper); }}>Read it again</button>
      <section className={paper ? 'transcript' : 'sr'} aria-label={`What ${client.name} said`}>
        <div className="paper letter"><div className={`sheet ${paper ? 'scroll' : ''}`} tabIndex={paper ? 0 : undefined}>{play.chat.map(({ by: who, text: words }, i) => <p key={i} className={who}><b>{who === 'you' ? 'You' : client.name}: </b>{words}</p>)}</div></div>
      </section>
    </div>
  );
};
