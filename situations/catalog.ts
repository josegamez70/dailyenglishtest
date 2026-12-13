import type { SituationCard, SituationLevel } from './types.ts';
import { BANK_B1, BANK_B2 } from './bank.ts';
import { BANK_C1 } from './bankC1.ts';
import { RESTAURANT_B1 } from './restaurant.ts';
import { RESTAURANT_B2, RESTAURANT_C1 } from './restaurantLevels.ts';
import { AIRPORT_B1 } from './airport.ts';
import { AIRPORT_B2, AIRPORT_C1 } from './airportLevels.ts';
import { EXAMPLE_SCENARIOS } from './examplePack.ts';
import type { SituationScenario } from './types.ts';

export const SITUATION_SCENARIOS: SituationScenario[] = [
  BANK_B1,
  BANK_B2,
  BANK_C1,
  RESTAURANT_B1,
  RESTAURANT_B2,
  RESTAURANT_C1,
  AIRPORT_B1,
  AIRPORT_B2,
  AIRPORT_C1,
  ...EXAMPLE_SCENARIOS,
];

export const SITUATION_LEVELS: SituationLevel[] = ['B1', 'B2', 'C1'];

/** The twelve situations. A level is playable only when a scenario exists. */
export const SITUATION_CARDS: SituationCard[] = [
  { id: 'bank', title: 'At the Bank', titleEs: 'En el banco', mission: 'Exchange money, ask about a fee, or trace a transfer.', image: '/situations/bank-teller.jpg', imageAlt: 'A bank counter with a teller window.' },
  { id: 'travel', title: 'At the Travel Agency', titleEs: 'En la agencia de viajes', mission: 'Book a trip and check the details.', image: '/situations/travel.jpg', imageAlt: 'A travel desk with a small map.' },
  { id: 'doctor', title: "At the Doctor's", titleEs: 'En el médico', mission: 'Describe a symptom and the next step.', image: '/situations/doctor.jpg', imageAlt: 'A doctor’s desk.' },
  { id: 'hospital', title: 'At the Hospital', titleEs: 'En el hospital', mission: 'Ask for a department and wait your turn.', image: '/situations/hospital.jpg', imageAlt: 'A hospital reception desk.' },
  { id: 'airport', title: 'At the Airport', titleEs: 'En el aeropuerto', mission: 'Check in a suitcase and ask about the gate.', image: '/situations/airport.jpg', imageAlt: 'An airport check-in hall with desks and a departure board.' },
  { id: 'restaurant', title: 'At the Restaurant', titleEs: 'En el restaurante', mission: 'Order lunch, mention an allergy, and pay.', image: '/situations/restaurant.jpg', imageAlt: 'A restaurant dining room with set tables by a window.' },
  { id: 'hotel', title: 'At the Hotel', titleEs: 'En el hotel', mission: 'Check in and ask about the room.', image: '/situations/hotel.jpg', imageAlt: 'A hotel reception desk.' },
  { id: 'pharmacy', title: 'At the Pharmacy', titleEs: 'En la farmacia', mission: 'Ask for something for a cold.', image: '/situations/pharmacy.jpg', imageAlt: 'A pharmacy counter.' },
  { id: 'interview', title: 'Job Interview', titleEs: 'Entrevista de trabajo', mission: 'Answer questions about your experience.', image: '/situations/interview.jpg', imageAlt: 'Two chairs for an interview.' },
  { id: 'car', title: 'Renting a Car', titleEs: 'Alquiler de coche', mission: 'Collect a car and ask about the insurance.', image: '/situations/car.jpg', imageAlt: 'A car-rental counter.' },
  { id: 'university', title: 'At the University', titleEs: 'En la universidad', mission: 'Ask about a class and a deadline.', image: '/situations/university.jpg', imageAlt: 'A university office.' },
  { id: 'shopping', title: 'Going Shopping', titleEs: 'De compras', mission: 'Find a size and ask about a return.', image: '/situations/shopping.jpg', imageAlt: 'A shop counter.' },
];

export function scenarioFor(situationId: string, level: SituationLevel): SituationScenario | null {
  return SITUATION_SCENARIOS.find((item) => item.situationId === situationId && item.level === level) ?? null;
}

/** Playable examples first. Every other catalog card stays visible and not playable. */
export function exampleCards(): SituationCard[] {
  const firstIds = ['bank', 'restaurant', 'airport'];
  const first = firstIds.flatMap((id) => SITUATION_CARDS.filter((card) => card.id === id));
  const rest = SITUATION_CARDS.filter((card) => !firstIds.includes(card.id));
  return [...first, ...rest];
}
