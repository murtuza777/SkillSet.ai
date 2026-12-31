'use client';

import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

import { AD_READERS, ASKS, FACTS, IDEAS, matchFact, MOST_FACTS, MOST_QUESTIONS, QUESTIONS, RULES, writeAds, type AdBrief, type AdRun, type AskId, type FactId, type ReaderId, type RuleId } from '@/game/ad';
import { happen, setMoods } from '@/world/stage';

import { api, useLive } from '../api';
import { byKeys } from '../kit/by-keys';
import { Heading } from '../kit/heading';
import { Letter, Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { travel } from '../kit/wipe';
import { Talk, useNamed } from '../play/ending';
import { sound } from '../sound';
import { quiet } from '../sound/speech';
import { Bill } from './bill';
import { calm, change, IN, OUT, papersOf, says, slide } from './kit';

/** At the door. What you do not ask, nobody tells you. */
export const Meet = ({ run }: { run: AdRun }) => {
  const name = useNamed('Walt');
  const [answer, setAnswer] = useState<FactId | 'huh' | null>(null);
  const [heard, setHeard] = useState(run.asked.length > 0);
  const [text, setText] = useState('');
  const left = MOST_QUESTIONS - run.asked.length;
  const open = QUESTIONS.filter((id) => !run.asked.includes(id));
  const [more, setMore] = useState(false);
  useShot({ place: 'town', shot: 'client', street: 'calm', power: true });
  const ask = (id: FactId) => { setAnswer(id); setHeard(false); setText(''); setMore(false); };
  const said = () => {
    if (answer && answer !== 'huh') { sound('paper'); change((now) => ({ asked: [...now.asked, answer], known: [...now.known, answer] })); }
    if (answer !== 'huh') setAnswer(null);
    setHeard(true);
  };
  const lines = answer && answer !== 'film' ? says({ walt: name }, answer) : run.asked.length ? says({ walt: name }, left ? 'more' : 'enough') : says({ walt: name }, 'hello');
  const go = () => travel('The studio', () => change({ scene: 'brief' }));
  return (
    <div className="scene end press meet ad-meet">
      <Heading className="sr">Walt from The Lantern, a tiny old cinema, needs a new ad</Heading>
      <Talk key={`${answer}${run.asked.length}`} className="end-say" lines={lines} onSaid={said} />
      <div className={`end-side ${heard && left > 0 ? 'asks' : ''}`}>
        <div className="facts" aria-live="polite"><Receipt tilt={-1.4} title="Walt told you"><Papers known={run.known} /></Receipt></div>
        {heard && left > 0 && (
          <>
            <Slabs key={`${run.asked.length}${more}`} label="Ask Walt">{open.slice(...(more ? [FEW] : [0, FEW])).map((id) => <Slab key={id} size="long" onClick={() => ask(id)}>{FACTS[id].ask}</Slab>)}</Slabs>
            {more && <motion.form {...slide} className="speak" onSubmit={(event) => { event.preventDefault(); const id = matchFact(text, run.asked); if (id) ask(id); else { sound('back'); setAnswer('huh'); } }}><input value={text} maxLength={160} onChange={(event) => setText(event.target.value)} placeholder="Or ask in your own words" aria-label="Your question" autoComplete="off" /><button type="submit" disabled={text.trim().length < 3}>Ask</button></motion.form>}
          </>
        )}
        {heard && <motion.div key={`go${left}`} className="pair" {...slide}>{left > 0 && <button type="button" className="word" aria-expanded={more} onClick={() => { sound('tap'); setMore(!more); }}>{more ? 'Back' : 'Something else'}</button>}{!run.asked.length ? null : left ? <button type="button" className="word" onClick={() => { sound('back'); go(); }}>I know enough</button> : <Slab tone="sun" autoFocus={byKeys()} onClick={go}>Tell Quill</Slab>}</motion.div>}
      </div>
    </div>
  );
};

/** So many questions at once. The others wait behind "Something else". */
const FEW = 3;

/** What Walt really said, on paper. */
export const Papers = ({ known }: { known: FactId[] }) => <ul className="told">{papersOf(known).map(({ id, text }) => <motion.li key={id} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.3, ease: OUT } }}>{text}</motion.li>)}</ul>;

type Step = 'who' | 'facts' | 'ask' | 'rule';

/** Four small questions from Quill. The answers are the brief, and Quill has nothing else to go by. */
export const Brief = ({ run }: { run: AdRun }) => {
  const { draft } = run;
  const live = useLive() === true;
  const step: Step = !draft.reader ? 'who' : !draft.facts ? 'facts' : !draft.ask ? 'ask' : 'rule';
  const [mine, setMine] = useState<FactId[]>([]);
  const [word, setWord] = useState<'taken' | 'pulled' | 'stop' | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  useShot({ place: 'studio', shot: 'quill', power: true });
  useEffect(() => { setMoods({ quill: 'happy' }); }, []);
  // The heating stays between you and Walt. You decide about it at his door.
  const open = run.known.filter((id) => id !== 'cold');
  const set = (part: Partial<AdBrief>) => { setWord(null); change((now) => ({ draft: { ...now.draft, ...part } })); };
  const back = () => { sound('back'); setWord(null); change({ draft: step === 'rule' ? { ...draft, ask: undefined } : step === 'ask' ? { ...draft, facts: undefined } : {} }); };
  const flip = (id: FactId) => {
    const has = mine.includes(id);
    if (!has && mine.length >= MOST_FACTS) { sound('bad'); happen('act', { who: 'quill', what: 'shake' }); setWord('stop'); return; }
    sound(has ? 'back' : 'paper');
    setWord(has ? 'pulled' : 'taken');
    setMine(has ? mine.filter((one) => one !== id) : [...mine, id]);
  };
  const write = async (rule: RuleId, own = '') => {
    if (busy) return;
    setBusy(true);
    const brief: AdBrief = { reader: draft.reader!, facts: draft.facts!, ask: draft.ask!, rule, text: own };
    setMoods({ quill: 'busy' });
    happen('act', { who: 'quill', what: 'hammer' });
    [200, 520, 840].forEach((ms) => setTimeout(() => sound('hammer'), ms));
    const [answer] = await Promise.all([live ? api.ad(brief) : null, new Promise((done) => { setTimeout(done, calm() ? 400 : 1700); })]);
    await quiet();
    setMoods({ quill: 'sure' });
    change({ brief, ads: answer?.live ? answer.ads : writeAds(brief, run.seed, run.skip), scene: 'choose' });
  };
  const said = busy ? 'off' : word ?? step;
  return (
    <div className={`scene end press ad-brief at-${step}`}>
      <Heading key={step} className="sr">{{ who: 'Who should come on Friday?', facts: 'What may Quill know?', ask: 'What should people do?', rule: 'What rule do you give Quill?' }[step]}</Heading>
      <Talk key={`${said}${mine.length}`} className="end-say" lines={says({ walt: false }, said)} />
      <div className="end-side">
        {draft.reader && (
          <Letter tilt={-1.2} className="order" title="The brief">
            <dl aria-live="polite">
              <div><dt>For</dt><dd>{AD_READERS[draft.reader].label}</dd></div>
              {draft.facts && <div><dt>Tell them</dt><dd>{draft.facts.map((id) => SHORT[id]).join(', ')}</dd></div>}
              {draft.ask && <div><dt>They should</dt><dd>{ASKS[draft.ask].label}</dd></div>}
            </dl>
          </Letter>
        )}
        {!busy && step === 'who' && <Slabs key="who" label="Who should come?">{(Object.keys(AD_READERS) as ReaderId[]).map((id) => <Slab key={id} more={AD_READERS[id].about} onClick={() => set({ reader: id })}>{AD_READERS[id].label}</Slab>)}</Slabs>}
        {!busy && step === 'facts' && (
          <>
            <ul className="lines scroll" aria-label={`Facts for Quill, ${MOST_FACTS} at most`}>
              {open.map((id, n) => <motion.li key={id} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: n * 0.04, duration: 0.26, ease: OUT } }}><button type="button" className={`pick tick ${'abc'[n % 3]}`} aria-pressed={mine.includes(id)} onClick={() => flip(id)}>{FACTS[id].paper}</button></motion.li>)}
            </ul>
            {run.known.includes('cold') && <p className="tape small">The heating is a secret. For now.</p>}
            <Slab tone="sun" disabled={!mine.length} onClick={() => set({ facts: mine })}>{mine.length ? 'Quill may know this' : 'Pick what Quill may know'}</Slab>
          </>
        )}
        {!busy && step === 'ask' && <Slabs key="ask" label="What should they do?">{(Object.keys(ASKS) as AskId[]).map((id) => <Slab key={id} onClick={() => set({ ask: id })}>{ASKS[id].label}</Slab>)}</Slabs>}
        {!busy && step === 'rule' && (
          <>
            <Slabs key="rule" label="A rule for Quill">{RULES.map(({ id, label }) => <Slab key={id} size="long" onClick={() => void write(id)}>{label}</Slab>)}</Slabs>
            <form className="speak" onSubmit={(event) => { event.preventDefault(); void write('own', text.trim()); }}><input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or your own rule" aria-label="Your own rule" autoComplete="off" /><button type="submit" disabled={text.trim().length < 3}>Say it</button></form>
          </>
        )}
        {!busy && step !== 'who' && <button type="button" className="word" onClick={back}>One step back</button>}
      </div>
    </div>
  );
};
const SHORT: Record<FactId, string> = { film: 'the film', time: 'when it starts', price: 'the price', seats: 'the seats', piano: 'the piano', tea: 'the tea', cold: 'the heating' };

/** Three wet posters on a line. All three sound good, that is the problem. */
export const Choose = ({ run }: { run: AdRun }) => {
  const [mine, setMine] = useState<number | null>(null);
  useShot({ place: 'studio', shot: 'press', power: true });
  useEffect(() => { sound('swoosh'); }, []);
  const take = (n: number) => {
    if (mine !== null) return;
    setMine(n);
    sound('pop');
    setTimeout(() => sound('fall'), 160);
    setTimeout(() => change({ picked: n, lines: run.ads[n].lines, scene: 'check' }), calm() ? 200 : 900);
  };
  return (
    <div className="scene end press choose ad-choose">
      <Heading className="sr">Quill wrote three ads. Which one do you take?</Heading>
      <Talk className="end-say" lines={says({ walt: false }, 'three')} />
      <svg className="rope" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 Q 90 40 175 30 T 500 32 T 825 30 T 1000 6" /><path d="M0 4 Q 90 40 175 30 T 500 32 T 825 30 T 1000 6" /></svg>
      <ul className="hang">
        {run.ads.map(({ style, lines }, n) => (
          <motion.li key={style} style={{ '--n': n } as never} initial={{ y: -700, rotate: [-9, 6, 11][n] }} animate={mine === null ? { y: 0, rotate: 0, transition: { delay: n * 0.13, type: 'spring', stiffness: 150, damping: 15 } } : mine === n ? { y: 14, scale: 1.04, zIndex: 3, transition: { duration: 0.3, ease: OUT } } : { y: 1100, rotate: n < mine ? -34 : 31, transition: { duration: 0.62, ease: IN } }}>
            <div className="swing"><div className="sheet-on"><i className="peg" aria-hidden="true" /><i className="peg" aria-hidden="true" /><div className="sway"><Bill style={style} lines={lines} /></div></div></div>
            <p className="tape who-quill">{IDEAS[style]}</p>
            <Slab size="small" className={'abc'[n]} aria-label={`Take the ${style} one: ${lines[0].text}`} aria-pressed={mine === n} onClick={() => take(n)}>Take this one</Slab>
          </motion.li>
        ))}
      </ul>
    </div>
  );
};
