import type { SituationCard } from './types.ts';

/** The twelve situations. Only the bank is playable in this prototype. */
export const SITUATION_CARDS: SituationCard[] = [
  { id: 'bank', title: 'At the Bank', blurb: 'Exchange money and ask about a fee.', playable: true },
  { id: 'travel', title: 'At the Travel Agency', blurb: 'Book a trip and check the details.', playable: false },
  { id: 'doctor', title: "At the Doctor's", blurb: 'Describe a symptom and the next step.', playable: false },
  { id: 'hospital', title: 'At the Hospital', blurb: 'Ask for a department and wait your turn.', playable: false },
  { id: 'airport', title: 'At the Airport', blurb: 'Check in and ask about a gate.', playable: false },
  { id: 'restaurant', title: 'At the Restaurant', blurb: 'Order food and handle a small problem.', playable: false },
  { id: 'hotel', title: 'At the Hotel', blurb: 'Check in and ask about the room.', playable: false },
  { id: 'pharmacy', title: 'At the Pharmacy', blurb: 'Ask for something for a cold.', playable: false },
  { id: 'interview', title: 'Job Interview', blurb: 'Answer questions about your experience.', playable: false },
  { id: 'car', title: 'Renting a Car', blurb: 'Collect a car and ask about the insurance.', playable: false },
  { id: 'university', title: 'At the University', blurb: 'Ask about a class and a deadline.', playable: false },
  { id: 'shopping', title: 'Going Shopping', blurb: 'Find a size and ask about a return.', playable: false },
];
