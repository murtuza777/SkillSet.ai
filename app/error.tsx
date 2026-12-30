'use client';

import { useEffect } from 'react';

import { leaveAll } from '@/ui/store';

/** When the game falls over, nobody may be stuck with a black page: the open job goes, stars and jars stay. */
export default function Fallen({ error }: { error: Error }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="text-page lost">
      <h1 className="shout">The van broke down</h1>
      <p className="hook">Sorry, that was our mistake and not yours. Your stars and your jars are safe.</p>
      <button type="button" className="slab sun" onClick={() => { leaveAll(); location.reload(); }}><span className="face"><b>Back to town</b></span></button>
      <button type="button" className="slab" onClick={() => location.reload()}><span className="face"><b>Try once more</b></span></button>
    </main>
  );
}
