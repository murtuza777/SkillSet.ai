import type { Skin } from '../types';
import { FIRST } from './first';
import { FORECAST } from './forecast';
import { NEWSLETTER } from './newsletter';
import reserve from './reserve.json';

/**
 * Made-up problems that come with the game, so there is always work, also when the server is away.
 * The ones in the reserve were invented by the AI and proven by our code.
 */
export const CASES: Skin[] = [FIRST, NEWSLETTER, FORECAST, ...(reserve as unknown as Skin[])];
