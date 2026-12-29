/**
 * How everyone looks and sounds. The ids are shared with the API, which owns how
 * each person teaches and talks: src/classroom/cast.ts at the repository root.
 */
export const teacherIds = ["rao", "bex", "lindqvist"] as const;
export const classmateIds = ["zoya", "kabir", "tunde", "mei"] as const;

export type TeacherId = (typeof teacherIds)[number];
export type ClassmateId = (typeof classmateIds)[number];
export type PersonId = TeacherId | ClassmateId;

export interface Voice {
  pitch: number;
  rate: number;
}

export const teachers: Record<
  TeacherId,
  {
    name: string;
    blurb: string;
    voice: Voice;
    callsOnYou: string;
    praise: string;
    correction: string;
    caught: string;
    remark: { top: string; middle: string; low: string };
  }
> = {
  rao: {
    name: "Ms. Rao",
    blurb: "Starts with a story",
    voice: { pitch: 1.1, rate: 0.98 },
    callsOnYou: "Let's hear from you. Take your time.",
    praise: "Yes, exactly that.",
    correction: "I see how you got there. Look at it this way.",
    caught: "I'm sure that note is fascinating. The board is more so. Eyes up here, please.",
    remark: {
      top: "Listened closely and made the idea their own. A pleasure to teach.",
      middle: "Good instincts. One more pass over the notes and this will stay.",
      low: "Showed up and kept trying, which is the hard part. Let's do this one again.",
    },
  },
  bex: {
    name: "Coach Bex",
    blurb: "Short, loud, energetic",
    voice: { pitch: 1.2, rate: 1.12 },
    callsOnYou: "You're up! Quick, what have you got?",
    praise: "Boom. Clean hit.",
    correction: "Good swing, wrong ball. Watch this.",
    caught: "Notes away! Heads in the game, people.",
    remark: {
      top: "Perfect form from start to finish. Move up a level.",
      middle: "Strong session. Shake off the miss and run it once more.",
      low: "Tough round, but you finished it. Same drill tomorrow.",
    },
  },
  lindqvist: {
    name: "Prof. Lindqvist",
    blurb: "Dry, precise, first principles",
    voice: { pitch: 0.75, rate: 0.94 },
    callsOnYou: "You, near the back. Your answer, please.",
    praise: "Correct. I had prepared for worse.",
    correction: "A popular answer. Also a wrong one.",
    caught: "Whatever is on that paper, it is not in the syllabus. Kindly look up.",
    remark: {
      top: "No errors found. I looked.",
      middle: "Largely sound, with one unforced error. Review it.",
      low: "Attendance was perfect. We shall build on that.",
    },
  },
};

export const classmates: Record<
  ClassmateId,
  {
    name: string;
    job: string;
    bio: string;
    voice: Voice;
    ink: string;
    signsOff: { top: string; other: string };
  }
> = {
  zoya: {
    name: "Zoya",
    job: "Takes it one step deeper",
    bio: "Has read ahead. Asks the question you would have thought of on the way home.",
    voice: { pitch: 1.3, rate: 1.08 },
    ink: "#8a4b00",
    signsOff: { top: "ok fine, you were faster than me. once.", other: "you can borrow my notes. ONE time." },
  },
  kabir: {
    name: "Kabir",
    job: "Makes it stick",
    bio: "Turns every idea into a silly comparison that turns out to be accurate.",
    voice: { pitch: 0.95, rate: 1.1 },
    ink: "#b3321a",
    signsOff: { top: "nobody likes a genius. (sit with me tomorrow)", other: "we survived. that counts as a pass." },
  },
  tunde: {
    name: "Tunde",
    job: "Asks it so you don't have to",
    bio: "Says the thing everyone is quietly confused about, so it gets cleared up.",
    voice: { pitch: 0.88, rate: 0.98 },
    ink: "#1f6b43",
    signsOff: { top: "how did you know ALL of them??", other: "i was wondering the same thing the whole time" },
  },
  mei: {
    name: "Mei",
    job: "Wants the real example",
    bio: "Not convinced until there is a number, a name, or a use for it on Monday.",
    voice: { pitch: 1.18, rate: 1.02 },
    ink: "#1d5c8f",
    signsOff: { top: "now go use it for something.", other: "try it on something real. it clicks after that." },
  },
};

export const isClassmate = (who: string): who is ClassmateId =>
  (classmateIds as readonly string[]).includes(who);
