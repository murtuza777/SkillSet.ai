'use client';

import { sound } from '../sound';
import { save, useSaved } from '../store';

export const SoundWord = () => {
  const on = useSaved()?.sound ?? true;
  return <button type="button" className="word" aria-pressed={on} onClick={() => { save({ sound: !on }); if (!on) sound('tap'); }}>{on ? 'Sound is on' : 'Sound is off'}</button>;
};
