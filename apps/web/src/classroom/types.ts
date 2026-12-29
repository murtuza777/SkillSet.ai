import type { ClassmateId, TeacherId } from "./cast";

export type Level = "new" | "some" | "deep";
export type Speaker = "teacher" | "you" | ClassmateId;

export interface Beat {
  who: "teacher" | ClassmateId;
  say: string;
  board?: string | null;
}

export interface Check {
  question: string;
  options: string[];
  answer: number;
  why: string;
}

export interface LessonPart {
  heading: string;
  beats: Beat[];
  check: Check;
}

export interface ClassPlan {
  title: string;
  parts: LessonPart[];
  takeaways: string[];
  next: string[];
}

export interface TeacherAnswer {
  answer: string;
  board?: string | null;
  reaction?: { who: ClassmateId; say: string } | null;
}

export interface AskedQuestion {
  part: number;
  body: string;
  reply: TeacherAnswer;
}

export interface PassedNote {
  part: number;
  classmate: ClassmateId;
  body: string;
  reply: string;
}

export interface CheckResult {
  part: number;
  choice: number;
  correct: boolean;
}

/** Where the class is right now, so replies can refer to what was just said. */
export interface Position {
  part: number;
  beat: number;
}

/**
 * How a class talks back. The real one goes to the API; the sample class has
 * everything prepared, which is why it only offers `prompts` and no free text.
 */
export interface ClassTalk {
  ask: (question: string, at: Position) => Promise<TeacherAnswer>;
  passNote: (classmate: ClassmateId, note: string, at: Position) => Promise<string>;
  saveAnswer: (part: number, choice: number) => void;
  finish: () => void;
  prompts?: {
    questions: (part: number) => string[];
    notes: (classmate: ClassmateId) => string[];
  };
}

export interface ClassRecord {
  plan: ClassPlan;
  teacher: TeacherId;
  topic: string;
  finished: boolean;
  answers: CheckResult[];
  questions: AskedQuestion[];
  notes: PassedNote[];
}
