import type { AdventureMode } from './adventure.ts';

export const ADVENTURE_MODES: { id: AdventureMode; label: string; note: string }[] = [
  { id: 'training', label: 'TRAINING', note: 'Transcript, hints, and dictionary. Replay as often as you like.' },
  { id: 'challenge', label: 'CHALLENGE', note: 'Listen first. The transcript stays hidden until you ask for it.' },
  { id: 'expert', label: 'EXPERT', note: 'No hints. Two replays. Twenty seconds to choose.' },
];

/** TRAINING, CHALLENGE, and EXPERT stay locked until the learner ticks Got it. */
export function briefingModesUnlocked(understood: boolean): boolean {
  return understood === true;
}
