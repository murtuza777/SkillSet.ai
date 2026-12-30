import { newAd } from '@/game/ad';

import { save, type Saved } from '../store';

/** Is there an ad half done? */
export const adHalf = ({ ad }: Pick<Saved, 'ad'>) => Boolean(ad && ad.scene !== 'friday');

/** Goes on with the ad that is half done, or starts a new one that brings other inventions. Walt has somebody now, so he stops ringing. */
export const openAd = () => save((now) => ({ calls: now.calls.filter(({ stop }) => stop !== 'walt'), ...(adHalf(now) ? {} : { ad: newAd(crypto.randomUUID(), 1 + Math.floor(Math.random() * 1e9), now.seen.walt ?? [], Date.now()) }) }));
