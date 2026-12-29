import type { CSSProperties, ReactNode } from "react";

import { classmateIds, classmates, isClassmate, teachers, type ClassmateId, type TeacherId } from "@/classroom/cast";
import type { Speaker } from "@/classroom/types";
import { cn } from "@/lib/utils";

import { PersonFromBehind, Portrait, WritingArm, type Mood } from "./person";

const seatPosition = (who: ClassmateId) => (classmateIds.indexOf(who) + 0.5) / classmateIds.length;

function Classmate({
  id,
  mood,
  turned,
  onPassNote,
}: {
  id: ClassmateId;
  mood: Mood;
  turned: boolean;
  onPassNote?: (id: ClassmateId) => void;
}) {
  const { name } = classmates[id];
  const seat = (
    <>
      <span className={cn("seat-flip", turned && "is-turned", mood === "laughing" && "is-laughing")}>
        <PersonFromBehind id={id} className="seat-back" />
        <Portrait id={id} mood={mood} className="seat-front" />
      </span>
      <span className="chair">{name}</span>
    </>
  );

  return onPassNote ? (
    <button type="button" className="seat" aria-label={`Pass a note to ${name}`} onClick={() => onPassNote(id)}>
      {seat}
    </button>
  ) : (
    <div className="seat">{seat}</div>
  );
}

export function Clock({ progress, label }: { progress: number; label: string }) {
  return (
    <svg viewBox="0 0 100 100" className="clock" role="img" aria-label={label}>
      <circle cx="50" cy="50" r="46" fill="#fff" stroke="#1d2b3a" strokeWidth="5" />
      {[...Array(12)].map((_, hour) => (
        <path key={hour} d="M50 10V17" stroke="#1d2b3a" strokeWidth="3" transform={`rotate(${hour * 30} 50 50)`} />
      ))}
      <path d="M50 50V30" stroke="#1d2b3a" strokeWidth="5" strokeLinecap="round" transform={`rotate(${270 + progress * 30} 50 50)`} />
      <path
        d="M50 50V18"
        stroke="#d8432e"
        strokeWidth="3.4"
        strokeLinecap="round"
        className="clock-hand"
        style={{ transform: `rotate(${progress * 360}deg)` }}
      />
      <circle cx="50" cy="50" r="4" fill="#1d2b3a" />
    </svg>
  );
}

/**
 * The classroom seen from your desk. Classmates sit in front of you, so you see the
 * backs of their heads until they have a reason to turn around.
 */
export function Room({
  teacher,
  teacherMood = "calm",
  writing = false,
  speaker,
  speech,
  turned,
  laughing = false,
  top,
  board,
  side,
  desk,
  overlay,
  flyingNoteTo,
  onPassNote,
}: {
  teacher: TeacherId;
  teacherMood?: Mood;
  writing?: boolean;
  speaker: Speaker | null;
  speech: ReactNode;
  /** Who is facing you. */
  turned: ClassmateId[] | "everyone";
  laughing?: boolean;
  top?: ReactNode;
  board: ReactNode;
  side?: ReactNode;
  desk: ReactNode;
  overlay?: ReactNode;
  flyingNoteTo?: ClassmateId | null;
  onPassNote?: (id: ClassmateId) => void;
}) {
  const tail = speaker && isClassmate(speaker) ? seatPosition(speaker) : 0.5;

  return (
    <div className="room">
      {top ? <div className="room-top">{top}</div> : null}
      <div className="room-wall">
        <div className="room-teacher">
          <div className="teacher-figure">
            <Portrait id={teacher} mood={teacherMood} />
            <WritingArm id={teacher} className={cn("teacher-arm", writing && "is-writing")} />
          </div>
          <div className="lectern">{teachers[teacher].name}</div>
        </div>
        <div className="board">
          <div className="board-surface">{board}</div>
          <div className="board-tray" aria-hidden>
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="room-side">{side}</div>
        <div
          className="room-speech"
          data-from={!speaker ? "nobody" : speaker === "teacher" ? "teacher" : "seat"}
          style={{ "--seat": tail } as CSSProperties}
        >
          {speech}
        </div>
      </div>
      <div className="room-seats">
        <div className="seats">
          {classmateIds.map((id) => (
            <Classmate
              key={id}
              id={id}
              turned={turned === "everyone" || turned.includes(id)}
              mood={speaker === id ? "talking" : laughing ? "laughing" : "calm"}
              onPassNote={onPassNote}
            />
          ))}
          {flyingNoteTo ? (
            <span className="flying-note" style={{ "--seat": seatPosition(flyingNoteTo) } as CSSProperties} aria-hidden />
          ) : null}
        </div>
      </div>
      <div className="room-desk">{desk}</div>
      {overlay}
    </div>
  );
}
