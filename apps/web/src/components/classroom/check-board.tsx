import { Check as Tick, X as Cross } from "lucide-react";

import type { Check } from "@/classroom/types";
import { cn } from "@/lib/utils";

/** The question on the board. Once answered it stays up, marked, while the class reacts. */
export function CheckBoard({
  check,
  choice,
  onAnswer,
}: {
  check: Check;
  choice: number | null;
  onAnswer: (choice: number) => void;
}) {
  return (
    <fieldset className="space-y-3 sm:space-y-4">
      <legend className="board-line font-bold text-balance">{check.question}</legend>
      <div className="grid gap-2 sm:grid-cols-2 sm:gap-2.5">
        {check.options.map((option, index) => {
          const isRight = choice !== null && index === check.answer;
          const isWrong = choice === index && !isRight;

          return (
            <button
              key={option}
              type="button"
              disabled={choice !== null}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg border-2 border-chalk/70 px-3.5 py-1.5 text-left text-lg sm:min-h-12 leading-snug",
                choice === null && "hover:border-chalk-yellow hover:bg-white/10",
                isRight && "border-chalk-yellow bg-chalk-yellow text-ink",
                isWrong && "border-dashed line-through decoration-2",
                choice !== null && !isRight && !isWrong && "opacity-55",
              )}
              onClick={() => onAnswer(index)}
            >
              <span className="grid w-5 shrink-0 place-items-center font-bold" aria-hidden>
                {isRight ? <Tick className="size-5" /> : isWrong ? <Cross className="size-5" /> : "ABCD"[index]}
              </span>
              {option}
              {isRight ? <span className="sr-only">(right answer)</span> : null}
              {isWrong ? <span className="sr-only">(your answer)</span> : null}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
