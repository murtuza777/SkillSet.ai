import type { AskedQuestion, LessonPart } from "@/classroom/types";

const writtenDuring = (part: LessonPart) => part.beats.flatMap((beat) => (beat.board ? [beat.board] : []));

/** Everything that was on the board, with your questions where you asked them. */
export function NotebookPages({
  parts,
  questions,
  currentBoard,
}: {
  parts: LessonPart[];
  questions: AskedQuestion[];
  /** During class, the last part only has what is on the board so far. */
  currentBoard?: string[];
}) {
  return parts.map((part, index) => {
    const lines = currentBoard && index === parts.length - 1 ? currentBoard : writtenDuring(part);

    return (
      <div key={index} className="mb-8 last:mb-0">
        <h3 className="font-bold text-tick">{part.heading}</h3>
        {lines.map((line, lineIndex) => (
          <p key={lineIndex} className="whitespace-pre-wrap">
            {line}
          </p>
        ))}
        {questions
          .filter((question) => question.part === index)
          .map((question, questionIndex) => (
            <div key={questionIndex}>
              <p className="text-cross">You asked: {question.body}</p>
              <p>{question.reply.answer}</p>
            </div>
          ))}
      </div>
    );
  });
}
