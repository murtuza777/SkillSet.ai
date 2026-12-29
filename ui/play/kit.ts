import type { Move, Play } from '@/game/play';
import type { CheckResults, Mission } from '@/game/types';

export interface SceneProps {
  mission: Mission;
  play: Play;
  move: (move: Move) => void;
  live: boolean;
  /** How the client's app did before anybody touched it. */
  before: CheckResults;
}
