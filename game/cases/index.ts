import type { Skin } from '../types';
import { FIRST } from './first';
import { FORECAST } from './forecast';
import { NEWSLETTER } from './newsletter';

/** Made-up problems that come with the game, so there is always work, also when the server is away. */
export const CASES: Skin[] = [FIRST, NEWSLETTER, FORECAST];
