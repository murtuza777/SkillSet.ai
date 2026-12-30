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

/** Which bug it is. A made-up problem has a bug of its own, grown from its name, so no two look the same. */
export const bugOf = ({ family, cause, id }: Pick<Mission, 'family' | 'cause' | 'id'>) => (family === 'case' ? id : cause);

/** The bug for the stage. Before the player worked it out in the dark, not even the picture may know which one it is. */
export const bugIn = (mission: Mission, { dark }: Play, state: BugState): StageState['bug'] => ({ family: mission.family, cause: dark ? bugOf(mission) : null, state });

/** Inside a sentence: "Read the order log" becomes "read the order log". */
export const small = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
