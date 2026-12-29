'use client';

import { Check, Plus, Undo2, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { checkMission } from '@/game/box';
import { withFix } from '@/game/mission';
import { activeChecks, COST, lastRound, matchCheck, type PlayCheck } from '@/game/play';
import { diff, shuffle } from '@/game/text';

import { api } from '../api';
import { art, Button, Heading, Sana } from '../bits';
import { sound } from '../sound';
import { AppPhone } from './app-phone';
import type { SceneProps } from './kit';

const Change = ({ mission, play }: SceneProps) => {
  const [code, setCode] = useState(play.level !== 'none');
  const { build } = lastRound(play)!;
  const changed = mission.files.filter(({ name, code: old }) => build.files[name] !== undefined && build.files[name].trim() !== old.trim());
  return (
    <section className="card change">
      <header><h3>Quill&apos;s change</h3><div className="switch" role="group" aria-label="Show the change as"><button type="button" aria-pressed={!code} onClick={() => setCode(false)}>Plain words</button><button type="button" aria-pressed={code} onClick={() => setCode(true)}>Code</button></div></header>
      {code ? changed.map(({ name, code: old }) => (
        <figure key={name}><figcaption>{name}</figcaption><pre className="code">{diff(old, build.files[name]).map(({ kind, text }, i) => <span key={i} className={kind}><i aria-hidden="true">{{ add: '+', cut: '-', same: ' ' }[kind]}</i>{text || ' '}{'\n'}</span>)}</pre></figure>
      )) : <><p className="plain">{build.plain}</p><p className="small">Changed {changed.length === 1 ? 'one file' : `${changed.length} files`}: {changed.map(({ name }) => name).join(', ')}</p></>}
      {!changed.length && <p>Quill changed nothing.</p>}
    </section>
  );
};

const Checks = ({ mission, play, move, live, before }: SceneProps) => {
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [ideas, setIdeas] = useState(play.level === 'none');
  const [code, setCode] = useState('');
  const { results, build } = lastRound(play)!;
  const list = activeChecks(mission, play);
  const passing = list.filter(({ id }) => results[id]?.ok).length;

  const add = async (check: PlayCheck) => {
    setBusy(true);
    setHint('');
    move({ type: 'add-check', check });
    const fresh = await checkMission(mission, withFix(mission.files, build.files), [check]);
    move({ type: 'results', results: fresh });
    sound(fresh[check.id]?.ok ? 'good' : 'bad');
    setBusy(false);
  };
  const describe = async () => {
    const said = text.trim();
    if (!said) return;
    let found = matchCheck(mission, play, said);
    if (!found && live) {
      setBusy(true);
      const answer = await api.check({ mission: mission.id, cause: mission.cause, text: said });
      setBusy(false);
      if (answer.live) {
        found = mission.checks.find(({ id }) => id === answer.check) ?? null;
        if (found && list.some(({ id }) => id === found!.id)) return setHint('I already run that one.');
      }
    }
    if (!found) return setHint('I do not know how to try that. Say what happens, and when. Or look at my ideas.');
    setText('');
    void add(found);
  };
  const own = () => {
    const body = code.trim();
    if (!body.includes('return')) return setHint('A check has to return true or false.');
    setCode('');
    void add({ id: `own-${play.checks.length}`, label: `Your check: ${body.split('\n').at(-1)!.replace('return ', '').slice(0, 40)}`, code: body, ifFails: '', own: true });
  };
  const open = shuffle(mission.checks, play.seed + 3).filter(({ id }) => !list.some((check) => check.id === id));

  return (
    <section className="card checks">
      <header><img src={art(`p-ledger-${passing === list.length ? 'sure' : 'doubt'}`)} alt="" /><h3>Ledger&apos;s checks</h3></header>
      <ul>
        {list.map(({ id, label }) => {
          const result = results[id];
          return <li key={id} className={!result ? 'wait' : result.ok ? 'ok' : 'no'}><i aria-hidden="true">{result && (result.ok ? <Check /> : <X />)}</i><span>{label}<span className="sr">{!result ? ': running' : result.ok ? ': passes' : ': fails'}</span>{result?.why && <small>{result.why}</small>}{result?.ok && before[id]?.ok && <small>Passed before the change too</small>}</span></li>;
        })}
      </ul>
      <p className="sum">{passing} of {list.length} pass</p>
      <form className="say" onSubmit={(event) => { event.preventDefault(); void describe(); }}>
        <input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="What else should I try?" aria-label="Describe another check" disabled={busy} />
        <button type="submit" aria-label="Add this check" disabled={!text.trim() || busy}><Plus aria-hidden="true" /></button>
      </form>
      {hint && <p className="hint" role="status">{hint}</p>}
      {open.length > 0 && (ideas ? <div className="chips">{open.map((check) => <button type="button" key={check.id} disabled={busy} onClick={() => void add(check)}>{check.label}</button>)}</div> : <button type="button" className="link" onClick={() => { setIdeas(true); move({ type: 'ideas' }); }}>Give me ideas</button>)}
      <p className="small">Each new check costs {COST.check} power. Trying the app yourself is free.</p>
      {play.level === 'job' && (
        <details><summary>Write a check in code</summary><pre className="help">{mission.checkHelp.join('\n')}</pre><textarea className="code" rows={4} maxLength={600} spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} aria-label="Code of your check" placeholder={'await ...\nreturn ... === 1;'} /><Button tone="quiet" disabled={!code.trim() || busy} onClick={own}>Run it</Button></details>
      )}
    </section>
  );
};

export const Desk = (props: SceneProps) => {
  const { mission, play, move, live } = props;
  const round = lastRound(play)!;
  const files = useMemo(() => withFix(mission.files, round.build.files), [mission, round.build.files]);
  const mine = play.broke.filter(({ round: number }) => number === play.rounds.length - 1);
  const holes = [...mine.map(({ what }) => what), ...activeChecks(mission, play).filter(({ id }) => round.results[id] && !round.results[id].ok).map(({ label }) => `Fails: ${label}`)];

  return (
    <div className="scene desk-scene">
      <div className="over">
        <img src={art(`t-quill-${holes.length ? 'doubt' : 'sure'}`)} alt="" />
        <div className="bubble side"><b className="who blue">Quill{round.build.by === 'practice' && round.brief.fix === undefined && live && ' (the real AI did not answer, so the practice crew stepped in)'}</b><Heading level="h2" className="quote">{round.build.say}</Heading><p>{holes.length ? 'Hm. That should not happen.' : `Can I ship it? ${mission.skin.client.name} is waiting.`}</p></div>
      </div>
      <div className="mat work">
        <div className="col"><Change {...props} /><Sana>{mission.sana.desk}</Sana></div>
        <div className="col"><Checks {...props} /></div>
        <div className="col"><AppPhone mission={mission} files={files} onBroken={(what, how) => { if (!play.broke.some((old) => old.round === play.rounds.length - 1 && old.how === how)) { sound('bad'); move({ type: 'broke', what, how }); } }} /></div>
        <div className="col last">
          {holes.length > 0 && <div className="sticky found" role="status"><b>You found a hole!</b>{holes.slice(0, 3).map((hole) => <span key={hole}>{hole}</span>)}</div>}
          <div className="stamps">
            <button type="button" className="stamp back" onClick={() => { sound('stamp'); move({ type: 'go', scene: 'direct' }); }}><span><Undo2 aria-hidden="true" />Send it back</span></button>
            <button type="button" className="stamp ship" onClick={() => { sound('stamp'); move({ type: 'go', scene: 'dark' }); }}><span><Check aria-hidden="true" />Ship it</span></button>
          </div>
        </div>
      </div>
    </div>
  );
};
