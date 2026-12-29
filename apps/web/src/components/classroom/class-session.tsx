"use client";

import { ArrowLeft, BookOpen, Hand, Pause, Play, SkipBack, SkipForward, StickyNote, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { classmates, isClassmate, teachers, type ClassmateId } from "@/classroom/cast";
import { canSpeak, readingTime, ringBell, soundPreference, speak } from "@/classroom/sound";
import type { ClassRecord, ClassTalk } from "@/classroom/types";
import { useLesson, type Line } from "@/classroom/use-lesson";
import { cn } from "@/lib/utils";

import { CheckBoard } from "./check-board";
import type { Mood } from "./person";
import { AskSheet, NotebookSheet, NoteSheet } from "./panels";
import { ReportCard } from "./report-card";
import { Clock, Room } from "./room";
import { Speech } from "./speech";

/** Every so many notes in one part, the teacher notices. */
const NOTES_UNTIL_CAUGHT = 3;
const LOST = "I'm lost. Can you say that more simply?";

const pick = <T,>(options: T[], index: number) => options[index % options.length];

const cheers: Line[] = [
  { who: "kabir", say: "Show-off." },
  { who: "tunde", say: "Oh. Ohh. That's why." },
  { who: "zoya", say: "I would have said the same." },
];
const comforts: Line[] = [
  { who: "tunde", say: "I would have picked that too, honestly." },
  { who: "kabir", say: "We don't talk about that one." },
  { who: "mei", say: "Good. Now I know what not to do." },
];

type Panel = "ask" | "notebook" | { noteTo: ClassmateId } | null;

const errorText = (error: unknown) => (error instanceof Error ? error.message : "That did not go through. Try again.");

interface ClassSessionProps {
  record: ClassRecord;
  talk: ClassTalk;
  student: string;
  isGuest: boolean;
  isSample?: boolean;
}

/** A class can be sat through again: the lesson is already written, so it costs nothing. */
export function ClassSession({ record, ...props }: ClassSessionProps) {
  const [sitting, setSitting] = useState({ round: 0, record });

  return (
    <Sitting
      key={sitting.round}
      {...props}
      record={sitting.record}
      onReplay={(attended) => setSitting(({ round }) => ({ round: round + 1, record: { ...attended, finished: false, answers: [] } }))}
    />
  );
}

function Sitting({
  record,
  talk,
  student,
  isGuest,
  isSample = false,
  onReplay,
}: ClassSessionProps & { onReplay: (attended: ClassRecord) => void }) {
  const { plan, teacher } = record;
  const { parts } = plan;
  const [answers, setAnswers] = useState(record.answers);
  const [questions, setQuestions] = useState(record.questions);
  const [notes, setNotes] = useState(record.notes);
  const { name, callsOnYou, praise, correction, caught } = teachers[teacher];
  const [lesson, dispatch] = useLesson(plan, callsOnYou, record.finished ? parts.length : record.answers.length);
  const [typedTurn, setTypedTurn] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flyingNoteTo, setFlyingNoteTo] = useState<ClassmateId | null>(null);
  const soundOn = useSyncExternalStore(soundPreference.subscribe, soundPreference.get, soundPreference.getOnServer);
  const notesThisPart = useRef({ part: -1, count: 0 });

  const { stage, line, turn, part, beat, paused } = lesson;
  // Your own words are not typed out: you already know them.
  const typed = typedTurn === turn || line?.who === "you";
  const talking = stage === "lesson" || stage === "reaction";
  const held = paused || panel !== null;
  const next = useCallback(() => dispatch({ type: "next" }), [dispatch]);

  const finishTyping = useCallback(() => setTypedTurn(turn), [turn]);

  /** First press finishes the sentence, second press moves on. */
  const skip = useCallback(() => (typed ? next() : finishTyping()), [finishTyping, next, typed]);

  // Without sound, a line stays up for as long as it takes to read.
  useEffect(() => {
    if (!line || !typed || held || (soundOn && canSpeak() && line.who !== "you")) {
      return;
    }

    const timer = window.setTimeout(next, readingTime(line.say));
    return () => window.clearTimeout(timer);
  }, [held, line, next, soundOn, typed]);

  // With sound, it stays up for as long as it takes to say.
  useEffect(() => {
    if (!line || line.who === "you" || held || !soundOn || !canSpeak()) {
      return;
    }

    return speak(line.who, teacher, line.say, next);
  }, [held, line, next, soundOn, teacher]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        dispatch({ type: "pause", paused: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [dispatch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (panel || (event.target as HTMLElement).closest("input, button, a")) {
        return;
      }

      if (event.key === " " || event.key === "ArrowRight") {
        event.preventDefault();
        skip();
      } else if (event.key === "ArrowLeft") {
        dispatch({ type: "back" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch, panel, skip]);

  const dismissed = stage === "over" && !record.finished;
  useEffect(() => {
    if (!dismissed) {
      return;
    }

    talk.finish();
    if (soundPreference.get()) {
      ringBell();
    }
  }, [dismissed, talk]);

  if (stage === "over") {
    const attended = { ...record, answers, questions, notes };
    return (
      <ReportCard
        record={attended}
        onReplay={() => onReplay(attended)}
        student={student}
        canSave={isGuest && !isSample}
        isSample={isSample}
      />
    );
  }

  const { check, heading, beats } = parts[part];
  const answered = answers.find((answer) => answer.part === part);
  const at = { part, beat };

  const closePanel = () => {
    setPanel(null);
    setError(null);
  };

  const openPanel = (next: Panel) => {
    finishTyping();
    setError(null);
    setPanel(next);
  };

  const ask = async (question: string) => {
    setPending(question);
    setError(null);

    try {
      const reply = await talk.ask(question, at);
      setQuestions((current) => [...current, { part, body: question, reply }]);
      setPanel(null);
      dispatch({
        type: "say",
        lines: [
          { who: "you", say: question },
          { who: "teacher", say: reply.answer, board: reply.board },
          ...(reply.reaction ? [reply.reaction] : []),
        ],
      });
    } catch (failure) {
      setError(errorText(failure));
      setPanel("ask");
    } finally {
      setPending(null);
    }
  };

  const passNote = async (classmate: ClassmateId, body: string) => {
    setPending(body);
    setError(null);
    setFlyingNoteTo(classmate);

    try {
      const reply = await talk.passNote(classmate, body, at);
      setNotes((current) => [...current, { part, classmate, body, reply }]);

      const seen = notesThisPart.current;
      seen.count = seen.part === part ? seen.count + 1 : 1;
      seen.part = part;

      if (seen.count % NOTES_UNTIL_CAUGHT === 0) {
        window.setTimeout(() => {
          setPanel(null);
          dispatch({ type: "say", lines: [{ who: "teacher", say: caught, funny: true }] });
        }, 1800);
      }
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setPending(null);
      setFlyingNoteTo(null);
    }
  };

  const answer = (choice: number) => {
    const correct = choice === check.answer;
    setAnswers((current) => [...current, { part, choice, correct }]);
    talk.saveAnswer(part, choice);
    dispatch({
      type: "answered",
      lines: [
        { who: "teacher", say: `${correct ? praise : correction} ${check.why}` },
        pick(correct ? cheers : comforts, part),
      ],
    });
  };

  const speakerName = !line || line.who === "teacher" ? name : line.who === "you" ? "You" : classmates[line.who].name;
  const everyoneTurns = stage === "check" || line?.who === "you" || line?.funny;
  const speakerId = line && isClassmate(line.who) ? [line.who] : [];
  const readingNote = panel && typeof panel === "object" ? [panel.noteTo] : [];
  const teacherMood: Mood =
    line?.who === "teacher" && !typed
      ? "talking"
      : line?.who === "you" || stage === "check"
        ? "thinking"
        : line?.who === "kabir" || (stage === "reaction" && answered?.correct)
          ? "laughing"
          : "calm";
  const progress = (part + (stage === "lesson" ? beat / (beats.length + 1) : 1)) / parts.length;

  return (
    <Room
      teacher={teacher}
      teacherMood={teacherMood}
      writing={line?.who === "teacher" && Boolean(line.board) && !typed}
      speaker={line?.who ?? null}
      turned={everyoneTurns ? "everyone" : [...speakerId, ...readingNote]}
      laughing={Boolean(line?.funny) || line?.who === "kabir"}
      flyingNoteTo={flyingNoteTo}
      onPassNote={talking ? (noteTo) => openPanel({ noteTo }) : undefined}
      top={
        <div className="flex items-center justify-between gap-3">
          <Link href={isSample ? "/" : "/classes"} className="-ml-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-medium hover:bg-paper/60">
            <ArrowLeft className="size-5" />
            Leave
          </Link>
          <p className="truncate text-center font-medium">
            <span className="hidden sm:inline">{plan.title}, </span>part {part + 1} of {parts.length}
          </p>
          <button
            type="button"
            className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-medium hover:bg-paper/60"
            aria-pressed={soundOn}
            onClick={() => soundPreference.set(!soundOn)}
          >
            {soundOn ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
            <span>{soundOn ? "Sound on" : "Sound off"}</span>
          </button>
        </div>
      }
      board={
        stage === "lesson" ? (
          <div className="space-y-[0.35em]" key={part}>
            <h1 className="board-title mb-[0.5em]">{heading}</h1>
            {lesson.board.map((text, index) => (
              <p key={index} className={cn("board-line", index === lesson.board.length - 1 && "is-new")}>
                {text}
              </p>
            ))}
          </div>
        ) : (
          <CheckBoard key={part} check={check} choice={answered?.choice ?? null} onAnswer={answer} />
        )
      }
      side={
        <>
          <Clock progress={progress} label={`Part ${part + 1} of ${parts.length}`} />
          <div className="poster">
            <p className="font-bold">Class rules</p>
            <p>1. There are no silly questions.</p>
            <p>2. No passing notes.</p>
            <p>3. If you must, don&apos;t get caught.</p>
          </div>
        </>
      }
      speech={
        line ? (
          <>
          <Speech
            key={turn}
            name={speakerName}
            text={line.say}
            complete={typed}
            onComplete={finishTyping}
            controls={
              talking ? (
                <div className="-my-1 -mr-2 flex">
                  <button type="button" className="bubble-control" aria-label="Say that again" disabled={stage !== "lesson" || beat === 0} onClick={() => dispatch({ type: "back" })}>
                    <SkipBack className="size-5" />
                  </button>
                  <button
                    type="button"
                    className="bubble-control"
                    aria-label={paused ? "Continue the class" : "Pause the class"}
                    onClick={() => dispatch({ type: "pause", paused: !paused })}
                  >
                    {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
                  </button>
                  <button type="button" className="bubble-control" aria-label="Next line" onClick={skip}>
                    <SkipForward className="size-5" />
                  </button>
                </div>
              ) : null
            }
          />
            <p className="sr-only" aria-live="polite">
              {`${speakerName}: ${line.say}`}
            </p>
          </>
        ) : null
      }
      desk={
        <div className={cn("mx-auto grid max-w-4xl grid-cols-4 gap-2 sm:flex sm:justify-center sm:gap-3", stage === "check" && "max-sm:hidden")}>
            <button type="button" className="btn btn-primary max-sm:flex-col max-sm:gap-1 max-sm:px-0.5 max-sm:text-[0.8rem]" disabled={!talking} onClick={() => openPanel("ask")}>
              <Hand className="size-5" />
              Raise hand
            </button>
            <button
              type="button"
              className="btn max-sm:flex-col max-sm:gap-1 max-sm:px-0.5 max-sm:text-[0.8rem]"
              disabled={!talking || pending !== null}
              onClick={() => {
                openPanel("ask");
                void ask(LOST);
              }}
            >
              <span className="text-lg leading-5 font-semibold" aria-hidden>
                ??
              </span>
              I&apos;m lost
            </button>
            <button type="button" className="btn max-sm:flex-col max-sm:gap-1 max-sm:px-0.5 max-sm:text-[0.8rem]" disabled={!talking} onClick={() => openPanel({ noteTo: "kabir" })}>
              <StickyNote className="size-5" />
              Pass note
            </button>
            <button type="button" className="btn max-sm:flex-col max-sm:gap-1 max-sm:px-0.5 max-sm:text-[0.8rem]" onClick={() => openPanel("notebook")}>
              <BookOpen className="size-5" />
              Notebook
            </button>
        </div>
      }
      overlay={
        panel === "ask" ? (
          <AskSheet
            teacherName={name}
            prompts={talk.prompts?.questions(part)}
            pending={pending !== null}
            error={error}
            onAsk={ask}
            onClose={closePanel}
          />
        ) : panel === "notebook" ? (
          <NotebookSheet parts={parts.slice(0, part + 1)} currentBoard={lesson.board} questions={questions} onClose={closePanel} />
        ) : panel ? (
          <NoteSheet
            to={panel.noteTo}
            notes={notes.filter((note) => note.classmate === panel.noteTo)}
            prompts={talk.prompts?.notes(panel.noteTo)}
            pending={pending}
            error={error}
            onPick={(noteTo) => openPanel({ noteTo })}
            onSend={(note) => passNote(panel.noteTo, note)}
            onClose={closePanel}
          />
        ) : null
      }
    />
  );
}
