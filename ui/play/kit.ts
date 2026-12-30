import type { Move, Play } from '@/game/play';
import type { CheckResults, Mission } from '@/game/types';
import type { BugState, StageState } from '@/world/stage';

export interface SceneProps {
  mission: Mission;
  play: Play;
  move: (move: Move) => void;
  live: boolean;
  /** How the client's app did before anybody touched it. */
  before: CheckResults;
}

/** The bug for the stage. Before the player worked it out in the dark, not even the picture may know which one it is. */
export const bugIn = ({ family, cause }: Mission, { dark }: Play, state: BugState): StageState['bug'] => ({ family, cause: dark ? cause : null, state });

/** Inside a sentence: "Read the order log" becomes "read the order log". */
export const small = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
