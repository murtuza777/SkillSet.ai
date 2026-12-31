import { describe, expect, it } from 'vitest';

import { askedNow, dayOf, jobsOf, mayAsk, NEVER_ASKED, PAY_ORDER, PAYS, type Asked } from '@/game/vote';

const today = '2027-01-05';
const now = { asked: NEVER_ASKED, today };
const id = () => 'made-once';

describe('when the vote may come up', () => {
  it('after every finished job', () => expect(mayAsk('end', now)).toBe(true));
  it('when the AI money is gone, but only for people who have played', () => {
    expect(mayAsk('empty', { ...now, played: 1 })).toBe(true);
    expect(mayAsk('empty', now)).toBe(false);
  });
  it('on leaving a job, but not from its first screen, not at once, and not from its last screen', () => {
    expect(mayAsk('leave', { ...now, left: { scene: 'desk', seconds: 90 } })).toBe(true);
    expect(mayAsk('leave', { ...now, left: { scene: 'meet', seconds: 90 } })).toBe(false);
    expect(mayAsk('leave', { ...now, left: { scene: 'desk', seconds: 5 } })).toBe(false);
    expect(mayAsk('leave', { ...now, left: { scene: 'friday', seconds: 90 } })).toBe(false);
    expect(mayAsk('leave', now)).toBe(false);
  });
  it('on the way out only for people who have played, and not in the first seconds', () => {
    expect(mayAsk('exit', { ...now, played: 1, seconds: 60 })).toBe(true);
    expect(mayAsk('exit', { ...now, played: 0, seconds: 60 })).toBe(false);
    expect(mayAsk('exit', { ...now, played: 1, seconds: 3 })).toBe(false);
  });
  it('never again after an answer, whatever it was', () => {
    const vote = { id: 'a', want: 'no', moment: 'end', career: null, jobs: 1 } as const;
    expect(mayAsk('end', { asked: { ...NEVER_ASKED, vote }, today })).toBe(false);
  });
  it('waits for another day after "Not now", and gives up after three times', () => {
    let asked: Asked = NEVER_ASKED;
    for (const day of ['2027-01-05', '2027-01-06', '2027-02-01']) {
      expect(mayAsk('end', { asked, today: day })).toBe(true);
      asked = askedNow(asked, day, id);
      expect(mayAsk('end', { asked, today: day })).toBe(false);
    }
    expect(asked).toMatchObject({ id: 'made-once', times: 3 });
    expect(mayAsk('end', { asked, today: '2028-01-01' })).toBe(false);
  });
  it('keeps the same number for the same browser', () => {
    const asked = askedNow(NEVER_ASKED, today, () => 'first');
    expect(askedNow(asked, '2027-01-06', () => 'second').id).toBe('first');
  });
  it('uses the day of the player, not of London', () => expect(dayOf(new Date(2027, 0, 5, 0, 30))).toBe(today));
});

describe('how much somebody has played', () => {
  const none = { best: {}, job: null, parked: {}, page: null, ad: null };
  const at = (scene: string) => ({ play: { scene } });
  it('counts what is finished, and what is half done past the first talk', () => {
    expect(jobsOf(none)).toEqual({ done: 0, played: 0 });
    expect(jobsOf({ ...none, job: at('meet') })).toEqual({ done: 0, played: 0 });
    expect(jobsOf({ ...none, job: at('desk'), parked: { theo: at('brief'), mina: at('meet') }, page: { scene: 'notes' }, ad: { scene: 'check' } })).toEqual({ done: 0, played: 4 });
    // A finished job is in `best`, so its last screen does not count twice.
    expect(jobsOf({ ...none, best: { rosa: {}, walt: {} }, job: at('later'), ad: { scene: 'friday' } })).toEqual({ done: 2, played: 2 });
  });
});

it('every price has a name', () => expect(PAY_ORDER.map((pay) => PAYS[pay])).toEqual(['Only if it is free', '$5', '$10', '$20 or more']));
