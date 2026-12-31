import { describe, expect, it } from 'vitest';

import { isEmail, isName, newerPlayer, signCard, tidyName } from '@/game/player';

const said = { name: ' Ana  B ', email: 'ana@example.org', age: '25-34', work: 'tech' } as const;

describe('the card at the start', () => {
  it('sends what was said, and an email only when there is one', () => {
    expect(signCard(said, () => 'n1')).toEqual({ id: 'n1', name: 'Ana B', card: { id: 'n1', name: 'Ana B', email: 'ana@example.org', age: '25-34', work: 'tech' } });
    expect(signCard({ ...said, email: ' ' }, () => 'n1').card).not.toHaveProperty('email');
  });

  it('sends nothing about a child, and no email of anybody under 16', () => {
    // The email can still be in the form when somebody changes the age afterwards.
    expect(signCard({ ...said, age: 'child' }, () => 'n1')).toEqual({ id: '', name: 'Ana B', child: true });
    expect(signCard({ ...said, age: '13-15' }, () => 'n1').card).not.toHaveProperty('email');
  });

  it('lets no old tab bring back or ask again what another tab knows', () => {
    const mine = signCard(said, () => 'n1'), deleted = { id: '', name: '' };
    expect(newerPlayer(null, mine)).toBe(mine);
    expect(newerPlayer(mine, deleted)).toBe(deleted);
    expect(newerPlayer(mine, null)).toBe(mine);
  });

  it('takes names of every language and finds typos in addresses', () => {
    for (const name of ['Jo', 'Zoë-Lou', "O'Neil", 'अनिता', '李小龙', 'player_01', 'محمد']) expect(isName(tidyName(name)), name).toBe(true);
    for (const name of ['', 'x', '--', '<script>', 'a'.repeat(25), 'a@b.co']) expect(isName(tidyName(name)), name).toBe(false);
    for (const email of ['a@b.co', 'first.last+game@mail.example.org']) expect(isEmail(email), email).toBe(true);
    for (const email of ['a', 'a@b', 'a b@c.de', '@c.de', 'a@.de', 'a@b..de', 'a@b.de, c@d.ef']) expect(isEmail(email), email).toBe(false);
  });
});
