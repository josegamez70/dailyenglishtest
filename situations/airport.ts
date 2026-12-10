import type { SituationScenario } from './types.ts';

const claire = {
  name: 'Claire Bennett',
  role: 'Check-in agent',
  gender: 'female' as const,
  portrait: '/situations/claire-bennett.jpg',
  portraitCredit: 'Portrait of Claire Bennett generated for this prototype. She is a fictional character, not a real person.',
};

const scene = {
  image: '/situations/airport.jpg',
  alt: 'An airport check-in hall with desks and a departure board.',
  credit: 'Original scene generated for this prototype. It is not a stock photo.',
};

const modes = { guided: true, writing: false, speaking: false };

export const AIRPORT_B1: SituationScenario = {
  id: 'airport-b1',
  situationId: 'airport',
  title: 'At the Airport',
  level: 'B1',
  mission: 'Check in one suitcase, ask which gate to use, and keep your boarding pass.',
  character: claire,
  scene,
  modes,
  start: 'desk',
  vocabulary: [
    { word: 'boarding pass', meaning: 'the paper or phone code that lets you on the plane', example: 'Here is my boarding pass.' },
    { word: 'suitcase', meaning: 'a large bag you check in, not a small hand bag', example: 'I have one suitcase to check in.' },
    { word: 'gate', meaning: 'the door where you wait to board', example: 'Which gate is the flight?' },
    { word: 'departure', meaning: 'the time the plane leaves', example: 'The departure is at four.' },
  ],
  expressions: [
    "I'd like to check in for the flight to Lisbon.",
    'I have one suitcase.',
    'Which gate should I go to?',
    'Could I keep the boarding pass on my phone?',
  ],
  endings: [
    {
      id: 'board',
      title: 'Ready to board',
      missionAchieved: true,
      summary: 'The suitcase is checked, you know the gate, and you have the boarding pass. Mission achieved.',
    },
    {
      id: 'bagleft',
      title: 'The bag is not checked',
      missionAchieved: false,
      summary: 'You still need to check the suitcase or confirm the gate. The mission is not finished.',
    },
    {
      id: 'missed',
      title: 'The desk closed the check-in',
      missionAchieved: false,
      summary: 'The conversation stopped before the boarding pass. A calmer check-in would have reached the gate.',
    },
  ],
  nodes: [
    {
      id: 'desk',
      speaker: 'character',
      audioKey: 'airport-b1-desk',
      text: 'Good morning. May I see your passport and booking, please?',
      options: [
        { id: 'desk-lisbon', text: "I'd like to check in for the flight to Lisbon. Here is my passport.", quality: 'correct', explanation: "I'd like to check in names the task. You hand over the passport.", next: 'bag' },
        { id: 'desk-fly', text: 'I am flying today.', quality: 'partial', explanation: 'True, but she needs the city or the booking, not only today.', next: 'which' },
        { id: 'desk-late', text: "You're late opening this desk. Just check me in.", quality: 'wrong', explanation: "You're late accuses her. Just check me in is an order.", next: 'which' },
      ],
    },
    {
      id: 'which',
      speaker: 'character',
      audioKey: 'airport-b1-which',
      text: 'I can help. Which flight is on your booking?',
      options: [
        { id: 'which-lisbon', text: 'The four o\'clock flight to Lisbon.', quality: 'correct', explanation: 'The time and the city identify the flight.', next: 'bag' },
        { id: 'which-afternoon', text: 'The afternoon one.', quality: 'partial', explanation: 'Afternoon is a start. The city would be clearer.', next: 'bag' },
        { id: 'which-any', text: "Any flight. I don't care where it goes.", quality: 'wrong', explanation: 'She cannot check you in without the booking. Any flight is not a plan.', next: 'missed' },
      ],
    },
    {
      id: 'bag',
      speaker: 'character',
      audioKey: 'airport-b1-bag',
      text: 'You are on the four o\'clock to Lisbon. Are you checking in any bags?',
      options: [
        { id: 'bag-one', text: 'Yes. I have one suitcase.', quality: 'correct', explanation: 'One suitcase is the usual way to say a single checked bag.', next: 'weight' },
        { id: 'bag-hand', text: 'Only this small bag. I will keep it with me.', quality: 'partial', explanation: 'Clear if it is hand luggage. The mission also asks you to check a suitcase, so say so if you have one.', next: 'weight' },
        { id: 'bag-many', text: 'Bags, yes. You can count them.', quality: 'wrong', explanation: 'You can count them leaves the number to her. Say how many.', next: 'missed' },
      ],
    },
    {
      id: 'weight',
      speaker: 'character',
      audioKey: 'airport-b1-weight',
      text: 'The suitcase is twenty-four kilos. The limit is twenty-three. Would you like to move one kilo into your hand luggage?',
      options: [
        { id: 'weight-move', text: 'Yes, please. I will move a book into my hand luggage.', quality: 'correct', explanation: 'You accept the limit and say what you will move.', next: 'gate' },
        { id: 'weight-pay', text: 'Can I pay for the extra kilo instead?', quality: 'partial', explanation: 'A possible choice, but moving one kilo is simpler and still finishes the check-in.', next: 'gate' },
        { id: 'weight-ignore', text: 'Leave it. One kilo does not matter.', quality: 'wrong', explanation: 'The limit is a rule. Leave it does not check the bag in.', next: 'bagleft' },
      ],
    },
    {
      id: 'gate',
      speaker: 'character',
      audioKey: 'airport-b1-gate',
      text: 'The bag is checked. The departure is at four from gate B12. Would you like me to repeat the gate?',
      options: [
        { id: 'gate-repeat', text: 'Yes, please. Which gate should I go to?', quality: 'correct', explanation: 'Which gate should I go to asks for the mission detail. Please is polite.', next: 'delay' },
        { id: 'gate-ok', text: 'B12. Thank you.', quality: 'partial', explanation: 'You heard it. Asking her to repeat is safer if you are not sure.', next: 'delay' },
        { id: 'gate-run', text: "I'll find it. Don't waste my time.", quality: 'wrong', explanation: "Don't waste my time is rude, and you may miss the gate number.", next: 'missed' },
      ],
    },
    {
      id: 'delay',
      speaker: 'character',
      audioKey: 'airport-b1-delay',
      text: 'One change: the gate is now B18, not B12. Boarding starts at half past three. Shall I print that on the pass?',
      options: [
        { id: 'delay-print', text: 'Yes, please print B18 and half past three.', quality: 'correct', explanation: 'You repeat both new facts so the pass is right.', next: 'pass' },
        { id: 'delay-phone', text: 'I will write B18 on my phone.', quality: 'partial', explanation: 'Writing it down works. The printed pass is safer.', next: 'pass' },
        { id: 'delay-old', text: "I'll go to B12 anyway. The first gate was fine.", quality: 'wrong', explanation: 'The first gate has changed. B12 is no longer the plane.', next: 'bagleft' },
      ],
    },
    {
      id: 'pass',
      speaker: 'character',
      audioKey: 'airport-b1-pass',
      text: 'Here is your boarding pass for gate B18. Would you like it on paper, or on your phone as well?',
      options: [
        { id: 'pass-both', text: 'On paper, please, and on my phone as well.', quality: 'correct', explanation: 'You keep a copy. As well means both, which matches the mission.', next: 'board' },
        { id: 'pass-paper', text: 'Paper is enough.', quality: 'partial', explanation: 'Paper meets the mission. A phone copy is only extra.', next: 'board' },
        { id: 'pass-none', text: "I don't need a pass. I know the gate.", quality: 'wrong', explanation: 'You need the boarding pass to board. Knowing the gate is not enough.', next: 'bagleft' },
      ],
    },
  ],
};
