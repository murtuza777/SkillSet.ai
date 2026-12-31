'use client';

import { useState } from 'react';

import { api } from './api';
import { save, useSaved } from './store';

/** Deletes the card of this player, on the server and here. The game itself stays. */
export const Forget = () => {
  const player = useSaved()?.player;
  const [state, setState] = useState<'' | 'busy' | 'gone' | 'broken'>('');
  if (state === 'gone') return <p role="status">Done. Your card is deleted. Your results and your vote stay, but nothing links them to you.</p>;
  if (!player?.id) return null;
  const forget = async () => {
    setState('busy');
    if (!(await api.forget(player.id))) return setState('broken');
    save({ player: { id: '', name: '' } });
    setState('gone');
  };
  return (
    <>
      <button type="button" className="word" disabled={state === 'busy'} onClick={() => void forget()}>{state === 'busy' ? 'One moment...' : `Delete my card (${player.name})`}</button>
      {state === 'broken' && <p role="alert">That did not work. Nothing is deleted yet. Try again in a minute.</p>}
    </>
  );
};
