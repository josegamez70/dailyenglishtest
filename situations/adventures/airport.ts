import { withOutcomes, type NodeDraft } from '../adventureBuild.ts';
import type { Adventure, AdventureOutcome } from '../adventure.ts';
import type { SituationLevel } from '../types.ts';

const character = {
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

const objectives = [
  { id: 'bag', text: 'Check in the suitcase, not the cabin bag.', main: true },
  { id: 'pass', text: 'Leave with a boarding pass.', main: false },
  { id: 'gate', text: 'Find out which gate to use.', main: false },
];

const outcomes: AdventureOutcome[] = [
  {
    id: 'done',
    kind: 'accomplished',
    title: 'MISSION ACCOMPLISHED',
    summary: 'The suitcase is tagged, you have a boarding pass, and you know the gate. The desk can still help if something else changes.',
  },
  {
    id: 'partial',
    kind: 'partial',
    title: 'PARTIALLY COMPLETED',
    summary: 'Part of the check-in is done, but the bag tag or the gate is still unclear. The desk has not closed.',
  },
  {
    id: 'failed',
    kind: 'failed',
    title: 'FAILED',
    summary: 'The suitcase is not tagged, so it will not travel on this flight. That is not a refusal to fly. The desk can still tag it.',
  },
];

function airport(level: SituationLevel, briefing: string, listeningAnswer: string, vocabulary: Adventure['vocabulary'], expressions: string[], nodes: NodeDraft[]): Adventure {
  return withOutcomes({
    id: `airport-${level.toLowerCase()}`,
    situationId: 'airport',
    level,
    title: 'At the Airport',
    briefing,
    character,
    scene,
    objectives,
    start: 'open',
    nodes,
    outcomes,
    vocabulary,
    expressions,
  });
}

function listen(answer: string): Adventure['nodes'][number]['listening'] {
  return {
    prompt: 'Which gate did she send you to?',
    choices: [answer, 'Gate A1', 'The gate will be announced later'] as [string, string, string],
    answer,
  };
}

export const AIRPORT_B1 = airport(
  'B1',
  'You are flying to Lisbon this afternoon. Check in one suitcase, keep your boarding pass, and find the gate.',
  'Gate B12',
  [
    { word: 'boarding pass', meaning: 'the paper or phone code that lets you on the plane', example: 'Here is my boarding pass.' },
    { word: 'suitcase', meaning: 'a large bag you check in', example: 'I have one suitcase.' },
    { word: 'gate', meaning: 'the place where you wait to board', example: 'The gate is B12.' },
    { word: 'tag', meaning: 'the label that sends a bag to the right flight', example: 'Please put a tag on the suitcase.' },
  ],
  ['I would like to check in for Lisbon.', 'I have one suitcase.', 'Which gate is it?'],
  [
    {
      id: 'open',
      text: 'Good afternoon. Where are you flying today?',
      timeout: 1,
      options: [
        { text: 'To Lisbon, at half past four.', quality: 'optimal', next: 'name', review: 'City and time identify the flight.' },
        { text: 'Lisbon.', quality: 'acceptable', next: 'detail', review: 'The city is the main fact. There may be two Lisbon flights.' },
        { text: 'I am not sure. My ticket is in my bag.', quality: 'needs-clarification', next: 'detail', review: 'She can wait while you look. The city is what she needs.' },
      ],
    },
    {
      id: 'detail',
      text: 'There is a Lisbon flight at half past two and one at half past four. Which one is yours?',
      timeout: 0,
      options: [
        { text: 'Half past four.', quality: 'optimal', next: 'name', review: 'The time picks the right flight.' },
        { text: 'The later one.', quality: 'acceptable', next: 'name', review: 'Later means half past four today. Saying the time is clearer.' },
      ],
    },
    {
      id: 'name',
      text: 'Thank you. What name is on the booking?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'The name on the booking.' },
        { text: 'Ruiz.', quality: 'acceptable', next: 'proof', review: 'The surname starts the search.' },
        { text: 'It should be obvious from the queue.', quality: 'ineffective', next: 'nameAgain', review: 'The queue does not tell her your name.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'I need the name on the ticket so I open the right booking. Your seat is still there.',
      timeout: 0,
      options: [
        { text: 'The name is Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'You gave the name she asked for.' },
        { text: 'Look under Ruiz.', quality: 'acceptable', next: 'proof', review: 'She can search the surname.' },
      ],
    },
    {
      id: 'proof',
      text: 'Are you checking in a suitcase, or is everything in your cabin bag?',
      timeout: 1,
      options: [
        { text: 'One suitcase, please. This small bag stays with me.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'You separated the checked bag from the cabin bag.' },
        { text: 'Just the big bag.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'She understands which bag to tag.' },
        { text: 'Tag both of them.', quality: 'needs-clarification', next: 'proofHelp', review: 'The cabin bag should not go in the hold.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'I can tag the suitcase. The small bag can go under the seat. Which one goes in the hold?',
      timeout: 0,
      options: [
        { text: 'Only the suitcase. I will keep the small bag.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'One bag in the hold, one with you.' },
        { text: 'The bigger one.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'Clear enough at the desk.' },
      ],
    },
    {
      id: 'snag',
      text: 'The gate has changed. It is no longer A4. I can put the new gate on your pass when I tag the bag.',
      timeout: 1,
      complication: 'The gate has changed.',
      options: [
        { text: 'Please tag the suitcase and put the new gate on my pass.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'You asked for both the tag and the updated pass.' },
        { text: 'What is the new gate?', quality: 'acceptable', next: 'fix', review: 'You asked the useful question. The bag is not tagged yet.' },
        { text: 'I will just follow the signs from A4.', quality: 'needs-clarification', next: 'fix', review: 'A4 is the old gate. The signs from there may be wrong.' },
      ],
    },
    {
      id: 'fix',
      text: 'A4 is closed for this flight. The new gate is on the pass only after I finish the tag.',
      timeout: 0,
      options: [
        { text: 'Please finish the tag and update the pass.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'You asked her to complete both steps.' },
        { text: 'All right. Tag the suitcase.', quality: 'acceptable', next: 'place', sets: ['bag'], review: 'The tag is the urgent part. Ask for the gate before you leave.' },
      ],
    },
    {
      id: 'place',
      text: 'The suitcase is tagged for Lisbon. Your gate is B12. Boarding starts at four.',
      timeout: 1,
      listening: listen('Gate B12'),
      options: [
        { text: 'Gate B12, and I will keep this boarding pass. Thank you.', quality: 'optimal', next: 'close', sets: ['gate', 'pass'], review: 'You repeated the gate and kept the pass.' },
        { text: 'I will look at the screens.', quality: 'acceptable', next: 'closeWrong', review: 'The screens help, but she has already named the gate.' },
        { text: 'I will go to A4 anyway.', quality: 'ineffective', next: 'closeWrong', review: 'A4 is closed for this flight.' },
      ],
    },
    {
      id: 'close',
      text: 'You are checked in. Keep the pass with you. Do you need anything else?',
      timeout: 0,
      options: [
        { text: 'No, thank you. I have the pass, and the gate is B12.', quality: 'optimal', next: 'done', sets: ['pass', 'gate'], review: 'You closed with both facts.' },
        { text: 'Is the suitcase definitely on this flight?', quality: 'acceptable', next: 'partial', sets: ['bag'], review: 'A fair check. You did not repeat the gate.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'A4 will not open for Lisbon. Gate B12 is on this pass. Shall I leave the bag tagged for that flight?',
      timeout: 1,
      options: [
        { text: 'Yes. Leave it tagged, and I will go to B12.', quality: 'optimal', next: 'done', sets: ['bag', 'gate', 'pass'], review: 'You kept the tag and the correct gate.' },
        { text: 'Could you show me B12 on the map?', quality: 'acceptable', next: 'partial', sets: ['gate'], review: 'A useful request. The bag stays tagged while she shows you.' },
        { text: 'Take the tag off. I will decide at the gate.', quality: 'ineffective', next: 'failed', review: 'Without a tag the suitcase cannot travel. She can put it back on.' },
      ],
    },
  ],
);

export const AIRPORT_B2 = airport(
  'B2',
  'You have a connection to Lisbon and one checked bag. Check in, sort a gate change, and leave with a pass you can board with.',
  'Gate C4',
  [
    { word: 'connection', meaning: 'a later flight you catch after this one', example: 'My connection is to Lisbon.' },
    { word: 'retag', meaning: 'to put a new label on a bag', example: 'Please retag the suitcase for Lisbon.' },
    { word: 'boarding', meaning: 'the time passengers get on the plane', example: 'Boarding is at four.' },
    { word: 'hold', meaning: 'the part of the plane where checked bags go', example: 'The suitcase goes in the hold.' },
  ],
  ['I have a connection to Lisbon.', 'Could you retag the suitcase?', 'Which gate should I use now?'],
  [
    {
      id: 'open',
      text: 'Good afternoon. Are you checking in for a direct flight or a connection?',
      timeout: 1,
      options: [
        { text: 'A connection to Lisbon. The first flight leaves at half past four.', quality: 'optimal', next: 'name', review: 'Connection and departure time, in one line.' },
        { text: 'I am connecting, but I am not sure of the time.', quality: 'acceptable', next: 'detail', review: 'Honest. She will ask which Lisbon flight.' },
        { text: 'Whichever flight is least delayed.', quality: 'needs-clarification', next: 'detail', review: 'She can only open the booking you already have.' },
      ],
    },
    {
      id: 'detail',
      text: 'I can see two Lisbon connections. Do you have the departure time of the first flight?',
      timeout: 0,
      options: [
        { text: 'Half past four.', quality: 'optimal', next: 'name', review: 'The time selects the booking.' },
        { text: 'The one this afternoon, not the evening one.', quality: 'acceptable', next: 'name', review: 'Afternoon is enough if there is only one.' },
      ],
    },
    {
      id: 'name',
      text: 'What name is the booking under?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'The name on the ticket.' },
        { text: 'It might be under Ruiz.', quality: 'acceptable', next: 'proof', review: 'She can search. Might makes it sound unsure.' },
        { text: 'You should already have it on the screen.', quality: 'ineffective', next: 'nameAgain', review: 'The screen has many bookings. She needs a name.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'The screen shows every passenger in the queue. Tell me the name and I will open yours. The seat is not gone.',
      timeout: 0,
      options: [
        { text: 'Sorry. The name is Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'You gave the name without arguing about the screen.' },
        { text: 'Try Ruiz.', quality: 'acceptable', next: 'proof', review: 'Short, and enough to search.' },
      ],
    },
    {
      id: 'proof',
      text: 'The bag that was checked earlier is still tagged for a different flight. Are we retagging that suitcase for Lisbon?',
      timeout: 1,
      options: [
        { text: 'Yes, please retag that suitcase for Lisbon. My cabin bag stays with me.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'You named the bag and kept the cabin bag out of the hold.' },
        { text: 'Yes, the big one should go to Lisbon.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'The destination is clear.' },
        { text: 'Tag everything I am carrying.', quality: 'needs-clarification', next: 'proofHelp', review: 'That would send your cabin bag to the hold.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'If I tag the small bag, you will not have it on board. Which bag should I retag for Lisbon?',
      timeout: 0,
      options: [
        { text: 'Only the suitcase.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'One bag, the right one.' },
        { text: 'The heavier one.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'She can see which is heavier.' },
      ],
    },
    {
      id: 'snag',
      text: 'The gate on your old pass is out of date. I can retag the bag and print a pass with the new gate.',
      timeout: 1,
      complication: 'The printed gate is out of date.',
      options: [
        { text: 'Please retag the bag and print the new pass.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'Both actions, in the order she offered.' },
        { text: 'Will the bag still make the connection if the gate changed?', quality: 'acceptable', next: 'fix', review: 'A sensible worry. The retag is what protects the bag.' },
        { text: 'Leave the old tag. I will sort the gate myself.', quality: 'needs-clarification', next: 'fix', review: 'The old tag sends the bag to the wrong flight.' },
      ],
    },
    {
      id: 'fix',
      text: 'The bag follows the tag, not the gate you walk to. If the tag is wrong, the bag misses Lisbon even if you do not.',
      timeout: 0,
      options: [
        { text: 'Then please retag it for Lisbon before I go.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'You connected the tag to the connection.' },
        { text: 'Yes, change the tag.', quality: 'acceptable', next: 'place', sets: ['bag'], review: 'Clear. Ask for the new gate as well.' },
      ],
    },
    {
      id: 'place',
      text: 'The suitcase is retagged for Lisbon. The new gate is C4, and boarding is at four. Here is the pass.',
      timeout: 1,
      listening: listen('Gate C4'),
      options: [
        { text: 'Gate C4. I will keep this pass. Thank you.', quality: 'optimal', next: 'close', sets: ['gate', 'pass'], review: 'You took the pass and repeated the gate.' },
        { text: 'I will check the screens on the way.', quality: 'acceptable', next: 'closeWrong', review: 'The screens should match C4. Repeating it is safer.' },
        { text: 'I am going to the gate on the old pass.', quality: 'ineffective', next: 'closeWrong', review: 'The old pass is the one she just replaced.' },
      ],
    },
    {
      id: 'close',
      text: 'You are checked in for the connection. The bag is tagged and the pass shows C4. Anything else?',
      timeout: 0,
      options: [
        { text: 'No. The bag is tagged and I have the pass for C4.', quality: 'optimal', next: 'done', sets: ['bag', 'pass', 'gate'], review: 'You confirmed both halves of the job.' },
        { text: 'Only if the bag is noted in case it is delayed.', quality: 'acceptable', next: 'partial', sets: ['bag'], review: 'A reasonable extra. The gate was left unsaid.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'The old gate will not board this flight. C4 is the one on the new pass. Shall I leave the Lisbon tag on the suitcase?',
      timeout: 1,
      options: [
        { text: 'Yes. Leave the tag, and I will go to C4.', quality: 'optimal', next: 'done', sets: ['bag', 'gate', 'pass'], review: 'You kept the tag and the new gate.' },
        { text: 'Could you circle C4 on this map?', quality: 'acceptable', next: 'partial', sets: ['gate'], review: 'Practical. The tag stays while she marks the map.' },
        { text: 'Remove the tag until I am sure.', quality: 'ineffective', next: 'failed', review: 'An untagged bag does not travel. She can tag it again.' },
      ],
    },
  ],
);

export const AIRPORT_C1 = airport(
  'C1',
  'Your onward flight to Lisbon is tight, and the checked bag is still on the old tag. Get the bag retagged, keep a pass you can board with, and use the gate she names.',
  'Gate D2',
  [
    { word: 'onward', meaning: 'the next flight after this one', example: 'The onward flight is to Lisbon.' },
    { word: 'tight', meaning: 'with very little time to spare', example: 'The connection is tight.' },
    { word: 'retag', meaning: 'to replace the bag label', example: 'The bag needs a retag for Lisbon.' },
    { word: 'boarding pass', meaning: 'the document the gate will scan', example: 'I need the pass that shows the new gate.' },
  ],
  ['The connection is tight, so the bag needs to be on the same flight.', 'Could you retag it and update the pass together?', 'I will go to the gate printed on this pass, not the old one.'],
  [
    {
      id: 'open',
      text: 'Good afternoon. Are you checking in for the onward flight, or only dropping a bag from an earlier booking?',
      timeout: 1,
      options: [
        { text: 'The onward flight to Lisbon at half past four. The connection is tight.', quality: 'optimal', next: 'name', review: 'Flight, time, and the reason the bag matters.' },
        { text: 'Lisbon, but I am not sure the bag is on the right tag.', quality: 'acceptable', next: 'detail', review: 'You named the problem. She still needs the flight time.' },
        { text: 'Put me on whatever leaves soonest.', quality: 'needs-clarification', next: 'detail', review: 'She cannot move you off the ticket you hold.' },
      ],
    },
    {
      id: 'detail',
      text: 'I can see a Lisbon departure at half past four and a later one. The tight connection is the half past four. Is that the one on your ticket?',
      timeout: 0,
      options: [
        { text: 'Yes. The half past four.', quality: 'optimal', next: 'name', review: 'You confirmed the flight she described.' },
        { text: 'If that is the one my ticket already says, yes.', quality: 'acceptable', next: 'name', review: 'Careful, and still a yes.' },
      ],
    },
    {
      id: 'name',
      text: 'I will open the booking before I touch the bag tag. Which name is it under?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'The name, before any change to the tag.' },
        { text: 'It should be Ruiz, unless the agent earlier misspelt it.', quality: 'acceptable', next: 'proof', review: 'You gave her a name and a possible problem to check.' },
        { text: 'You can see who is standing here.', quality: 'ineffective', next: 'nameAgain', review: 'She cannot match a face to a booking.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'I need the name in the booking, not a guess from the queue. The seat stays yours while we check.',
      timeout: 0,
      options: [
        { text: 'The booking is under Anna Ruiz.', quality: 'optimal', next: 'proof', review: 'Exact, and calm.' },
        { text: 'Search Ruiz.', quality: 'acceptable', next: 'proof', review: 'Enough to open a short list.' },
      ],
    },
    {
      id: 'proof',
      text: 'The current tag sends the suitcase to a different city. If we leave it, the bag misses Lisbon even if you make the flight. Shall I retag only the suitcase?',
      timeout: 1,
      options: [
        { text: 'Yes. Retag only the suitcase. The cabin bag stays with me.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'You limited the retag to the checked bag.' },
        { text: 'Yes, the suitcase needs to be on the Lisbon flight.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'The destination is clear.' },
        { text: 'Retag both bags so nothing gets lost.', quality: 'needs-clarification', next: 'proofHelp', review: 'The cabin bag would then go to the hold.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'The small bag is within the cabin allowance. If I tag it, you lose it until Lisbon. Which bag goes in the hold?',
      timeout: 0,
      options: [
        { text: 'Only the suitcase. I need the small bag on board.', quality: 'optimal', next: 'snag', sets: ['bag'], review: 'You protected the cabin bag and named the suitcase.' },
        { text: 'The large one.', quality: 'acceptable', next: 'snag', sets: ['bag'], review: 'She can see which one you mean.' },
      ],
    },
    {
      id: 'snag',
      text: 'There is a second change. The gate on the old pass will not board this aircraft. I can retag the bag and print a pass for the gate that will.',
      timeout: 1,
      complication: 'The gate on the old pass will not board this flight.',
      options: [
        { text: 'Please do both: retag the bag and print the pass for the gate that is actually boarding.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'You tied the bag and the pass to the same flight.' },
        { text: 'If the connection is this tight, does the bag still have a chance?', quality: 'acceptable', next: 'fix', review: 'A fair question. The retag is what gives the bag that chance.' },
        { text: 'I will keep the old pass until someone at the gate explains it.', quality: 'needs-clarification', next: 'fix', review: 'The gate staff will scan the pass she prints here, not the old one.' },
      ],
    },
    {
      id: 'fix',
      text: 'The bag will not be loaded on a guess. The retag is what tells the ramp to put it on Lisbon. The new pass is what the gate will scan.',
      timeout: 0,
      options: [
        { text: 'Then retag the suitcase and print the pass together.', quality: 'optimal', next: 'place', sets: ['bag'], review: 'You asked for the two documents that have to match.' },
        { text: 'Yes, change the tag first.', quality: 'acceptable', next: 'place', sets: ['bag'], review: 'The tag is the priority. Collect the new pass before you leave the desk.' },
      ],
    },
    {
      id: 'place',
      text: 'The suitcase is retagged for Lisbon. This pass shows gate D2. Boarding is at four. The old pass will not scan.',
      timeout: 1,
      listening: listen('Gate D2'),
      options: [
        { text: 'I will use this pass and go to D2. Thank you.', quality: 'optimal', next: 'close', sets: ['gate', 'pass'], review: 'You discarded the old plan and named the new gate.' },
        { text: 'I will confirm D2 on the screens before I walk.', quality: 'acceptable', next: 'closeWrong', review: 'Sensible, as long as you do not follow the old pass if the screens lag.' },
        { text: 'I am more inclined to trust the old pass.', quality: 'ineffective', next: 'closeWrong', review: 'The old pass is the one she said will not scan.' },
      ],
    },
    {
      id: 'close',
      text: 'You are checked in. The bag tag and the pass now name the same flight. Is there anything you want me to add?',
      timeout: 0,
      options: [
        { text: 'No. The bag is retagged and I will board at D2 with this pass.', quality: 'optimal', next: 'done', sets: ['bag', 'pass', 'gate'], review: 'You closed by matching the bag, the pass, and the gate.' },
        { text: 'Only a note that the connection was tight, in case the bag is behind me.', quality: 'acceptable', next: 'partial', sets: ['bag'], review: 'A useful note. The gate was not repeated.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'If you board with the old pass, the gate cannot scan it. D2 is the gate on the pass I just printed. Shall I leave the Lisbon tag on the suitcase?',
      timeout: 1,
      options: [
        { text: 'Yes. Leave the tag, and I will board at D2 with the new pass.', quality: 'optimal', next: 'done', sets: ['bag', 'gate', 'pass'], review: 'You kept the tag and the pass that scans.' },
        { text: 'Could you point out the start of the walk to D2?', quality: 'acceptable', next: 'partial', sets: ['gate'], review: 'A practical question. The tag stays on while she points.' },
        { text: 'Take the tag off until the gate confirms the flight.', quality: 'ineffective', next: 'failed', review: 'The gate cannot load a bag with no tag. She can put the tag back on. You have not been refused the flight.' },
      ],
    },
  ],
);

export const AIRPORT_ADVENTURES: Adventure[] = [AIRPORT_B1, AIRPORT_B2, AIRPORT_C1];
