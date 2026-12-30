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
  /** How many of a hundred people get into this situation. */
  share?: number;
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

/** `case` is any problem at all: an AI writes the whole thing, see `game/case.ts`. The others are ours. */
export type FamilyId = 'twice' | 'last-one' | 'wrong-day' | 'bad-count' | 'case';

/** The three careers. */
export type FieldId = 'code' | 'marketing' | 'business';
/** Who calls: a shop, a company with some hundred people, or one that the whole world knows. */
export type Size = 'shop' | 'mid' | 'big';

/** Somebody at the client's side who is just as sure and says something else. In a big company it is their own AI. */
export interface Other {
  name: string;
  job: string;
  look: Look;
  ai: boolean;
  /** What they say on the phone. */
  says: string;
}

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
  wording: Wording;
  field: FieldId;
  size: Size;
  /** How many people use it every day. */
  people: number;
  other?: Other;
}

/** What the shared screens call the thing that is wrong. An app says the default words, see `game/wording.ts`. */
export interface Wording {
  /** "The app stopped." */
  it: string;
  /** What it is made of: "Show me the code". */
  made: string;
  /** Quill's first words at the machine, before anybody found anything. */
  sure: string;
  /** What Quill is doing while you wait, and what it hums. */
  busy: string;
  hum: string;
  /** Above the last page: "How an engineer sees it". */
  expert: string;
  /** For the AI that plays Quill: who it is. */
  quill: string;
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
  /** Only for the family `case`: the whole problem. */
  case?: CaseBody;
}

export type Value = string | number | boolean | null | (string | number | Record<string, string | number | boolean | null>)[];

export interface CaseFix {
  label: string;
  say: string;
  plain: string;
  /** Which step changes, and its whole new text. */
  file: string;
  code: string;
}

/** One situation: what goes in, and the exact words that must come out. */
export interface Try {
  label: string;
  input: Record<string, Value>;
  want: string;
  ifFails: string;
  share: number;
}

/**
 * A whole problem as data. The work is a line of small steps: each one gets what the step before it gives,
 * and the last one gives the words people see. One step is wrong. Nobody plays it before the locked box
 * has proven that it goes wrong, that the right fix holds and that the quick one does not.
 */
export interface CaseBody {
  field: FieldId;
  size: Size;
  /** What kind of mistake this is, in a few words. Nobody gets the same kind twice in a row. */
  trap: string;
  /** What is wrong, in one word: app, newsletter, report, price list. */
  it: string;
  people: number;
  ask: string;
  inputs: { key: string; label: string }[];
  steps: CodeFile[];
  broken: string;
  right: CaseFix;
  quick: CaseFix;
  over: CaseFix;
  /** First what the client saw, then a normal day, then two that the player can try by hand, then the rest. */
  tries: Try[];
  guess: string;
  story: string;
  clue: string;
  /** The first one leads to the story. */
  questions: { label: string; say: string; words: string[] }[];
  /** The first one finds the clue, the second one the story. */
  scout: { label: string; report: string; rows?: string[][] }[];
  chain: string[];
  breaksAt: number;
  gap: { answer: string; hint: string };
  tell: { cause: string; fix: string; jargon: string; blame: string };
  decision: { situation: string; choices: { label: string; later: string }[] };
  other?: Other;
  senior: string;
  allGood: string;
}

export type Level = 'none' | 'some' | 'job';

export interface Screen {
  title: string;
  clock: string;
  lines: { text: string; right?: string; tone?: 'good' | 'bad' | 'soft' }[];
  buttons: { id: string; label: string; off?: boolean }[];
  /** What goes in, line by line. A touch changes it to another value. */
  knobs?: { id: string; label: string; value: string; rows?: string[]; fixed?: boolean }[];
  /** A sentence when the app has just visibly gone wrong. */
  broken: string | null;
  records: { head: string[]; rows: string[][] };
}

export type Stop = 'phone' | 'mast' | 'server' | 'card' | 'till' | 'night' | 'you' | 'ana' | 'desk' | 'table' | 'list' | 'diary' | 'press' | 'door' | 'here' | 'london' | 'pile' | 'sign' | 'tray';

/** One thing that really happened in the client's app. Only the harness makes these. */
export interface Trace {
  n: number;
  name: 'press' | 'lever' | 'tap' | 'shut' | 'go' | 'fall' | 'wait' | 'keep' | 'known' | 'coin' | 'skip' | 'look' | 'ring' | 'letgo' | 'write' | 'turn' | 'pin' | 'heap' | 'out' | 'sum' | 'sign' | 'hand' | 'load' | 'feed' | 'work' | 'done';
  /** Pretend milliseconds since the app started, and how long it takes. */
  at: number;
  ms: number;
  id?: string;
  what?: 'parcel' | 'answer' | 'ask' | 'slip' | 'clerk' | 'person' | 'coin' | 'ok' | 'yes' | 'no' | 'card' | 'note';
  from?: Stop;
  to?: Stop;
  where?: Stop;
  who?: string;
  wish?: number;
  tag?: string;
  day?: string;
  want?: string;
  hour?: number;
  by?: number;
  count?: number;
  free?: boolean;
  later?: boolean;
  on?: boolean;
  text?: string;
  ok?: boolean;
}

/** What lies on the table now. Events are the show, this is the truth. */
export type Table =
  | { kind: 'twice'; wanted: number; count: number; slow: boolean; rack: { wish: number; tag: string; later: boolean; paid: boolean }[]; till: { wish: number; by: 'card' | 'night' }[] }
  | { kind: 'last-one'; a: string[]; b: string[]; list: string[]; notes: string[]; unpaid: string[]; photo: { you: boolean; ana: boolean } }
  | { kind: 'wrong-day'; diary: string; hour: number; note: string; here: number; london: number; londonDay: string }
  | { kind: 'bad-count'; days: { day: string; count: number }[]; sign: string; hand: { day: string; count: number; weeks: { sold: number; off: boolean; big: boolean }[] } | null }
  /** A line of stations, one for every step. `at` is the station that worked last, -1 before the first. */
  | { kind: 'case'; steps: string[]; thing: string; at: number; values: string[]; out: string | null; ok: boolean | null; busy: boolean; stuck: number | null };

export interface TraceBatch {
  kind: 'trace';
  now: number;
  events: Trace[];
  /** Events that were too many to send. */
  cut: number;
  table: Table | null;
}

export type CheckResults = Record<string, { ok: boolean; why?: string }>;
