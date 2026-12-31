export type SkillId = 'frame' | 'delegate' | 'check' | 'decide' | 'explain' | 'alone';

/** The six skills of working with AI. Everything in the game is practice for one of them. */
export const SKILLS: { id: SkillId; name: string; about: string; does: string }[] = [
  { id: 'frame', name: 'Frame', about: 'Find the real problem', does: 'Turn a vague problem into a clear question.' },
  { id: 'delegate', name: 'Delegate', about: 'Give the AI what it needs', does: 'Decide what the AI should do, and brief it well.' },
  { id: 'check', name: 'Check', about: 'Prove it, do not trust it', does: 'Find what is wrong in work that looks finished.' },
  { id: 'decide', name: 'Decide', about: 'Own the choice', does: 'Make the call and own the result.' },
  { id: 'explain', name: 'Explain', about: 'Say it so people understand', does: 'Tell the client the truth in plain words.' },
  { id: 'alone', name: 'On your own', about: 'Without any AI', does: 'Do one key part with no AI at all.' },
];

/** Its name and what it is about, for the report. */
export const skill = (id: SkillId) => { const { name, about } = SKILLS.find((one) => one.id === id)!; return { id, name, about }; };
