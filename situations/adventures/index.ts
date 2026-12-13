import type { SituationLevel } from '../types.ts';
import type { Adventure } from '../adventure.ts';
import { AIRPORT_ADVENTURES } from './airport.ts';
import { HOSPITAL_ADVENTURES } from './hospital.ts';
import { EXAMPLE_ADVENTURES } from '../examplePack.ts';

export const ADVENTURES: Adventure[] = [...HOSPITAL_ADVENTURES, ...AIRPORT_ADVENTURES, ...EXAMPLE_ADVENTURES];

export function adventureById(id: string): Adventure | null {
  return ADVENTURES.find((item) => item.id === id) ?? null;
}

export function adventureFor(situationId: string, level: SituationLevel): Adventure | null {
  return ADVENTURES.find((item) => item.situationId === situationId && item.level === level) ?? null;
}
