/** The card on the door: who plays. Asked once, before the first game. */
export const AGES = { child: 'Under 13', '13-15': '13 to 15', '16-24': '16 to 24', '25-34': '25 to 34', '35-44': '35 to 44', '45+': '45 or older' } as const;
export type Age = keyof typeof AGES;
/** Keys that look alike keep this order. "child" is not in it: nothing about a child is ever sent. */
export const SENT_AGES = ['13-15', '16-24', '25-34', '35-44', '45+'] as const satisfies readonly Age[];

export const WORKS = { school: 'At school', college: 'At college or university', tech: 'Programming or IT', marketing: 'Marketing or design', business: 'Business or office', teaching: 'Teaching', looking: 'Looking for work', other: 'Something else' } as const;
export type Work = keyof typeof WORKS;

/** In many countries people under 16 can not agree to that by themselves, so they are not asked. */
export const mayGiveEmail = (age: Age | '') => Boolean(age) && age !== 'child' && age !== '13-15';

/** Letters and digits of any language, with a few signs between them. */
const NAME = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'-]{0,22}[\p{L}\p{M}\p{N}.]$/u;
export const tidyName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ');
export const isName = (name: string) => NAME.test(name) && name.length <= 24;
/** Only finds typos. If the address exists is known when somebody writes to it. */
export const isEmail = (email: string) => email.length <= 254 && /^[^\s@<>"',;:\\()[\]]+@[^\s@<>"',;:\\()[\].]+(\.[^\s@<>"',;:\\()[\].]+)+$/.test(email);

/** What goes to the server. */
export interface Card { id: string; name: string; email?: string; age: (typeof SENT_AGES)[number]; work: Work }
/** What this browser remembers. An empty `id` means that the server knows nothing about this player. */
export interface Player { id: string; name: string; /** Under 13: no card, no results and no vote are sent. */ child?: true; /** What still has to be sent, for when the net was away. It holds the email, so it goes when it has arrived. */ card?: Card }

/** Another tab knows more: it has asked already, sent the card, or deleted it. Nobody fills the card in a second time. */
export const newerPlayer = (mine: Player | null, other?: Player | null) => other ?? mine;

export const signCard = (said: { name: string; email: string; age: Age; work: Work }, newId: () => string): Player => {
  const name = tidyName(said.name), email = said.email.trim();
  if (said.age === 'child') return { id: '', name, child: true };
  const id = newId();
  return { id, name, card: { id, name, age: said.age, work: said.work, ...(email && mayGiveEmail(said.age) ? { email } : {}) } };
};
