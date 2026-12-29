import type { TeacherId } from "@/classroom/cast";
import type { AskedQuestion, CheckResult, ClassPlan, Level, PassedNote } from "@/classroom/types";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  error?: {
    message: string;
    details: unknown;
  };
}

export interface AuthMe {
  user: {
    id: string;
    email: string;
    status: "active" | "guest";
  };
  profile: {
    displayName: string;
  };
}

export interface ClassSummary {
  id: string;
  topic: string;
  title: string;
  level: Level;
  teacher: TeacherId;
  status: "ready" | "finished";
  answered: number;
  correct: number;
  createdAt: string;
  finishedAt: string | null;
}

export interface ClassList {
  classes: ClassSummary[];
  today: { used: number; limit: number };
}

export interface ClassDetail {
  id: string;
  status: "ready" | "finished";
  topic: string;
  level: Level;
  teacher: TeacherId;
  plan: ClassPlan;
  answers: CheckResult[];
  messages: Array<({ kind: "question" } & AskedQuestion) | ({ kind: "note" } & PassedNote)>;
}
