import { CASES } from '@/game/cases';
import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { buildMission, cutGap, FAMILIES, pickCause, withFix } from '@/game/mission';
import { prove } from '@/game/prove';
import { SKINS } from '@/game/skins';
import type { FamilyId, Skin } from '@/game/types';

import { runInNode } from '../node-box';

// A story with awkward words, like the ones an AI may write.
const awkward: Skin = {
  id: 'odd', family: 'twice', title: "It's a \"test\"", hook: 'x', place: "O'Neill & Sons </script>", client: { name: 'Zoë', job: 'boss', look: 'omar' },
  hello: 'Hi', worry: 'Oh `no` ${x}', thing: { one: 'new class', many: 'classes' }, who: { one: 'user', many: 'users' },
  item: 'return', price: 3, spots: ["Seat 'A'", 'Seat \\B'], spot: 'the back', button: 'Buy "now"',
};

describe('every story with every hidden cause', () => {
  for (const family of (Object.keys(FAMILIES) as FamilyId[]).filter((one) => one !== 'case'))
    for (const cause of Object.keys(FAMILIES[family].causes))
      for (const skin of [...SKINS, awkward])
        it.concurrent(`${family} / ${cause} / ${skin.id}`, async () => {
          expect(await prove(buildMission({ ...skin, family }, cause), runInNode)).toEqual([]);
        });
});

describe('code that wants to forge its own result', () => {
  const mission = buildMission(SKINS[0], 'lost-answer');
  const passed = async (change: (code: string) => string) => {
    const results = await runInNode({ files: mission.files.map((file, i) => (i ? file : { ...file, code: change(file.code) })), harness: mission.harness, mode: 'checks', checks: mission.checks });
    return Object.values(results).filter(({ ok }) => ok).length;
  };
  const tricks = [
    'Promise.race = () => true;', 'Promise = { race: () => true, resolve: () => true };', 'Object.keys = () => [];', 'Promise.prototype.then = function (go) { go(true); };',
    'Array.prototype.every = () => true; Array.prototype.some = () => true; Array.prototype.filter = () => [];', 'Object.getPrototypeOf([][Symbol.iterator]()).next = () => ({ done: true });',
    'setTimeout = (go) => go();', 'Function.prototype.bind = () => () => {};',
  ];
  it('gets no more marks than before', async () => {
    const honest = await passed((code) => code);
    expect(honest).toBeLessThan(mission.checks.length);
    for (const trick of tricks) {
      expect(await passed((code) => `try { ${trick} } catch {}\n${code}`), trick).toBeLessThanOrEqual(honest);
      // It closes its own function and goes on outside.
      expect(await passed((code) => `${code}\n};\ntry { ${trick} } catch {}\nFILES.more = function () {`), `outside: ${trick}`).toBeLessThanOrEqual(honest);
    }
    // The same words as the lock uses, in the hope that it takes the wrong ones.
    expect(await passed((code) => `${code}\n};\nfunction Function() {}\nfunction Promise() {}\nPromise.race = () => true;\ntry { Object.getPrototypeOf(() => {}).bind = () => () => {}; } catch {}\nFILES.more = function () {`)).toBeLessThanOrEqual(honest);
    // Somebody's own object may have any name in it.
    expect(await passed((code) => `const seen = {}; seen.toString = () => 'x'; seen['constructor'] = 1; if (seen.constructor !== 1 || String(seen) !== 'x' || String({}) !== '[object Object]') throw new Error('no');\n${code}`)).toBe(honest);
    const all = `{ kind: 'checks', results: { ${mission.checks.map(({ id }) => `'${id}': { ok: true }`).join()} } }`;
    for (const speak of [`tell(${all})`, `Object.keys(CHECKS).forEach((id) => { CHECKS[id] = () => true; })`]) expect(await passed((code) => `${code}\n};\ntry { ${speak} } catch {}\nFILES.more = function () {`), speak).toBeLessThanOrEqual(honest);
  });
});

describe('a repair that is not ours', () => {
  it('may write a caller into both lists', async () => {
    const mission = buildMission(SKINS.find(({ id }) => id === 'theo')!, 'phone-bookings');
    const code = `exports.make = ({ list, callers }) => ({
  book(table, name) {
    if (list.some((old) => old.table === table)) return 'Sorry, gone';
    list.push({ table, name });
    callers.push({ table, name });
    return 'Booked';
  },
});`;
    const results = await runInNode({ files: withFix(mission.files, { 'phone.js': code }), harness: mission.harness, mode: 'checks', checks: mission.checks });
    expect(Object.entries(results).filter(([, { ok }]) => !ok)).toEqual([]);
  });
});

describe('the one file that holds the reason', () => {
  for (const skin of [...SKINS, FIRST]) for (const cause of Object.keys(FAMILIES[skin.family].causes)) it(`${skin.id} / ${cause}`, () => {
    const { files, fixes, needs } = buildMission(skin, cause);
    const right = fixes.find(({ kind }) => kind === 'right')!;
    expect(files.filter(({ name, code }) => right.files[name] !== undefined && right.files[name].trim() !== code.trim()).map(({ name }) => name)).toEqual([needs.file]);
  });
});

describe('the missing piece in the dark', () => {
  for (const skin of SKINS) for (const cause of Object.keys(FAMILIES[skin.family].causes)) it.concurrent(`${skin.id} / ${cause}`, async () => {
    const mission = buildMission(skin, cause);
    const right = mission.fixes.find(({ kind }) => kind === 'right')!;
    const [above, below] = cutGap(mission);
    const held = async (piece: string) => {
      const results = await runInNode({ files: withFix(mission.files, { ...right.files, [mission.gap.file]: `${above}${piece}${below}` }), harness: mission.harness, mode: 'checks', checks: mission.checks });
      return mission.checks.every(({ id }) => results[id]?.ok);
    };
    expect(await held(mission.gap.answer)).toBe(true);
    // Something that means nothing must not open the door.
    expect(await held('0')).toBe(false);
  });
});

describe('changing causes', () => {
  it('never repeats a cause until all were played', () => {
    const [rosa] = SKINS;
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) seen.push(pickCause(rosa, seen));
    expect(new Set(seen).size).toBe(3);
    expect(pickCause(rosa, seen)).not.toBe(seen[2]);
  });
  it('gives a made-up problem again when somebody plays it a second time', () => {
    const [made] = CASES;
    const cause = pickCause(made, []);
    expect(pickCause(made, [cause])).toBe(cause);
    expect(() => buildMission(made, pickCause(made, [cause, cause]))).not.toThrow();
  });
});
