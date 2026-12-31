const SKIP = new Set('a an and any are at be but by can do does for from has have i if in into is it its me my no not of on or our please should so that the them then there they this to up us was we what when who will with would you your'.split(' '));

const stem = (word: string) => word.replace(/(ing|ed|es|s|ly)$/, '');

export const tokens = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9: ]/g, ' ').split(/\s+/).filter((word) => word.length > 1 && !SKIP.has(word)).map(stem);

/** How much of what the player wrote is found in each option. Good enough to skip many AI calls. */
export const bestMatch = <T>(text: string, options: T[], words: (option: T) => string, need = 2): T | null => {
  const said = new Set(tokens(text));
  const scored = options.map((option) => {
    const has = new Set(tokens(words(option)));
    return { option, score: [...said].filter((word) => has.has(word)).length };
  }).sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  if (!first || first.score < Math.min(need, said.size)) return null;
  // Two options that fit equally well means we did not really understand.
  return second && second.score === first.score ? null : first.option;
};

/** The same seed always gives the same order, so a reload does not move the answers. */
export const shuffle = <T>(list: T[], seed: number): T[] => {
  let state = seed || 1;
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
  next();
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export type DiffLine = { kind: 'same' | 'add' | 'cut'; text: string };

export const diff = (before: string, after: string): DiffLine[] => {
  const a = before.split('\n'), b = after.split('\n');
  const size = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) size[i][j] = a[i] === b[j] ? size[i + 1][j + 1] + 1 : Math.max(size[i + 1][j], size[i][j + 1]);
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { out.push({ kind: 'same', text: a[i] }); i++; j++; }
    else if (i < a.length && (j >= b.length || size[i + 1][j] >= size[i][j + 1])) out.push({ kind: 'cut', text: a[i++] });
    else out.push({ kind: 'add', text: b[j++] });
  }
  return out;
};

/** An AI likes to write `Nora says: "It is the rounding."` where only Nora's own words belong. */
export const ownWords = (name: string, says: string) => {
  const rest = says.trim().replace(new RegExp(`^${name} (says|thinks)( that)?\\b[:,]?\\s*`), '');
  const bare = rest.replace(/^(['"“])(.*)['"”]$/s, '$2').trim();
  return bare.charAt(0).toUpperCase() + bare.slice(1);
};
