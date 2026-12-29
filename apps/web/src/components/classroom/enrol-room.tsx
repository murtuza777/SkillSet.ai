"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { isClassmate, classmates, teacherIds, teachers, type TeacherId } from "@/classroom/cast";
import { bookClass } from "@/classroom/live-class";
import { ringBell, soundPreference } from "@/classroom/sound";
import type { Level } from "@/classroom/types";
import type { Line } from "@/classroom/use-lesson";
import { SiteHeader } from "@/components/layout/site-header";
import { useSession } from "@/hooks/use-session";
import { ApiError, postJson } from "@/lib/api-client";
import { cn } from "@/lib/utils";

import { Portrait } from "./person";
import { Clock, Room } from "./room";
import { Speech } from "./speech";

const levels: Array<{ id: Level; label: string }> = [
  { id: "new", label: "I'm new to it" },
  { id: "some", label: "I know a bit" },
  { id: "deep", label: "Go deep" },
];

const examples = ["How vaccines teach the body", "Reading a balance sheet", "What a black hole is"];

const beforeClass: Line[] = [
  { who: "teacher", say: "Write a topic on the board. I'll have a five-minute class ready for you." },
  { who: "kabir", say: "Pick something weird." },
  { who: "tunde", say: "Is it okay if I know nothing about it?" },
  { who: "teacher", say: "That is the best way to arrive, Tunde." },
  { who: "mei", say: "Pick something we can use on Monday." },
  { who: "zoya", say: "I've already read about all of them." },
];

/** Roll call: plays while the lesson is being written, however long that takes. */
const rollCall: Line[] = [
  { who: "teacher", say: "Settle down, please. Zoya?" },
  { who: "zoya", say: "Present. Since ten minutes ago." },
  { who: "teacher", say: "Kabir?" },
  { who: "kabir", say: "Physically, yes." },
  { who: "teacher", say: "Tunde?" },
  { who: "tunde", say: "Here! Is this the right room?" },
  { who: "teacher", say: "It is. Mei?" },
  { who: "mei", say: "Present. What are we getting out of this one?" },
  { who: "teacher", say: "You'll see. And we have someone new at the back. Give me a moment to finish the board." },
  { who: "kabir", say: "Psst. New kid. You can pass me notes during class. Click on my chair." },
  { who: "teacher", say: "I heard that, Kabir." },
];

const lineTime = (line: Line) => 1700 + line.say.length * 45;

export function EnrolRoom({ initialTopic }: { initialTopic: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const [topic, setTopic] = useState(initialTopic);
  const [level, setLevel] = useState<Level>("new");
  const [teacher, setTeacher] = useState<TeacherId>("rao");
  const [cue, setCue] = useState({ script: beforeClass, index: 0, typed: false });

  const book = useMutation({
    mutationFn: async () => {
      // No sign-up wall: the first class starts with a guest session.
      if (!session) {
        await postJson("/auth/guest");
      }

      return bookClass({ topic: topic.trim(), level, teacher });
    },
    onSuccess: ({ id }) => {
      void queryClient.invalidateQueries();
      router.push(`/classroom/${id}`);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["session"] });
      setCue({ script: beforeClass, index: 0, typed: true });
    },
  });
  const preparing = book.isPending || book.isSuccess;

  const start = () => {
    if (topic.trim().length < 2 || preparing) {
      return;
    }

    if (soundPreference.get()) {
      ringBell();
    }

    setCue({ script: rollCall, index: 0, typed: false });
    book.mutate();
  };

  const line = cue.script[cue.index];
  useEffect(() => {
    const timer = window.setTimeout(
      () => setCue(({ script, index }) => ({ script, index: (index + 1) % script.length, typed: false })),
      lineTime(line),
    );
    return () => window.clearTimeout(timer);
  }, [line]);

  const finishTyping = useCallback(() => setCue((current) => ({ ...current, typed: true })), []);
  const outOfClasses = book.error instanceof ApiError && book.error.status === 402;
  const isGuest = session?.user.status !== "active";

  return (
    <Room
      teacher={teacher}
      teacherMood={line.who === "teacher" && !cue.typed ? "talking" : line.who === "kabir" ? "laughing" : "calm"}
      writing={preparing && line.who === "teacher"}
      speaker={line.who}
      turned={isClassmate(line.who) ? [line.who] : []}
      top={<SiteHeader />}
      board={
        preparing ? (
          <div className="space-y-3" role="status">
            <h1 className="board-title">{topic}</h1>
            <p className="board-line">Class starts in a moment. Take a seat.</p>
          </div>
        ) : (
          <form
            id="enrol"
            className="flex min-h-full flex-col justify-center gap-[clamp(0.8rem,2.6cqi,1.5rem)]"
            onSubmit={(event) => {
              event.preventDefault();
              start();
            }}
          >
            <h1 className="board-title">
              <label htmlFor="topic">What do you want to understand today?</label>
            </h1>
            <input
              id="topic"
              className="w-full border-b-[3px] border-dashed border-chalk/70 bg-transparent pb-1 text-[clamp(1.35rem,4.4cqi,2.1rem)] text-chalk outline-none placeholder:text-chalk/55 focus:border-solid focus:border-chalk-yellow"
              placeholder="why planes stay up"
              required
              minLength={2}
              autoComplete="off"
              maxLength={160}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
            />
            <p className="text-[clamp(1rem,2.6cqi,1.25rem)] leading-relaxed max-md:hidden">
              <span className="opacity-75">For example: </span>
              {examples.map((example, index) => (
                <span key={example}>
                  {index > 0 ? ", " : ""}
                  <button type="button" className="underline decoration-dotted underline-offset-4 hover:text-chalk-yellow" onClick={() => setTopic(example)}>
                    {example}
                  </button>
                </span>
              ))}
            </p>
            <div className="grid grid-cols-3 gap-2 sm:flex" role="group" aria-label="How well you know it">
              {levels.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={level === id}
                  className={cn(
                    "min-h-11 rounded-full border-2 text-[clamp(0.95rem,2.6cqi,1.2rem)] sm:px-4",
                    level === id ? "border-chalk-yellow bg-chalk-yellow text-ink" : "border-chalk/60 hover:border-chalk-yellow",
                  )}
                  onClick={() => setLevel(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </form>
        )
      }
      side={<Clock progress={0} label="Class has not started" />}
      speech={
        <Speech
          key={`${cue.script === rollCall}-${cue.index}`}
          name={line.who === "teacher" ? teachers[teacher].name : isClassmate(line.who) ? classmates[line.who].name : ""}
          text={line.say}
          complete={cue.typed}
          onComplete={finishTyping}
        />
      }
      desk={
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {book.error ? (
            <p role="alert" className="font-medium">
              {book.error.message}{" "}
              {outOfClasses && isGuest ? (
                <Link href="/auth?mode=register" className="underline underline-offset-4">
                  Create an account for more classes
                </Link>
              ) : outOfClasses ? (
                "New seats open 24 hours after your first class."
              ) : null}
            </p>
          ) : (
            <div className="flex gap-2" role="group" aria-label="Who is teaching">
              {teacherIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={teacher === id}
                  disabled={preparing}
                  className={cn("btn flex-1 gap-2 px-2 py-1 text-left text-sm sm:flex-none sm:pr-4", teacher === id && "bg-chalk-yellow")}
                  onClick={() => setTeacher(id)}
                >
                  <Portrait id={id} className="w-9 shrink-0 max-sm:hidden sm:w-11" />
                  <span>
                    <span className="block font-semibold">{teachers[id].name}</span>
                    <span className="hidden text-ink-soft md:block">{teachers[id].blurb}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <button type="submit" form="enrol" className="btn btn-primary shrink-0 px-6 text-lg" disabled={preparing}>
            <BellRing className="size-5" />
            {preparing ? "Class is starting…" : "Ring the bell"}
          </button>
        </div>
      }
    />
  );
}
