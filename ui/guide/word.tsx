'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';

import type { At } from '../kit/hud';
import { sound } from '../sound';

const Film = dynamic(() => import('./film').then(({ Film: film }) => film), { ssr: false });

/** One word on every screen. It opens the film that shows how to play, at the part you are in. */
export const GuideWord = ({ at, children = 'Guide' }: { at?: At; children?: string }) => {
  const [open, setOpen] = useState(false);
  const word = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); sound('back'); word.current?.focus({ preventScroll: true }); };
  return (
    <>
      <button ref={word} type="button" className="word guide-word" aria-haspopup="dialog" onClick={() => { sound('tap'); setOpen(true); }}>{children}</button>
      {open && <Film at={at} onClose={close} />}
    </>
  );
};
