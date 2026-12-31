import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

import { clientReply } from '@/game/play';
import { buildMission, FAMILIES } from '@/game/mission';
import { practiceQuill, STUCK } from '@/game/crew';
import { READERS } from '@/game/page';
import { CASES } from '@/game/cases';
import { SKINS } from '@/game/skins';
import { LOOKS, type Mission, type Skin } from '@/game/types';
import { BUG_NAMES } from '@/ui/share';
import { NOTED } from '@/ui/play/desk';
import { thoughts } from '@/ui/play/working';
import { answers, askWhatNow, boastOf, breaths, dispute, keyOf, REACTIONS, type Spoken } from '@/ui/sound/spoken';
import * as extra from 'spoken-modules';

/**
 * Finds every sentence people and robots say out loud and writes them to a list for make-voices.py.
 * 1. Fixed text: every `{ by, text }` and every `<Say by text>` in game/ and ui/.
 * 2. Text with changing parts: every module that exports `spoken()`.
 * 3. The jobs written by hand: built here, with every cause and everything that can happen in them.
 * 4. The problems the AI made ahead of time, which callers bring. They live in the database, so what is said in them
 *    is kept in dev/pool-said.json. `npm run voices -- --pool https://the-address` writes that file again.
 * Start it with `npm run voices`.
 */
const found = new Map<string, Spoken & { from: string }>();
const add = (from: string, by: string, ...texts: string[]) => texts.forEach((text) => { const line = { by, text }; if (text.trim() && !found.has(keyOf(line))) found.set(keyOf(line), { ...line, from }); });

/** Whoever can be a client: a job that an AI invents may borrow any face, so everybody can say the sentences we wrote. */
const clients = [...new Set<string>([...SKINS.map(({ client }) => client.look), ...LOOKS])];

// 1. Fixed text, read from the source.
const unread: string[] = [];
const files = ['game', 'ui'].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name)).map((name) => join(dir, name))).filter((name) => !name.startsWith('ui/sound/'));
/** Changing text that part 2 or 3 takes care of. */
const KNOWN = new Set(`
  game/families/bad-count.ts \`By hand it is \${day}.\`
  game/play.ts text|question.say|move.client
  ui/play/ending.tsx text|line|\`\${bug}! So that is what it looks like.\`
  ui/play/meet.tsx line|part|line.text|mission.sana.meet
  ui/play/talk.tsx now.text
  ui/play/working.tsx lines[n]
  ui/play/brief.tsx thanks|\`\${client.name} sent me \${name}. I keep it.\`
  ui/play/plan.tsx what|mission.sana.plan|mission.wording.sure
  ui/ad/kit.ts text
  ui/play/desk.tsx words|mission.sana.desk
  ui/page/front-page.tsx line|reader.truth|text
`.trim().split('\n').flatMap((row) => { const [path, ...texts] = row.trim().split(' '); return texts.join(' ').split('|').map((text) => `${path} ${text}`); }));

const scan = (path: string) => {
  const source = readFileSync(path, 'utf8');
  /** This module tells its changing lines by itself, see part 2. */
  const speaks = /export const spoken\b/.test(source);
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const consts = new Map<string, ts.Expression>();
  /** Every text an expression can become, or null when it depends on something only the running game knows. With `some`: the texts that do not depend on it. */
  const values = (node: ts.Expression, deep = 0, some = false): string[] | null => {
    if (deep > 8) return null;
    const both = (a: ts.Expression, b: ts.Expression) => { const x = values(a, deep + 1, some), y = values(b, deep + 1, some); return some ? [...(x ?? []), ...(y ?? [])] : x && y && [...x, ...y]; };
    const each = (nodes: ts.Expression[]) => nodes.reduce<string[] | null>((all, one) => { const more = values(one, deep + 1, some); return some ? [...(all ?? []), ...(more ?? [])] : all && more && [...all, ...more]; }, []);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return values(node.expression, deep + 1, some);
    if (ts.isConditionalExpression(node)) return both(node.whenTrue, node.whenFalse);
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) return both(node.left, node.right);
    if (ts.isArrayLiteralExpression(node)) return each([...node.elements]);
    if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression)) {
      const table = consts.get(node.expression.text);
      if (table && ts.isObjectLiteralExpression(table)) return each(table.properties.flatMap((one) => (ts.isPropertyAssignment(one) ? [one.initializer] : [])));
      return table && ts.isArrayLiteralExpression(table) ? values(table, deep + 1, some) : null;
    }
    if (ts.isIdentifier(node)) {
      // `['One.', 'Two.'].map((text) => ({ by: 'quill', text }))`
      for (let up: ts.Node = node; up; up = up.parent) if (ts.isArrowFunction(up) && up.parameters.some(({ name }) => name.getText() === node.text)) {
        const call = up.parent;
        if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) && /^(flatM|m)ap$/.test(call.expression.name.text)) return values(call.expression.expression, deep + 1, some);
        if (!some) return null;
      }
      const start = consts.get(node.text);
      return start ? values(start, deep + 1, some) : null;
    }
    return null;
  };
  const take = (node: ts.Node, by: ts.Expression, text: ts.Expression) => {
    const who = ts.isStringLiteralLike(by) ? (by.text === 'client' ? clients : [by.text]) : /client\.look$/.test(by.getText()) ? clients : null;
    const known = KNOWN.has(`${path} ${text.getText()}`);
    const texts = values(text, 0, known);
    if (who?.includes('you')) return;
    const where = `${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
    if (who && texts) who.forEach((one) => add(where, one, ...texts));
    else if (!speaks && !known) unread.push(`${where}  ${by.getText()}: ${text.getText()}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isIdentifier(node.name)) consts.set(node.name.text, node.initializer);
    ts.forEachChild(node, visit);
  };
  visit(file);
  const look = (node: ts.Node) => {
    // Only fetches early what is said somewhere else.
    if (ts.isCallExpression(node) && node.expression.getText() === 'soon') return;
    if (ts.isObjectLiteralExpression(node)) {
      const prop = (name: string) => { const one = node.properties.find((part) => part.name?.getText() === name); return one && (ts.isPropertyAssignment(one) ? one.initializer : ts.isShorthandPropertyAssignment(one) ? one.name : undefined); };
      const by = prop('by'), text = prop('text');
      if (by && text) take(node, by, text);
    }
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText() === 'Say') {
      const attribute = (name: string) => { const one = node.attributes.properties.find((part) => ts.isJsxAttribute(part) && part.name.getText() === name) as ts.JsxAttribute | undefined; const value = one?.initializer; return value && (ts.isJsxExpression(value) ? value.expression : (value as ts.Expression)); };
      const by = attribute('by'), text = attribute('text');
      if (by && text && attribute('voice')?.getText() !== 'false') take(node, by, text);
    }
    ts.forEachChild(node, look);
  };
  look(file);
};
files.forEach(scan);

// 2. Modules that know their own sentences.
for (const [name, lines] of Object.entries(extra)) lines().forEach(({ by, text }) => add(name, by, text));

// 3. The three app jobs, and the front page.
const job = (mission: Mission) => {
  const from = `${mission.id}/${mission.cause}`;
  const { client, who } = mission.skin;
  const say = (...texts: string[]) => add(from, client.look, ...texts);
  const quill = (...texts: string[]) => add(from, 'quill', ...texts);
  say(...mission.opening.flatMap((text) => breaths(text)), ...mission.questions.flatMap((one) => breaths(one.say)));
  add(from, 'sana', mission.sana.meet, mission.sana.plan, mission.sana.desk);

  const names = mission.files.map(({ name }) => name);
  const first = Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files)[0];
  quill(`${client.name} said it? Then it must be true!`, `${client.name} sent me ${first}. I keep it.`);
  for (const name of names) if (name !== first) quill(`${name}. Crunchy.`, `${name}. Nice. What is wrong with it?`);
  // Everything Quill mutters while it works, for every way to brief it. Two lines fit into the time it takes.
  const ways = [{ text: '', clues: [], files: [first] }, { text: 'x', clues: [], files: names }, { text: '', clues: ['a'], files: names }, { text: '', clues: ['a', 'b'], files: names }, { text: '', clues: ['a', 'b', 'c'], files: names }, { text: '', clues: [], files: [], fix: 0 }, { text: '', clues: [mission.clues[0].id], files: [first] }, { text: '', clues: [], files: names, failed: [{ id: 'a', why: '' }] }];
  for (const way of ways) quill(...thoughts(mission, way));
  for (const name of names) quill(`Opening ${name}. It is short.`);

  const clues = mission.clues.map(({ id }) => id);
  const briefs = [...mission.fixes.map((_, fix) => ({ text: '', clues: [], files: [], fix })), { text: '', clues, files: [] }, { text: '', clues, files: names }, { text: '', clues: [], files: names }];
  for (const brief of briefs) quill(boastOf(practiceQuill(mission, brief).say));

  say(...askWhatNow(mission), `My ${who.many} will ask me.`);
  for (const cards of [['blame'], ['jargon'], ['never'], [], ['cause'], ['cause', 'people'], ['cause', 'people', 'fix']]) for (const fixed of [true, false]) say(...answers(clientReply(mission, cards, fixed)));
  say(`${BUG_NAMES[mission.cause]}! So that is what it looks like.`);
  add(from, 'scout', ...broken(mission));
};

/** What the client's app can show when it is broken. Scout reads it out. */
const broken = ({ family, skin }: Mission): string[] => {
  if (family === 'twice') return [1, 2, 3, 4].flatMap((want) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((got) => got !== want && got <= want * 2 + 1 && got >= want - 1).map((got) => `You wanted ${want} and ${got > want ? 'paid for' : 'got'} ${got}.`));
  if (family === 'last-one') return [...[2, 3, 4].map((n) => `${n} people have ${skin.spots[0]}.`), `${skin.spots[0]} is blocked by someone who never paid.`];
  // Other kinds of work tell their own lines with `spoken()`.
  if (family !== 'wrong-day') return [];
  const days = ['Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return ['Thursday', 'Friday'].flatMap((want) => days.filter((day) => day !== want).map((day) => `You want ${want}. The reminder says ${day}.`));
};
for (const skin of SKINS) for (const cause of Object.keys(FAMILIES[skin.family].causes)) job(buildMission(skin, cause));

// 4. The problems the AI made. What Quill says while it repairs comes from the AI at that moment, so only the ready answers are here.
const called = (skin: Skin): Spoken[] => {
  const mission = buildMission(skin, Object.keys(FAMILIES[skin.family].causes)[0]);
  const { other, skin: { client, who } } = mission;
  const by = (one: string, ...texts: string[]) => texts.map((text) => ({ by: one, text }));
  const names = mission.files.map(({ name }) => name);
  return [
    ...by(client.look, ...mission.opening.flatMap((text) => breaths(text)), ...mission.questions.flatMap(({ say }) => breaths(say)), ...askWhatNow(mission), `My ${who.many} will ask me.`),
    ...by(client.look, ...[['cause'], ['cause', 'people'], ['cause', 'people', 'fix'], ['blame'], ['never'], []].flatMap((cards) => [true, false].flatMap((fixed) => answers(clientReply(mission, cards, fixed))))),
    ...(other ? by(other.ai ? 'speaker' : other.look, ...breaths(other.says)) : []),
    ...by('quill', `${client.name} said it? Then it must be true!`, ...names.map((name) => `${name}. Crunchy.`), `Thinking about ${skin.item}s.`, mission.wording.hum),
    ...mission.fixes.flatMap(({ say }) => by('quill', boastOf(say))),
  ];
};
const SAID = 'dev/pool-said.json';
if (process.argv[3]) writeFileSync(SAID, `${JSON.stringify((JSON.parse(readFileSync(process.argv[3], 'utf8')) as Skin[]).map((skin) => ({ id: skin.id, said: Object.entries(Object.groupBy(called(skin), ({ by }) => by)).map(([by, lines]) => [by, [...new Set(lines!.map(({ text }) => text))]]) })), null, 0).replaceAll('{"id"', '\n{"id"')}\n`);
for (const skin of CASES) called(skin).forEach(({ by, text }) => add(skin.id, by, text));
for (const { id, said } of JSON.parse(readFileSync(SAID, 'utf8')) as { id: string; said: [string, string[]][] }[]) for (const [by, texts] of said) add(id, by, ...texts);

// What every client says in the same words, whatever happened. So the clients an AI invents have a voice there as well.
const ENDS = [['blame'], ['jargon'], ['never'], [], ['cause'], ['cause', 'people'], ['cause', 'people', 'fix']];
const hand = SKINS.flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).map((cause) => buildMission(skin, cause)));
const ending = (mission: Mission) => [...askWhatNow(mission), ...ENDS.flatMap((cards) => [true, false].flatMap((fixed) => answers(clientReply(mission, cards, fixed))))];
const same = hand.map(ending).reduce((all, one) => all.filter((text) => one.includes(text)));
// And what they tell about the problem, wherever it names nothing from the job itself: build the job with every word of it marked.
const marked = <T,>(value: T, key = ''): T => (typeof value === 'string' ? (['id', 'family', 'look'].includes(key) ? value : value.replace(/\b\w/g, '\u00a7$&')) : Array.isArray(value) ? value.map((one) => marked(one, key)) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([name, one]) => [name, marked(one, name)])) : value) as T;
const told = (mission: Mission) => [...mission.opening.flatMap((text) => breaths(text)), ...mission.questions.flatMap(({ say }) => breaths(say)), ...askWhatNow(mission)];
const free = SKINS.filter(({ family }) => family !== 'bad-count').flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).flatMap((cause) => { const real = new Set(told(buildMission(skin, cause))); return told(buildMission(marked(skin), cause)).filter((text) => real.has(text)); }));
const bugs = hand.filter(({ family }) => family !== 'bad-count').map(({ cause }) => `${BUG_NAMES[cause]}! So that is what it looks like.`);
// And the last word in a quarrel, with a person and with an AI.
const quarrel = [true, false].flatMap((ai) => dispute({ other: { name: 'X', job: 'x', look: 'mina', ai, says: 'x' } }));
for (const client of clients) add('every client', client, ...same, ...bugs, ...free, ...quarrel);

add('desk', 'quill', ...Object.values(STUCK));
add('desk', 'ledger', NOTED);
add('later', 'bug', 'You changed something. It still goes wrong.', 'You covered me up. Now look at everyone else.');
for (const { truth } of Object.values(READERS)) add('front page', 'ines', truth);
for (const [mine, last] of [['Done!', ' One more?'], ['Done!', ''], ['Done, just like you said.', ' One more?'], ['Done, just like you said.', '']]) add('front page', 'quill', `${mine}${last}`);
add('front page', 'quill', 'Two notes. Then it goes to print.', 'Wait, wait. Changing the page...', 'Hm? Which part should change, and how?');

// 5. Short reactions for everything an AI makes up while somebody plays.
for (const [who, few] of Object.entries(REACTIONS)) for (const texts of Object.values(few)) add('reaction', who, ...texts);

const lines = [...found].map(([key, line]) => ({ key, ...line }));
writeFileSync(process.argv[2], JSON.stringify(lines, null, 1));
console.log(`${lines.length} lines by ${new Set(lines.map(({ by }) => by)).size} voices.`);
if (unread.length) console.log(`Could not read these, they need a \`spoken()\` in their module:\n  ${unread.join('\n  ')}`);
if (LOOKS.some((look) => !REACTIONS[look])) console.log('Somebody has no reactions.');
