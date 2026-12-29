"use client";

import { SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { classmateIds, classmates, type ClassmateId } from "@/classroom/cast";
import type { AskedQuestion, LessonPart, PassedNote } from "@/classroom/types";
import { cn } from "@/lib/utils";

import { NotebookPages } from "./notebook-pages";
import { Portrait } from "./person";

/** Something lying on your desk: slides up from the bottom, closes with Escape. */
function Sheet({
  title,
  onClose,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <section
      role="dialog"
      aria-label={title}
      className={cn(
        "absolute inset-x-0 bottom-0 z-10 mx-auto flex max-h-[80%] w-full max-w-xl flex-col rounded-t-2xl border-2 border-b-0 border-ink bg-paper shadow-[0_-12px_40px_rgb(29_43_58/0.28)]",
        className,
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b-2 border-ink px-5 py-3">
        <h2 className="font-semibold">{title}</h2>
        <button type="button" className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-wall" aria-label="Close" onClick={onClose}>
          <X className="size-5" />
        </button>
      </header>
      {children}
    </section>
  );
}

function Composer({
  label,
  placeholder,
  maxLength,
  prompts,
  pending,
  error,
  onSend,
}: {
  label: string;
  placeholder: string;
  maxLength: number;
  /** Ready-made lines. When given, they replace free typing. */
  prompts?: string[];
  pending: boolean;
  error: string | null;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  return (
    <div className="space-y-3 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {prompts ? (
        <>
          <p className="text-sm text-ink-soft">This is the sample class, so pick a line. In your own class you can write anything.</p>
          <div className="flex flex-col gap-2">
            {prompts.map((prompt) => (
              <button key={prompt} type="button" className="btn justify-start text-left" disabled={pending} onClick={() => onSend(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim() && !pending) {
              onSend(text.trim());
              setText("");
            }
          }}
        >
          <input
            ref={input}
            className="field"
            aria-label={label}
            placeholder={placeholder}
            maxLength={maxLength}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit" className="btn btn-primary shrink-0" disabled={pending || !text.trim()} aria-label="Send">
            <SendHorizontal className="size-5" />
          </button>
        </form>
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-cross">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AskSheet({
  teacherName,
  prompts,
  pending,
  error,
  onAsk,
  onClose,
}: {
  teacherName: string;
  prompts?: string[];
  pending: boolean;
  error: string | null;
  onAsk: (question: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={pending ? `${teacherName} is thinking…` : `Your hand is up. What do you want to ask?`} onClose={onClose}>
      <Composer
        label={`Question for ${teacherName}`}
        placeholder="Why does…"
        maxLength={400}
        prompts={prompts}
        pending={pending}
        error={error}
        onSend={onAsk}
      />
    </Sheet>
  );
}

export function NoteSheet({
  to,
  notes,
  prompts,
  pending,
  error,
  onPick,
  onSend,
  onClose,
}: {
  to: ClassmateId;
  notes: PassedNote[];
  prompts?: string[];
  pending: string | null;
  error: string | null;
  onPick: (id: ClassmateId) => void;
  onSend: (note: string) => void;
  onClose: () => void;
}) {
  const { name, ink } = classmates[to];
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [notes.length, pending, to]);

  return (
    <Sheet title={`A note to ${name}`} onClose={onClose}>
      <div className="flex gap-2 overflow-x-auto px-5 pt-3">
        {classmateIds.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === to}
            className={cn(
              "flex min-h-11 items-center gap-1.5 rounded-full border-2 py-0.5 pr-3 pl-1.5 text-sm font-medium",
              id === to ? "border-ink bg-pencil" : "border-transparent hover:bg-wall",
            )}
            onClick={() => onPick(id)}
          >
            <Portrait id={id} className="size-8" />
            {classmates[id].name}
          </button>
        ))}
      </div>
      {notes.length > 0 || pending ? (
        <div ref={log} className="ruled mx-5 mt-3 max-h-56 overflow-y-auto border-2 border-ink py-1 pr-4 pl-14 font-hand text-lg">
          {notes.map((note, index) => (
            <div key={index}>
              <p>{note.body}</p>
              <p style={{ color: ink }}>{note.reply}</p>
            </div>
          ))}
          {pending ? (
            <>
              <p>{pending}</p>
              <p className="text-ink-soft">{name} is writing…</p>
            </>
          ) : null}
        </div>
      ) : (
        <p className="px-5 pt-3 text-ink-soft">{classmates[to].bio}</p>
      )}
      <Composer
        key={to}
        label={`Note to ${name}`}
        placeholder="psst…"
        maxLength={240}
        prompts={prompts}
        pending={pending !== null}
        error={error}
        onSend={onSend}
      />
    </Sheet>
  );
}

export function NotebookSheet({
  parts,
  currentBoard,
  questions,
  onClose,
}: {
  /** Parts reached so far. */
  parts: LessonPart[];
  currentBoard: string[];
  questions: AskedQuestion[];
  onClose: () => void;
}) {
  return (
    <Sheet title="Your notebook" onClose={onClose} className="max-w-2xl">
      <div className="ruled min-h-64 overflow-y-auto py-1 pr-5 pb-8 pl-14 font-hand text-lg">
        <NotebookPages parts={parts} questions={questions} currentBoard={currentBoard} />
      </div>
    </Sheet>
  );
}
