"use client";

import { useEffect, useState, type ReactNode } from "react";

const LETTERS_PER_SECOND = 48;

/** One line of speech, appearing at talking speed. Mount it with a new `key` for every line. */
export function Speech({
  name,
  text,
  complete,
  onComplete,
  controls,
}: {
  name: string;
  text: string;
  /** Show everything at once. */
  complete: boolean;
  onComplete: () => void;
  controls?: ReactNode;
}) {
  const [shown, setShown] = useState(0);
  const finished = complete || shown >= text.length;

  useEffect(() => {
    if (complete) {
      return;
    }

    const start = performance.now();
    const timer = window.setInterval(() => {
      const letters = Math.round(((performance.now() - start) / 1000) * LETTERS_PER_SECOND);
      setShown(letters);

      if (letters >= text.length) {
        window.clearInterval(timer);
        onComplete();
      }
    }, 40);

    return () => window.clearInterval(timer);
  }, [complete, onComplete, text]);

  return (
    <div className="bubble">
      <div className="bubble-name">
        <p>{name}</p>
        {controls}
      </div>
      {/* The unseen rest keeps its place, so the bubble has its full size from the start. */}
      <p aria-hidden>
        {finished ? text : text.slice(0, shown)}
        {finished ? null : <span className="invisible">{text.slice(shown)}</span>}
      </p>
    </div>
  );
}
