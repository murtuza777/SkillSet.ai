'use client';

import { sound } from '../sound';
import { GUIDE, save, useSaved } from '../store';

/** Always there: is somebody showing me around? Switched on again, it starts from the beginning. */
export const GuideWord = () => {
  const on = useSaved()?.tips ?? true;
  const flip = () => { sound('tap'); save(on ? { tips: false } : { tips: true, taught: [], guide: { version: GUIDE, done: [] } }); };
  return <button type="button" className="word guide-word" data-on={on} aria-label={on ? 'Guide on. Switch it off' : 'Guide off. Switch it on'} onClick={flip}><span className="strike">Guide</span><span className="state"> {on ? 'on' : 'off'}</span></button>;
};
