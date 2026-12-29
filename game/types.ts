/** A small file of the client's app. Players and Quill read and change these. */
export interface CodeFile {
  name: string;
  about: string;
  code: string;
}

/** `code` is the body of an async function that gets `t` and returns true when all is well. */
export interface Check {
  id: string;
  label: string;
  code: string;
  /** What this costs the client a month later when it still goes wrong. */
  ifFails: string;
}

export interface Fix {
  kind: 'tempting' | 'over' | 'right' | 'other';
  /** What you would tell Quill to do. */
  label: string;
  /** What Quill says when it is done. */
  say: string;
  /** The change in plain words. */
  plain: string;
  files: Record<string, string>;
}

export interface Clue {
  id: string;
  text: string;
  /** Without this one Quill cannot know the real cause. */
  key?: boolean;
}

export interface Question {
  id: string;
  label: string;
  say: string;
  clue?: string;
  /** Lets us recognise a typed question without calling an AI. */
  words: string[];
}

export interface ScoutJob {
  id: string;
  label: string;
  report: string;
  rows?: string[][];
  clue?: string;
}

export interface Lever {
  id: string;
  label: string;
  kind: 'switch' | 'button';
}

export interface Choice {
  id: string;
  label: string;
  later: string;
}

export interface TellCard {
  id: string;
  text: string;
  /** 'fix' is only true if what you shipped really works. */
  truth: 'true' | 'fix' | 'false' | 'jargon';
  why: string;
}

export type FamilyId = 'twice' | 'last-one' | 'wrong-day';

/** Everything that depends on the hidden cause. */
export interface Cause {
  id: string;
  files: CodeFile[];
  fixes: Fix[];
  needs: { file: string };
  clues: Clue[];
  questions: Question[];
  scout: ScoutJob[];
  /** Power cut for people who read no code: put these in order, then point at the broken one. */
  steps: string[];
  breaksAt: number;
  /** Power cut for people who read some code: one gap in the right fix. */
  gap: { file: string; answer: string; hint: string };
  tell: TellCard[];
  senior: string;
}

export interface Mission extends Omit<Cause, 'id'> {
  id: string;
  family: FamilyId;
  cause: string;
  causes: string[];
  skin: Skin;
  title: string;
  hook: string;
  opening: string[];
  /** Checks the client's own story asks for. Ledger always runs these. */
  given: string[];
  checks: Check[];
  levers: Lever[];
  harness: string;
  decision: { question: string; choices: Choice[] };
  sana: Record<'meet' | 'plan' | 'brief' | 'desk' | 'direct' | 'dark', string>;
  /** What a player can call when they write their own check. */
  checkHelp: string[];
  allGood: string;
}

export const LOOKS = ['rosa', 'omar', 'june', 'theo', 'mina', 'walt', 'ines', 'kofi'] as const;
export type Look = (typeof LOOKS)[number];

/** The words of a mission. A person or an AI writes these; the puzzle underneath is already proven. */
export interface Skin {
  id: string;
  family: FamilyId;
  title: string;
  hook: string;
  place: string;
  client: { name: string; job: string; look: Look };
  hello: string;
  worry: string;
  thing: { one: string; many: string };
  who: { one: string; many: string };
  /** Family by family: the item sold, the seats, the kind of visit. */
  item: string;
  price: number;
  spots: string[];
  /** Where the signal is weak. */
  spot: string;
  button: string;
}

export type Level = 'none' | 'some' | 'job';

export interface Screen {
  title: string;
  clock: string;
  lines: { text: string; right?: string; tone?: 'good' | 'bad' | 'soft' }[];
  buttons: { id: string; label: string; off?: boolean }[];
  /** A sentence when the app has just visibly gone wrong. */
  broken: string | null;
  records: { head: string[]; rows: string[][] };
}

export type CheckResults = Record<string, { ok: boolean; why?: string }>;
