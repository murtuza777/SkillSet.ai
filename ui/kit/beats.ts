/** A word every 88 ms when nobody can be heard. */
const WORD = 88;
/** The words run a little ahead of the voice: nobody should have to wait for slow speech. */
const AHEAD = 0.74;

/** When each word appears, in milliseconds: long words and the end of a sentence take the voice longer. */
export const beats = (text: string, seconds: number | null) => {
  const words = text.trim().split(/\s+/);
  if (seconds === null) return words.map((_, i) => (i + 1) * WORD);
  const weights = words.map((word) => word.length + 2 + (/[.!?…]["”]?$/.test(word) ? 5 : /[,:;]$/.test(word) ? 2 : 0));
  const all = weights.reduce((sum, one) => sum + one, 0);
  let sum = 0;
  // The first word is there with the first sound.
  return weights.map((one) => { const at = (sum / all) * seconds * 1000 * AHEAD; sum += one; return Math.max(at, 40); });
};
