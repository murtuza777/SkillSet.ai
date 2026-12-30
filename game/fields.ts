/** The kinds of work you can practise. Every job in town belongs to one of them. */
export type FieldId = 'code' | 'numbers' | 'words' | 'design';

export interface Field {
  id: FieldId;
  /** One word that everybody knows. */
  name: string;
  /** What the AI does in this field. */
  ai: string;
  /** What you learn to do. */
  you: string;
  /** The doors in town where this work waits. The first one is the easiest. */
  jobs: string[];
}

export const FIELDS: Field[] = [
  { id: 'code', name: 'Apps', ai: 'The AI fixes an app.', you: 'You prove that it is really fixed.', jobs: ['rosa', 'theo', 'mina'] },
  { id: 'numbers', name: 'Numbers', ai: 'The AI writes a report.', you: 'You find the number that lies.', jobs: ['june'] },
  { id: 'words', name: 'Words', ai: 'The AI writes an ad.', you: 'You catch what it made up.', jobs: ['walt'] },
  { id: 'design', name: 'Design', ai: 'The AI builds a page.', you: 'You decide what people see first.', jobs: ['post'] },
];

export const fieldOf = (job: string): Field => FIELDS.find(({ jobs }) => jobs.includes(job)) ?? FIELDS[0];
