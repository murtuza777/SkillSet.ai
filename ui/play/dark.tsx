'use client';

import { Check, Undo2, Zap } from 'lucide-react';
import { useState } from 'react';

import { checkMission } from '@/game/box';
import { withFix } from '@/game/mission';
import { lastRound } from '@/game/play';
import { shuffle } from '@/game/text';

import { Button, Heading, Sana, Studio } from '../bits';
import { sound } from '../sound';
import type { SceneProps } from './kit';

interface Puzzle extends SceneProps {
  done: (ok: boolean, tries: number) => void;
}

/** For people who read no code: tell the story of the bug in the right order. */
const Steps = ({ mission, play, done }: Puzzle) => {
  const [cards] = useState(() => {
    const mixed = shuffle(mission.steps.map((text, index) => ({ text, index })), play.seed + 5);
    return mixed.every(({ index }, i) => index === i) ? [...mixed].reverse() : mixed;
  });
  const [order, setOrder] = useState<number[]>([]);
  const [point, setPoint] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState('');
  const sorted = order.length === cards.length;

  const pick = (index: number) => { sound('tap'); setNote(''); setOrder(order.includes(index) ? order.slice(0, order.indexOf(index)) : [...order, index]); };
  const check = () => {
    const now = tries + 1;
    setTries(now);
    const wrong = order.findIndex((index, i) => index !== i);
    if (wrong >= 0) {
      sound('bad');
      setNote(`The first ${wrong === 0 ? 'card' : `${wrong} ${wrong === 1 ? 'card is' : 'cards are'} right. Card ${wrong + 1}`} is not there yet.`);
      return setOrder(order.slice(0, wrong));
    }
    if (point !== mission.breaksAt) {
      sound('bad');
      setPoint(null);
      return setNote('The order is right. But that step is fine by itself. Which one would you change?');
    }
    done(true, now);
  };

  return (
    <>
      <Heading level="h2">What really happens?</Heading>
      <p>{sorted ? 'Now tap the step where it goes wrong.' : 'Tap the cards in the order things happen.'}</p>
      <ol className="steps">
        {(sorted ? order.map((index) => cards.find((card) => card.index === index)!) : cards).map(({ text, index }) => {
          const at = order.indexOf(index);
          return <li key={index}><button type="button" className={sorted && point === index ? 'broken' : at >= 0 ? 'set' : ''} aria-pressed={sorted ? point === index : at >= 0} onClick={() => (sorted ? setPoint(index) : pick(index))}><i>{at >= 0 ? at + 1 : ''}</i>{text}</button></li>;
        })}
      </ol>
      {note && <p className="hint" role="status">{note}</p>}
      <div className="row">
        <Button disabled={!sorted || point === null} onClick={check}>That is it</Button>
        {order.length > 0 && <Button tone="dark" onClick={() => { setOrder([]); setPoint(null); setNote(''); }}>Start again</Button>}
        {tries >= 2 && <Button tone="dark" onClick={() => done(false, tries)}>Show me</Button>}
      </div>
    </>
  );
};

/** For people who read some code: one gap. For people who do it for a living: the whole file. */
const Code = ({ mission, play, done }: Puzzle) => {
  const job = play.level === 'job';
  const right = mission.fixes.find(({ kind }) => kind === 'right')!;
  const names = job ? mission.files.map(({ name }) => name) : [mission.gap.file];
  const [name, setName] = useState(job ? mission.needs.file : mission.gap.file);
  const [mine, setMine] = useState<Record<string, string>>(() => Object.fromEntries(mission.files.map((file) => [file.name, file.code])));
  const [gap, setGap] = useState('');
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [above, below] = right.files[mission.gap.file].split(mission.gap.answer);

  const check = async () => {
    const files = job ? withFix(mission.files, mine) : withFix(mission.files, { ...right.files, [mission.gap.file]: `${above}${gap}${below}` });
    setBusy(true);
    const results = await checkMission(mission, files);
    setBusy(false);
    const now = tries + 1;
    setTries(now);
    const bad = mission.checks.filter(({ id }) => !results[id]?.ok);
    if (!bad.length) return done(true, now);
    sound('bad');
    setNote(`${mission.checks.length - bad.length} of ${mission.checks.length} checks hold. Not yet: ${bad[0].label}.${results[bad[0].id]?.why ? ` (${results[bad[0].id].why})` : ''}${now > 1 && !job ? ` ${mission.gap.hint}` : ''}`);
  };

  return (
    <>
      <Heading level="h2">{job ? 'Fix it by hand' : 'One piece is missing'}</Heading>
      <p>{job ? 'The crew is off. These are the original files. Make every check hold.' : `Quill's last line was lost when the power went. ${mission.gap.hint}`}</p>
      {job && <div className="tabs" role="group" aria-label="Files">{names.map((one) => <button type="button" key={one} aria-pressed={one === name} onClick={() => setName(one)}>{one}</button>)}</div>}
      {job ? (
        <textarea className="code edit" rows={14} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={mine[name]} aria-label={name} onChange={(event) => setMine({ ...mine, [name]: event.target.value })} />
      ) : (
        <pre className="code edit">{above}<input value={gap} onChange={(event) => setGap(event.target.value)} size={Math.max(16, gap.length + 2)} aria-label="The missing piece" spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder="your code" />{below}</pre>
      )}
      {note && <p className="hint" role="status">{note}</p>}
      <div className="row"><Button disabled={busy || (!job && !gap.trim())} onClick={() => void check()}>{busy ? 'Checking' : 'Run all checks'}</Button>{tries >= 2 && <Button tone="dark" onClick={() => done(false, tries)}>Show me</Button>}</div>
    </>
  );
};

export const Dark = (props: SceneProps) => {
  const { mission, play, move } = props;
  const [shipping, setShipping] = useState(false);
  const { build } = lastRound(play)!;
  const finish = (ok: boolean, tries: number) => { sound('light'); move({ type: 'dark', ok, tries }); };
  const ship = async () => {
    setShipping(true);
    const results = await checkMission(mission, withFix(mission.files, build.files));
    sound('stamp');
    move({ type: 'shipped', results });
  };

  if (play.dark)
    return (
      <>
        <Studio moods={{ quill: 'sure' }} />
        <div className="scene plan">
          <section className="bubble wide">
            <b className="who tom">The lights are back</b>
            <Heading level="h2">{play.dark.ok ? 'You did that alone.' : 'Now you have seen it.'}</Heading>
            <p>This is where it breaks: <b>{mission.steps[mission.breaksAt]}.</b></p>
            <p>And this is what you are about to ship: <b>{build.plain}</b></p>
            <p>Does your fix touch that step?</p>
            <div className="row"><Button tone="green" disabled={shipping} onClick={() => void ship()}><Check aria-hidden="true" />{shipping ? 'Shipping' : 'Yes, ship it'}</Button><Button tone="quiet" disabled={shipping} onClick={() => move({ type: 'go', scene: 'desk' })}><Undo2 aria-hidden="true" />Back to the desk</Button></div>
          </section>
        </div>
      </>
    );

  return (
    <>
      <Studio dark />
      <div className="scene night">
        <section className="candle">
          <p className="powercut"><Zap aria-hidden="true" />Power cut. The crew is asleep. {mission.skin.client.name} calls: &quot;Before I say yes, tell me what happened?&quot;</p>
          {play.level === 'none' ? <Steps {...props} done={finish} /> : <Code {...props} done={finish} />}
        </section>
        <Sana>{mission.sana.dark}</Sana>
      </div>
    </>
  );
};
