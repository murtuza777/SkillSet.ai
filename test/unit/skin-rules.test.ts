import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { buildMission, FAMILIES } from '@/game/mission';
import { prove } from '@/game/prove';
import { skinRules, toSkin } from '@/game/skin-rules';
import { SKINS } from '@/game/skins';

import { runInNode } from '../node-box';

describe('stories written by an AI', () => {
  it('can be described to any model', () => expect(z.toJSONSchema(skinRules)).toMatchObject({ type: 'object' }));

  it('our own stories follow the same rules', () => SKINS.forEach((skin) => expect(() => skinRules.parse(skin)).not.toThrow()));

  it.each([['item', "x'); fetch(1)"], ['item', 'a\nb'], ['thing', { one: 'a`b', many: 'x' }], ['price', -4], ['spots', ['one']], ['family', 'other']])('refuses a dangerous %s', (key, value) =>
    expect(skinRules.safeParse({ ...SKINS[0], [key]: value }).success).toBe(false));

  it('a line break in a text can not slip into the code', async () => {
    const skin = toSkin('x', skinRules.parse({ ...SKINS[0], place: "Bob's\n*/ throw 1", worry: 'a\u2028b\nthrow new Error()' }));
    expect(skin.place).toBe("Bob's */ throw 1");
    for (const cause of Object.keys(FAMILIES.twice.causes)) expect(await prove(buildMission(skin, cause), runInNode)).toEqual([]);
  });
});
