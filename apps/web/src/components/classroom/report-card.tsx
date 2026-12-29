import { Check, RotateCcw, X } from "lucide-react";
import Link from "next/link";

import { classmateIds, classmates, teachers } from "@/classroom/cast";
import type { ClassRecord } from "@/classroom/types";
import { cn } from "@/lib/utils";

import { NotebookPages } from "./notebook-pages";
import { Portrait } from "./person";

const superlative = (score: number, total: number, questions: number, notes: number) => {
  if (notes >= 4 && notes > questions) return "Most likely to be moved to the front row";
  if (questions >= 3) return "Most likely to ask why";
  if (score === total) return "Most likely to explain this to a friend";
  return "Most likely to come back tomorrow";
};

const count = (amount: number, one: string, many: string) =>
  amount === 0 ? `no ${many}` : amount === 1 ? `1 ${one}` : `${amount} ${many}`;

export function ReportCard({
  record,
  student,
  canSave,
  isSample,
  onReplay,
}: {
  record: ClassRecord;
  student: string;
  /** The student is a guest and would lose this card. */
  canSave: boolean;
  isSample: boolean;
  onReplay: () => void;
}) {
  const { plan, teacher, answers, questions, notes } = record;
  const total = plan.parts.length;
  const score = answers.filter((answer) => answer.correct).length;
  const { name, remark } = teachers[teacher];
  const verdict = score === total ? remark.top : score * 2 >= total ? remark.middle : remark.low;

  return (
    <main className="min-h-dvh bg-dado px-4 py-8 sm:py-12">
      <article className="mx-auto max-w-3xl border-2 border-ink bg-paper shadow-[0_18px_50px_rgb(29_43_58/0.35)]">
        <header className="flex items-start justify-between gap-4 border-b-2 border-ink px-5 py-5 sm:px-8">
          <div>
            <p className="text-ink-soft">Report card for {student}</p>
            <h1 className="mt-1 text-2xl leading-tight font-semibold text-balance sm:text-3xl">{plan.title}</h1>
          </div>
          <Portrait id={teacher} mood={score === total ? "laughing" : "calm"} className="w-20 shrink-0 sm:w-24" />
        </header>

        <div className="grid border-b-2 border-ink sm:grid-cols-[3fr_2fr]">
          <section className="px-5 py-5 sm:px-8">
            <h2 className="font-semibold">
              Called on {total} times, right {score}
            </h2>
            <ul className="mt-3 space-y-2">
              {plan.parts.map((part, index) => {
                const correct = answers.find((answer) => answer.part === index)?.correct ?? false;
                return (
                  <li key={index} className="flex items-start gap-3">
                    {correct ? <Check className="size-6 shrink-0 text-tick" strokeWidth={3} /> : <X className="size-6 shrink-0 text-cross" strokeWidth={3} />}
                    <div>
                      {part.heading}
                      <span className="sr-only">{correct ? ": right" : ": not yet"}</span>
                      {correct ? null : <p className="text-sm text-ink-soft">{part.check.why}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-ink-soft">
              Raised a hand for {count(questions.length, "question", "questions")}, passed {count(notes.length, "note", "notes")}.
            </p>
          </section>
          <section className="border-t-2 border-ink px-5 py-5 sm:border-t-0 sm:border-l-2 sm:px-8">
            <h2 className="font-semibold">{name} writes</h2>
            <p className="mt-2 font-hand text-xl leading-snug">{verdict}</p>
            <p className="mt-4 inline-block -rotate-2 rounded border-2 border-cross px-3 py-1.5 leading-snug font-semibold text-cross">
              {superlative(score, total, questions.length, notes.length)}
            </p>
          </section>
        </div>

        <section className="ruled border-b-2 border-ink py-1 pr-5 pb-7 pl-14 text-lg sm:pr-8">
          <h2 className="font-semibold">Keep this</h2>
          <ul className="font-hand text-xl leading-8">
            {plan.takeaways.map((takeaway) => (
              <li key={takeaway}>{takeaway}</li>
            ))}
          </ul>
          <details className="mt-8">
            <summary className="min-h-8 cursor-pointer font-medium underline underline-offset-4">Open the whole notebook</summary>
            <div className="mt-8 font-hand leading-8">
              <NotebookPages parts={plan.parts} questions={questions} />
            </div>
          </details>
        </section>

        <section className="grid gap-x-6 gap-y-4 border-b-2 border-ink px-5 py-5 sm:grid-cols-2 sm:px-8" aria-label="Signed by your classmates">
          {classmateIds.map((id) => (
            <p key={id} className="flex items-center gap-3">
              <Portrait id={id} className="w-12 shrink-0" />
              <span className="font-hand text-lg leading-snug" style={{ color: classmates[id].ink }}>
                {score === total ? classmates[id].signsOff.top : classmates[id].signsOff.other} <b>{classmates[id].name}</b>
              </span>
            </p>
          ))}
        </section>

        <footer className="space-y-4 px-5 py-6 sm:px-8">
          {canSave ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-wall px-4 py-3">
              <p>You are here as a guest. An account keeps this card and gives you more classes a day.</p>
              <Link href="/auth?mode=register" className="btn btn-primary">
                Keep my report card
              </Link>
            </div>
          ) : null}
          <div>
            <h2 className="font-semibold">{isSample ? "Now pick your own topic" : "Your next class"}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {plan.next.map((topic) => (
                <Link key={topic} href={`/?topic=${encodeURIComponent(topic)}`} className="btn">
                  {topic}
                </Link>
              ))}
              <Link href="/" className={cn("btn", !canSave && "btn-primary")}>
                Something else
              </Link>
              <button type="button" className="btn" onClick={onReplay}>
                <RotateCcw className="size-4" />
                Sit through this one again
              </button>
            </div>
          </div>
        </footer>
      </article>
    </main>
  );
}
