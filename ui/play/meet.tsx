'use client';

import { Phone, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { MAX_QUESTIONS, matchQuestion } from '@/game/play';

import { api } from '../api';
import { art, Button, Heading, Sana, Thinking } from '../bits';
import { sound } from '../sound';
import type { SceneProps } from './kit';

export const Meet = ({ mission, play, move, live }: SceneProps) => {
  const { client } = mission.skin;
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [hint, setHint] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const left = MAX_QUESTIONS - play.asked.length;
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [play.chat.length, waiting]);

  const say = async () => {
    const said = text.trim();
    if (!said || waiting) return;
    setHint('');
    if (live) {
      setWaiting(true);
      const answer = await api.talk({ mission: mission.id, cause: mission.cause, text: said, before: play.chat });
      setWaiting(false);
      if (answer.live) {
        setText('');
        sound('paper');
        return move({ type: 'said', you: said, client: answer.say, clue: answer.clue });
      }
    }
    const known = matchQuestion(mission, play, said);
    if (!known) return setHint(`${client.name} did not understand that. Ask about when, where, who, or what changed.`);
    setText('');
    move({ type: 'ask', id: known.id });
  };

  return (
    <div className="scene meet">
      <div className="caller"><img src={art(`t-${client.look}`)} alt="" /></div>
      <section className="call card">
        <header><Phone aria-hidden="true" /><div><Heading level="h2">{client.name} is calling</Heading><p>{client.name} {client.job}.</p></div></header>
        <div className="chat" role="log" aria-label={`Call with ${client.name}`} tabIndex={0}>
          {play.chat.map(({ by, text: line }, i) => <p key={i} className={by}><span className="sr">{by === 'you' ? 'You' : client.name}: </span>{line}</p>)}
          {waiting && <Thinking>{client.name} thinks</Thinking>}
          <div ref={end} />
        </div>
        {left > 0 ? (
          <>
            <p className="small">You can ask {left} more {left === 1 ? 'question' : 'questions'} before {client.name} has to go.</p>
            <div className="chips">
              {mission.questions.filter(({ id }) => !play.asked.includes(id)).map(({ id, label }) => <button type="button" key={id} disabled={waiting} onClick={() => { sound('paper'); setHint(''); move({ type: 'ask', id }); }}>{label}</button>)}
            </div>
            <form className="say" onSubmit={(event) => { event.preventDefault(); void say(); }}>
              <input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or ask in your own words" aria-label="Your question" />
              <button type="submit" aria-label="Ask" disabled={!text.trim() || waiting}><Send aria-hidden="true" /></button>
            </form>
            {hint && <p className="hint" role="status">{hint}</p>}
          </>
        ) : <p className="small">{client.name} has to go. &quot;Please, before I open tomorrow!&quot;</p>}
        <Button onClick={() => move({ type: 'go', scene: 'plan' })}>{play.asked.length ? 'Hang up and get to work' : 'Hang up without asking'}</Button>
      </section>
      <Sana>{mission.sana.meet}</Sana>
    </div>
  );
};
