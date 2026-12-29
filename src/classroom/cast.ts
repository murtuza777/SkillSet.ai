/**
 * Who is in the room. The ids are shared with the web app, which owns how each
 * person looks and sounds: apps/web/src/classroom/cast.ts.
 */
export const teacherIds = ['rao', 'bex', 'lindqvist'] as const;
export const classmateIds = ['zoya', 'kabir', 'tunde', 'mei'] as const;

export type TeacherId = (typeof teacherIds)[number];
export type ClassmateId = (typeof classmateIds)[number];

export const teachers: Record<TeacherId, { name: string; style: string }> = {
  rao: {
    name: 'Ms. Rao',
    style:
      'A warm storyteller. Opens with a small everyday scene and lets the idea fall out of it. Encouraging, never gushing.',
  },
  bex: {
    name: 'Coach Bex',
    style:
      'High energy, short sentences, treats every idea like a move to practise. Turns mistakes into "run it again".',
  },
  lindqvist: {
    name: 'Prof. Lindqvist',
    style:
      'Dry and precise. Builds from first principles, defines every term once, and slips in one deadpan joke per part.',
  },
};

/** Each classmate has a job in the lesson, so the jokes and interruptions teach something. */
export const classmates: Record<ClassmateId, { name: string; role: string }> = {
  zoya: {
    name: 'Zoya',
    role: 'Front bench, has always read ahead. Asks the sharper question that takes the idea one step deeper. A little smug, always kind.',
  },
  kabir: {
    name: 'Kabir',
    role: 'The class joker. Turns the idea into a silly comparison that is actually accurate, so it sticks.',
  },
  tunde: {
    name: 'Tunde',
    role: 'Asks what everyone else is too shy to ask. Says the common misconception out loud so the teacher can fix it.',
  },
  mei: {
    name: 'Mei',
    role: 'Practical and a bit sceptical. Wants to know where this gets used, and asks for a real example with numbers or names.',
  },
};
