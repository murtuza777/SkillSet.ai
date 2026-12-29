/** Words that would clash with the mission code if a skin used them as a variable name. */
const TAKEN = new Set(
  `app async await busy book booking break card cancel case catch charge class code const continue day default delete desk diary do else enum export
  false finally find for free from function give hour id if import in item let list make message mods name new null old on paid pay person post price
  receive reply return run say seats seen self send show some static super switch take tap tear text this time timers today tomorrow true try typeof
  var void wait while with write yield`.split(/\s+/),
);

/** A name from the story that is also safe inside code: "order" becomes `order`. */
export const codeName = (word: string, fallback: string) => {
  const name = word.toLowerCase();
  return /^[a-z]{3,14}$/.test(name) && !TAKEN.has(name) ? name : fallback;
};

export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const an = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
export const money = (amount: number) => `$${amount.toFixed(2)}`;
