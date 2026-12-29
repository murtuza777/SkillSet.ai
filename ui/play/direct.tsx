'use client';

import { ArrowLeft, Pencil } from 'lucide-react';
import { useState } from 'react';

import { activeChecks, lastRound } from '@/game/play';
import { shuffle } from '@/game/text';

import { art, Button, Heading, Thinking } from '../bits';
import type { SceneProps } from './kit';
import { useQuill } from './use-quill';

export const Direct = (props: SceneProps) => {
  const { mission, play, move } = props;
  const round = lastRound(play)!;
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const { working, send } = useQuill(props);
  const number = play.rounds.length - 1;
  const seen = play.broke.filter((one) => one.round === number).map(({ what }) => what);
  const failing = activeChecks(mission, play).filter(({ id }) => round.results[id] && !round.results[id].ok).map(({ label }) => label);
  const caught = seen.length + failing.length > 0;
  // What Quill already built is not offered again.
  const options = shuffle(mission.fixes.map((fix, index) => ({ ...fix, index })), play.seed).filter(({ index }) => index !== round.build.fix);
  const words = () => send({ text: `${text.trim()}${caught ? `\nWhat goes wrong now: ${[...seen, ...failing].slice(0, 3).join('. ')}` : ''}`, clues: play.clues.filter((id) => id !== mission.clues[0].id), files: mission.files.map(({ name }) => name) });

  return (
    <div className="scene comic">
      <div className="panel burst">
        <h2 className="title">{caught ? 'You caught it' : 'Not so fast'}</h2>
        <img src={art(`t-quill-${caught ? 'doubt' : 'sure'}`)} alt="" />
        <p className="speech">{caught ? 'I never thought of that. You did not mention it, and I did not ask.' : 'Is something wrong? All my checks pass.'}</p>
      </div>
      <div className="panel hot">
        {caught ? [...seen, ...failing].slice(0, 2).map((line) => <p key={line} className="ticket">{line}</p>) : <p className="ticket">You have a feeling, but no proof yet.</p>}
      </div>
      <div className="panel deep">
        <Heading level="h2">What do you tell Quill to build?</Heading>
        {working ? <Thinking>{working}</Thinking> : writing ? (
          <form onSubmit={(event) => { event.preventDefault(); void words(); }}>
            <textarea autoFocus rows={4} maxLength={600} value={text} onChange={(event) => setText(event.target.value)} aria-label="Tell Quill what to build" placeholder="Say what should happen, and when. Quill builds exactly what you describe." />
            <div className="row"><Button type="submit" disabled={text.trim().length < 8}>Send it to Quill</Button><Button tone="quiet" onClick={() => setWriting(false)}>Show me options</Button></div>
          </form>
        ) : (
          <div className="slants">
            <button type="button" className="own" onClick={() => setWriting(true)}><Pencil aria-hidden="true" /><span><b>Say it in your own words</b>Quill builds exactly what you describe</span></button>
            {options.map(({ index, label }) => <button type="button" key={index} onClick={() => void send({ text: '', clues: [], files: [], fix: index })}><b>{label}</b></button>)}
          </div>
        )}
        {!working && <button type="button" className="link light" onClick={() => move({ type: 'go', scene: 'desk' })}><ArrowLeft aria-hidden="true" />Back to the desk</button>}
      </div>
    </div>
  );
};
