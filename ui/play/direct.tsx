'use client';

import { useEffect, useRef, useState } from 'react';

import { activeChecks, COST, lastRound, stillWrong } from '@/game/play';
import { shuffle } from '@/game/text';
import { happen } from '@/world/stage';

import { Heading } from '../kit/heading';
import { Letter } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { bugIn, type SceneProps } from './kit';
import { Cost } from './papers';
import { useTalk } from './talk';
import { useQuill } from './use-quill';
import { Working } from './working';

const Order = ({ mission, play, move, send }: SceneProps & { send: ReturnType<typeof useQuill>['send'] }) => {
  const round = lastRound(play)!;
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const words = useRef<HTMLTextAreaElement>(null);
  const number = play.rounds.length - 1;
  const seen = play.broke.filter((one) => one.round === number).map(({ what }) => what);
  const failing = activeChecks(mission, play).filter(({ id }) => round.results[id] && !round.results[id].ok).map(({ label }) => label);
  const caught = seen.length + failing.length > 0;
  // What Quill already built is not offered again.
  const options = shuffle(mission.fixes.map((fix, index) => ({ ...fix, index })), play.seed).filter(({ index }) => index !== round.build.fix);
  const { build } = round;
  const needs = mission.files.find(({ name }) => name === build.needs);
  // Everything found out goes along, and what still breaks. Only the client's guess stays here.
  const papers = { clues: play.clues.filter((id) => id !== mission.clues[0].id), files: mission.files.map(({ name }) => name) };
  const along = [papers.clues.length > 0 && (papers.clues.length > 1 ? `your ${papers.clues.length} notes` : 'your note'), `all ${papers.files.length} files`, stillWrong(mission, play).length > 0 && 'what still breaks'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const { talk } = useTalk(build.idle ? [{ by: 'quill', text: 'Tell me what to build.', stay: true }] : caught ? [{ by: 'quill', text: 'Oh. You never said. I never asked.' }, { by: 'quill', text: 'Tell me what to build.', stay: true }] : [{ by: 'quill', text: 'Is something wrong? All my checks pass.', stay: true }]);
  useShot({ place: 'studio', shot: 'quill', power: true, scoutAway: false, bug: bugIn(mission, play, caught ? 'quill' : 'hidden'), moods: { scout: 'sure', quill: caught ? 'sad' : 'doubt', ledger: caught ? 'doubt' : 'sure' } });
  useEffect(() => { music(caught ? 'tense' : 'studio'); if (caught) happen('act', { who: 'quill', what: 'sigh' }); }, [caught]);
  useEffect(() => { if (writing) words.current?.focus(); }, [writing]);

  /** Quill stands up straight before it runs. */
  const go = (brief: Parameters<typeof send>[0]) => { happen('act', { who: 'quill', what: 'salute' }); sound('stamp'); setTimeout(() => void send(brief), 420); };

  return (
    <div className="scene direct">
      <Heading className="sr">What do you tell Quill to build?</Heading>
      {(needs || caught) && <p className="evidence paper note"><span className="sheet">{needs ? `Quill needs ${needs.name}. ${needs.about}.` : failing[0] ? `Still breaks: ${failing[0]}` : seen[0]}</span></p>}
      {talk}
      <div className="orders">
        {writing ? (
          <form onSubmit={(event) => { event.preventDefault(); go({ text: text.trim(), ...papers }); }}>
            <Letter tilt={0.7}>
              <label htmlFor="order">Quill, build this:</label>
              <textarea id="order" ref={words} rows={5} maxLength={600} value={text} onChange={(event) => setText(event.target.value)} placeholder="Say what should happen, and when." />
              <p className="along">With it go {along}.</p>
            </Letter>
            <div className="pair"><Slab tone="back" size="small" onClick={() => setWriting(false)}>Show me plans</Slab><Slab type="submit" tone="sun" disabled={text.trim().length < 8}>Build it<Cost n={COST.quill} /></Slab></div>
          </form>
        ) : (
          <>
            {(caught || needs || papers.clues.length > 0) && <Slab tone={needs ? 'sun' : 'ink'} className="look-again" onClick={() => go({ text: '', ...papers })} more={`Quill gets ${along}`}>{needs ? 'Give it all my papers' : 'Look again'}</Slab>}
            <Slabs label="Plans for Quill" className="plans">
              {options.map(({ index, label }) => <Slab key={index} size="long" onClick={() => go({ text: '', clues: [], files: [], fix: index })}>{label}</Slab>)}
            </Slabs>
            <div className="pair"><Slab size="small" className="b" onClick={() => setWriting(true)}>Say it yourself</Slab><p className="plate price"><Cost n={COST.quill} /></p></div>
          </>
        )}
      </div>
      <Slab tone="back" size="small" className="leave" onClick={() => move({ type: 'go', scene: 'desk' })}>Back to the machine</Slab>
    </div>
  );
};

/** Quill stands there, ashamed, and waits for one clear order. */
export const Direct = (props: SceneProps) => {
  const { busy, send } = useQuill(props);
  return busy ? <Working {...props} busy={busy} /> : <Order {...props} send={send} />;
};
