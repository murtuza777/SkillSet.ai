'use client';

import { Check, Map as MapIcon, RefreshCw, Share2, X } from 'lucide-react';
import { useState } from 'react';

import { clientReply, works } from '@/game/play';
import { oneMonthLater, readSkills, stars } from '@/game/score';
import { shuffle } from '@/game/text';

import { api } from '../api';
import { art, Button, Heading, Stars, Thinking } from '../bits';
import { Feedback } from '../feedback';
import { sound } from '../sound';
import type { SceneProps } from './kit';

export const Decide = ({ mission, move }: SceneProps) => {
  const [id, setId] = useState('');
  const [why, setWhy] = useState('');
  const { client } = mission.skin;
  return (
    <div className="scene comic decide">
      <div className="panel burst mint"><h2 className="title">Your call</h2><img src={art(`t-${client.look}`)} alt="" /><p className="speech">It looks fixed! But... what about the people it already happened to?</p></div>
      <div className="panel deep">
        <Heading level="h2">{mission.decision.question}</Heading>
        <div className="slants">{mission.decision.choices.map((choice) => <button type="button" key={choice.id} aria-pressed={id === choice.id} onClick={() => { sound('tap'); setId(choice.id); }}><b>{choice.label}</b></button>)}</div>
        <label htmlFor="why">Why? One sentence is enough. No AI can answer this for you.</label>
        <input id="why" value={why} maxLength={200} onChange={(event) => setWhy(event.target.value)} placeholder="Because..." />
        <Button disabled={!id} onClick={() => move({ type: 'decide', id, why })}>That is my decision</Button>
      </div>
    </div>
  );
};

export const Tell = ({ mission, play, move, live }: SceneProps) => {
  const [cards, setCards] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const { client } = mission.skin;
  const options = shuffle(mission.tell, play.seed + 11);
  const flip = (id: string) => { sound('paper'); setCards(cards.includes(id) ? cards.filter((one) => one !== id) : cards.length < 3 ? [...cards, id] : cards); };
  const send = async () => {
    if (!writing) return move({ type: 'tell', cards, text: '', reply: clientReply(mission, cards, works(play.final)) });
    setBusy(true);
    const answer = await api.tell({ mission: mission.id, cause: mission.cause, text: text.trim() });
    setBusy(false);
    move({ type: 'tell', cards: [], text: text.trim(), ...(answer.live ? { reply: answer.reply, clear: answer.clear } : { reply: 'Thank you for writing. I read it twice. Good night!' }) });
  };
  return (
    <div className="scene desk-scene">
      <div className="mat tell">
        <section className="pile">
          <Heading level="h2">Tell {client.name} what happened</Heading>
          <p>{client.name} {client.job} and knows nothing about software. {writing ? 'Write it like you would say it.' : 'Pick up to three lines.'}</p>
          {writing ? <textarea rows={7} autoFocus maxLength={700} value={text} onChange={(event) => setText(event.target.value)} aria-label={`Your message to ${client.name}`} placeholder={`Hi ${client.name}, ...`} /> : (
            <div className="lines">{options.map(({ id, text: line }) => <button type="button" key={id} aria-pressed={cards.includes(id)} onClick={() => flip(id)}>{line}</button>)}</div>
          )}
          {live && <button type="button" className="link" onClick={() => setWriting(!writing)}>{writing ? 'Pick lines instead' : 'Write it in my own words'}</button>}
        </section>
        <section className="letter">
          <img src={art(`p-${client.look}`)} alt="" />
          <p>Hi {client.name},</p>
          {writing ? <p>{text || '...'}</p> : cards.length ? cards.map((id) => <p key={id}>{mission.tell.find((card) => card.id === id)?.text}</p>) : <p className="soft">Your message is still empty.</p>}
          {busy ? <Thinking>{client.name} reads</Thinking> : <Button disabled={writing ? text.trim().length < 10 : !cards.length} onClick={() => void send()}>Send</Button>}
        </section>
      </div>
    </div>
  );
};

interface LaterProps extends SceneProps {
  onAgain: () => void;
  onTown: () => void;
  onShare: () => void;
}

export const Later = ({ mission, play, onAgain, onTown, onShare }: LaterProps) => {
  const [copied, setCopied] = useState(false);
  const { client } = mission.skin;
  const { good, events } = oneMonthLater(mission, play);
  const skills = readSkills(mission, play);
  const total = skills.reduce((sum, skill) => sum + stars(skill), 0);
  const wrongTell = mission.tell.filter(({ id, truth }) => play.told?.cards.includes(id) && (truth === 'false' || truth === 'jargon' || (truth === 'fix' && !good)));
  const right = mission.fixes.find(({ kind }) => kind === 'right')!;

  const share = async () => {
    const url = `${location.origin}/?job=${mission.id}`;
    const text = good ? `I found what was really wrong at ${mission.skin.place}, and the AI had missed it. ${total} of 18. Can you?` : `The AI said "fixed" and I believed it. ${mission.skin.place} did not enjoy it. ${total} of 18. Can you do better?`;
    try {
      if (navigator.share) await navigator.share({ title: 'SkillSet', text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
      }
      onShare();
    } catch {
      // The player closed the share window. Nothing to do.
    }
  };

  return (
    <div className="scene later">
      <div className="strip">
        <div className={`panel burst ${good ? 'mint' : 'red'}`}><h2 className="title">{good ? 'One month later' : 'One month later...'}</h2><img src={art(`t-${client.look}`)} alt="" /><p className="speech">{play.told?.reply}</p></div>
        <div className="panel paper-panel">
          <Heading level="h2">{good ? 'It held.' : 'It came back.'}</Heading>
          <ul className="news">{events.map(({ good: fine, text }, i) => <li key={i} className={fine ? 'ok' : 'no'}><i aria-hidden="true">{fine ? <Check /> : <X />}</i>{text}</li>)}</ul>
          {play.decision?.why && <blockquote>You said: &quot;{play.decision.why}&quot;</blockquote>}
        </div>
      </div>
      <section className="report-card">
        <header><h2>What you showed tonight</h2><p>{total} of 18. Every line is something you did, not an opinion.</p></header>
        <div className="skills">
          {skills.map((skill) => (
            <article key={skill.id}><header><b>{skill.name}</b><Stars got={stars(skill)} /></header><p className="small">{skill.about}</p><ul>{skill.notes.map(({ ok, text }) => <li key={text} className={ok ? 'ok' : 'no'}><i aria-hidden="true">{ok ? <Check /> : <X />}</i><span className="sr">{ok ? 'Yes: ' : 'Not yet: '}</span>{text}</li>)}</ul></article>
          ))}
        </div>
        <article className="card senior"><b>How an experienced engineer sees it</b><p>{mission.senior}</p>{!good && <p><b>What would have worked:</b> {right.plain}</p>}{wrongTell.map(({ id, text, truth, why }) => <p key={id}><b>&quot;{text}&quot;</b> {truth === 'fix' ? 'That is a good fix, but it is not the one you shipped.' : why}</p>)}</article>
        <div className="row again">
          <Button onClick={onAgain}><RefreshCw aria-hidden="true" />Same call, new cause</Button>
          <Button tone="dark" onClick={onTown}><MapIcon aria-hidden="true" />Back to town</Button>
          <Button tone="quiet" onClick={() => void share()}><Share2 aria-hidden="true" />{copied ? 'Copied' : 'Share'}</Button>
        </div>
        <p className="small">Play again and {client.name} calls with the same problem, but something else is behind it.</p>
        <Feedback />
      </section>
    </div>
  );
};
