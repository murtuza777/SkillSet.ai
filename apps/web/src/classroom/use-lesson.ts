import { useReducer } from "react";

import type { ClassPlan, Speaker } from "./types";

export interface Line {
  who: Speaker;
  say: string;
  board?: string | null;
  /** The rest of the class finds this funny. */
  funny?: boolean;
}

export interface LessonState {
  /** lesson: the script plays. check: waiting for an answer. reaction: the class responds to it. */
  stage: "lesson" | "check" | "reaction" | "over";
  part: number;
  beat: number;
  line: Line | null;
  /** Goes up with every line, so the same words said twice still count as two lines. */
  turn: number;
  /** Lines waiting to be said before the script continues. */
  queue: Line[];
  board: string[];
  paused: boolean;
}

type Action =
  | { type: "next" }
  | { type: "back" }
  | { type: "say"; lines: Line[] }
  | { type: "answered"; lines: Line[] }
  | { type: "pause"; paused: boolean };

const say = (state: LessonState, line: Line, queue = state.queue): LessonState => ({
  ...state,
  line,
  queue,
  turn: state.turn + 1,
  board: line.board ? [...state.board, line.board] : state.board,
});

const startPart = (plan: ClassPlan, state: LessonState, part: number): LessonState =>
  part < plan.parts.length
    ? say({ ...state, stage: "lesson", part, beat: 0, board: [] }, plan.parts[part].beats[0], [])
    : { ...state, stage: "over", line: null, queue: [] };

const createReducer =
  (plan: ClassPlan, callsOnYou: string) =>
  (state: LessonState, action: Action): LessonState => {
    switch (action.type) {
      case "next": {
        if (state.stage === "check" || state.stage === "over") {
          return state;
        }

        if (state.queue.length > 0) {
          return say(state, state.queue[0], state.queue.slice(1));
        }

        if (state.stage === "reaction") {
          return startPart(plan, state, state.part + 1);
        }

        const beat = state.beat + 1;
        const { beats } = plan.parts[state.part];
        return beat < beats.length
          ? say({ ...state, beat }, beats[beat])
          : say({ ...state, stage: "check" }, { who: "teacher", say: callsOnYou });
      }
      case "back": {
        if (state.stage !== "lesson" || state.beat === 0) {
          return state;
        }

        const beat = state.beat - 1;
        // The line is already on the board; say it again without writing it twice.
        return say({ ...state, beat }, { ...plan.parts[state.part].beats[beat], board: null }, []);
      }
      case "say":
        return action.lines.length > 0
          ? say(state, action.lines[0], [...action.lines.slice(1), ...state.queue])
          : state;
      case "answered":
        return state.stage === "check"
          ? say({ ...state, stage: "reaction", paused: false }, action.lines[0], action.lines.slice(1))
          : state;
      case "pause":
        return { ...state, paused: action.paused };
    }
  };

const seated: LessonState = {
  stage: "lesson",
  part: 0,
  beat: 0,
  line: null,
  turn: 0,
  queue: [],
  board: [],
  paused: false,
};

/** Walks through a class line by line. `from` is the first part that still needs an answer. */
export const useLesson = (plan: ClassPlan, callsOnYou: string, from: number) =>
  useReducer(createReducer(plan, callsOnYou), from, (part) => startPart(plan, seated, part));
