/** A hook is written without its full stop. A question keeps its own mark. */
export const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);
