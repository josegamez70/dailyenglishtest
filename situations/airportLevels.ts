import type { SituationScenario } from './types.ts';

const modes = { guided: true, writing: false, speaking: false };

const sofia = {
  name: 'Sofia Marin',
  role: 'Gate agent',
  gender: 'female' as const,
  portrait: '/situations/sofia-marin.jpg',
  portraitCredit: 'Portrait of Sofia Marin generated for this prototype. She is a fictional character, not a real person.',
};

const airportScene = {
  image: '/situations/airport.jpg',
  alt: 'An airport check-in hall with desks and a departure board.',
  credit: 'Original scene generated for this prototype. It is not a stock photo.',
};

/** B2: an aisle seat, a polite question about a missed announcement, and the new boarding time on the pass. */
export const AIRPORT_B2: SituationScenario = {
  id: 'airport-b2',
  situationId: 'airport',
  title: 'At the Airport',
  level: 'B2',
  mission: 'Move to an aisle seat, ask politely why the delay was not announced at the gate, and confirm the new boarding time on your pass.',
  character: sofia,
  scene: airportScene,
  modes,
  start: 'hello',
  vocabulary: [
    { word: 'aisle', meaning: 'the seat beside the walkway, not the window', example: 'Could I move to an aisle seat?' },
    { word: 'announced', meaning: 'said in public so passengers can hear it', example: 'The delay was not announced at the gate.' },
    { word: 'boarding', meaning: 'the time when you get on the plane', example: 'Boarding is now at five.' },
    { word: 'pass', meaning: 'the boarding pass that shows your seat and gate', example: 'Could you put the new time on my pass?' },
  ],
  expressions: [
    'Could I ask about my seat?',
    'An aisle seat would be easier for me.',
    'Could you tell me why it was not announced here?',
    'Please put five o\'clock on my pass.',
  ],
  endings: [
    {
      id: 'boarded',
      title: 'Seat and time confirmed',
      missionAchieved: true,
      summary: 'You have an aisle seat, you asked about the missing announcement, and the pass shows five o\'clock. Mission achieved.',
    },
    {
      id: 'missed',
      title: 'The pass was not updated',
      missionAchieved: false,
      summary: 'The gate details were not written down. You may board with the old seat or the old time.',
    },
    {
      id: 'closed',
      title: 'The gate agent stopped',
      missionAchieved: false,
      summary: 'The conversation ended before the seat or the time was confirmed.',
    },
  ],
  nodes: [
    {
      id: 'hello',
      speaker: 'character',
      audioKey: 'airport-b2-hello',
      text: 'Good afternoon. Are you travelling on the flight to Dublin from this gate?',
      options: [
        { id: 'hello-dublin', text: 'Yes. I am on the half past four to Dublin. Could I ask about my seat?', quality: 'correct', explanation: 'You confirm the flight and open the seat request in the same polite line.', next: 'seat' },
        { id: 'hello-think', text: 'I think this is my gate.', quality: 'partial', explanation: 'Possible, but she needs the city or the time before she opens your booking.', next: 'flight' },
        { id: 'hello-obvious', text: 'Obviously. Why is nobody telling us what is going on?', quality: 'wrong', explanation: 'Obviously dismisses her question. The delay is a separate point you can raise once she has your booking.', next: 'flight' },
      ],
    },
    {
      id: 'flight',
      speaker: 'character',
      audioKey: 'airport-b2-flight',
      text: 'I can check. What is the destination and the departure time on your booking?',
      options: [
        { id: 'flight-both', text: 'Dublin, departing at half past four.', quality: 'correct', explanation: 'Destination and time identify the flight.', next: 'seat' },
        { id: 'flight-city', text: 'Dublin, this afternoon.', quality: 'partial', explanation: 'The city is the important part. The time would avoid a later Dublin flight.', next: 'seat' },
        { id: 'flight-any', text: 'Whichever flight is least delayed.', quality: 'wrong', explanation: 'She cannot move you onto a different booking. Least delayed is not a ticket.', next: 'closed' },
      ],
    },
    {
      id: 'seat',
      speaker: 'character',
      audioKey: 'airport-b2-seat',
      text: 'You are in 18A, a window. There is an aisle seat free in row 22. Would you like me to move you?',
      options: [
        { id: 'seat-aisle', text: 'Yes, please. An aisle seat would be easier for me.', quality: 'correct', explanation: 'You accept and give a brief reason. Easier for me is enough. You do not need a long story.', next: 'delay' },
        { id: 'seat-if', text: 'The aisle, if nobody else needs it.', quality: 'partial', explanation: 'Polite, but if nobody else needs it hands the decision back to her.', next: 'delay' },
        { id: 'seat-front', text: 'Move me to the front. I should not be in row eighteen.', quality: 'wrong', explanation: 'I should not be in row eighteen claims a right you do not have. The free seat is in row 22.', next: 'delay' },
      ],
    },
    {
      id: 'delay',
      speaker: 'character',
      audioKey: 'airport-b2-delay',
      text: 'There is a short delay. Boarding is now at five, not half past four. Were you given that change?',
      options: [
        { id: 'delay-gate', text: 'Not at the gate. Could you tell me why it was not announced here?', quality: 'correct', explanation: 'Not at the gate is a fact. Why it was not announced is a polite complaint, not an attack.', next: 'announce' },
        { id: 'delay-heard', text: 'I heard five from another passenger.', quality: 'partial', explanation: 'Useful, but it does not ask her to confirm or announce it.', next: 'announce' },
        { id: 'delay-fault', text: 'This delay is your fault. Sort it out.', quality: 'wrong', explanation: 'Your fault blames her for a schedule she did not set. Sort it out is an order.', next: 'announce' },
      ],
    },
    {
      id: 'announce',
      speaker: 'character',
      audioKey: 'airport-b2-announce',
      text: 'You are right that the gate screen changed before anyone spoke. I can announce five o\'clock now. Shall I?',
      options: [
        { id: 'announce-yes', text: 'Yes, please announce it, and please put five o\'clock on my pass as well.', quality: 'correct', explanation: 'You accept the announcement and add the pass, which is the written part of the mission.', next: 'rows' },
        { id: 'announce-pass', text: 'Please put it on the pass. The announcement is less urgent.', quality: 'partial', explanation: 'The pass matters most. Other passengers would still benefit from the announcement.', next: 'rows' },
        { id: 'announce-bother', text: 'Do not bother. I will board when I feel like it.', quality: 'wrong', explanation: 'When I feel like it ignores the new time. You may miss the call.', next: 'closed' },
      ],
    },
    {
      id: 'rows',
      speaker: 'character',
      audioKey: 'airport-b2-rows',
      text: 'We will board from row 20. You are now in 22. Would you like me to note that you may need a moment in the aisle?',
      options: [
        { id: 'rows-note', text: 'Yes, please note that I may need a moment in the aisle.', quality: 'correct', explanation: 'You repeat her offer so the note matches the aisle seat.', next: 'pass' },
        { id: 'rows-fine', text: 'I should be fine if I board with row 20.', quality: 'partial', explanation: 'A reasonable plan. The note would still help if the aisle is busy.', next: 'pass' },
        { id: 'rows-first', text: 'I will board first, whatever you announce.', quality: 'wrong', explanation: 'Whatever you announce rejects the boarding order. She cannot hold the gate for that.', next: 'missed' },
      ],
    },
    {
      id: 'pass',
      speaker: 'character',
      audioKey: 'airport-b2-pass',
      text: 'I have moved you to 22C, the aisle, and the pass now says boarding at five. Would you like a paper copy?',
      options: [
        { id: 'pass-paper', text: 'A paper copy, please, so I have the aisle seat and the new time together.', quality: 'correct', explanation: 'You ask for the copy and name both facts the mission required.', next: 'boarded' },
        { id: 'pass-phone', text: 'I can read it on my phone if it is updated.', quality: 'partial', explanation: 'An updated phone pass is valid. Paper is only a backup.', next: 'boarded' },
        { id: 'pass-none', text: 'I do not need a pass to know my seat.', quality: 'wrong', explanation: 'The pass is what the gate will scan. Knowing the seat is not enough.', next: 'missed' },
      ],
    },
  ],
};

const ruth = {
  name: 'Ruth Adler',
  role: 'Airline service agent',
  gender: 'female' as const,
  portrait: '/situations/ruth-adler.jpg',
  portraitCredit: 'Portrait of Ruth Adler generated for this prototype. She is a fictional character, not a real person.',
};

/** C1: a missed connection, a same-fare rebooking, and a written note for the bag that did not make it. */
export const AIRPORT_C1: SituationScenario = {
  id: 'airport-c1',
  situationId: 'airport',
  title: 'At the Airport',
  level: 'C1',
  mission: 'Your connection to Lisbon has departed. Rebook the next flight at no extra fare, and open a written note for the bag that missed the connection.',
  character: ruth,
  scene: airportScene,
  modes,
  start: 'desk',
  vocabulary: [
    { word: 'connection', meaning: 'the later flight you were meant to catch', example: 'My connection to Lisbon has already left.' },
    { word: 'rebook', meaning: 'to move a ticket onto a different flight', example: 'Could you rebook me on the evening flight?' },
    { word: 'fare', meaning: 'the price of the ticket', example: 'There is no fare difference.' },
    { word: 'claim', meaning: 'an official note that a bag missed the flight', example: 'Please open a claim note for the bag.' },
  ],
  expressions: [
    'I would be grateful if you could rebook me and make a note of the bag.',
    'We can talk about compensation after the new ticket.',
    'Please retag the bag onto the 19:40.',
    'Could you print the claim number?',
  ],
  endings: [
    {
      id: 'rebooked',
      title: 'Rebooked, with a bag note',
      missionAchieved: true,
      summary: 'You are on the 19:40 at the same fare, and the bag note is in writing. Mission achieved.',
    },
    {
      id: 'held',
      title: 'The bag was left open',
      missionAchieved: false,
      summary: 'The new flight or the bag note is not settled. You would need to come back with the same facts.',
    },
    {
      id: 'closed',
      title: 'The desk could not continue',
      missionAchieved: false,
      summary: 'The rebooking stopped. Setting compensation aside would have kept the new ticket moving.',
    },
  ],
  nodes: [
    {
      id: 'desk',
      speaker: 'character',
      audioKey: 'airport-c1-desk',
      text: 'Good afternoon. I can see you have come from the connection desk. How can I help?',
      options: [
        { id: 'desk-both', text: 'Thank you. My connection to Lisbon has already left, and I would be grateful if you could rebook me and make a note of the bag.', quality: 'correct', explanation: 'Grateful if you could is diplomatic. You ask her to rebook you and to make a note of the bag.', next: 'flight' },
        { id: 'desk-missed', text: 'I missed the Lisbon flight.', quality: 'partial', explanation: 'The flight is clear. The bag is not mentioned yet.', next: 'which' },
        { id: 'desk-pay', text: 'Your airline has stranded me. I want compensation before we talk.', quality: 'wrong', explanation: 'Stranded accuses the airline before the facts. Compensation before we talk blocks the rebooking.', next: 'calm' },
      ],
    },
    {
      id: 'which',
      speaker: 'character',
      audioKey: 'airport-c1-which',
      text: 'I am sorry the connection was tight. Which flight did you miss, and where was your bag checked to?',
      options: [
        { id: 'which-both', text: 'The 14:10 to Lisbon. The bag was checked through to Lisbon as well.', quality: 'correct', explanation: 'Flight and bag destination are the two facts a rebooking needs.', next: 'flight' },
        { id: 'which-lisbon', text: 'The Lisbon one. The bag was checked in.', quality: 'partial', explanation: 'Lisbon is enough to start. The flight number or time would avoid the wrong Lisbon service.', next: 'flight' },
        { id: 'which-know', text: 'I should not have to know your timetable.', quality: 'wrong', explanation: 'She cannot rebook a flight you will not identify. The timetable is on your ticket.', next: 'closed' },
      ],
    },
    {
      id: 'calm',
      speaker: 'character',
      audioKey: 'airport-c1-calm',
      text: 'I understand you are frustrated. If we set the compensation question aside for a moment, I can rebook you. May I start with the flight you missed?',
      options: [
        { id: 'calm-fair', text: 'That is fair. I missed the 14:10 to Lisbon. We can talk about compensation after the new ticket.', quality: 'correct', explanation: 'You accept her order of work. After the new ticket keeps compensation alive without blocking the seat.', next: 'flight' },
        { id: 'calm-plane', text: 'Fine. Lisbon. Just get me on a plane.', quality: 'partial', explanation: 'You agree to move on. Just is still impatient, and the time of the missed flight is missing.', next: 'flight' },
        { id: 'calm-first', text: 'Compensation first, or I am not moving.', quality: 'wrong', explanation: 'Or I am not moving refuses the only step she can take at this desk.', next: 'closed' },
      ],
    },
    {
      id: 'flight',
      speaker: 'character',
      audioKey: 'airport-c1-flight',
      text: 'The next Lisbon flight with a seat is at 19:40 this evening. There is no fare difference if I move you. Would you like that seat?',
      options: [
        { id: 'flight-yes', text: 'Yes, please. I would be grateful if you would rebook me on the 19:40 at no extra fare.', quality: 'correct', explanation: 'You accept the seat and repeat no extra fare, so the price is part of the agreement.', next: 'bag' },
        { id: 'flight-next', text: 'The 19:40 is all right if it is the next one.', quality: 'partial', explanation: 'You accept. If it is the next one is already what she said.', next: 'bag' },
        { id: 'flight-other', text: 'That is too late. Put me on another airline now.', quality: 'wrong', explanation: 'Another airline is a different contract. This desk can move you on its own next flight.', next: 'held' },
      ],
    },
    {
      id: 'bag',
      speaker: 'character',
      audioKey: 'airport-c1-bag',
      text: 'Your bag was labelled to Lisbon on the first flight, so it will not be on the 19:40 unless we retag it. I can open a short claim note. Shall I?',
      options: [
        { id: 'bag-both', text: 'Yes, please open a claim note, and retag the bag onto the 19:40.', quality: 'correct', explanation: 'Claim note and retag are the two actions. You ask for both.', next: 'claim' },
        { id: 'bag-retag', text: 'Please retag it. I am not sure I need a claim if it arrives tonight.', quality: 'partial', explanation: 'Retagging is the practical step. The claim note is what protects you if the bag misses again.', next: 'claim' },
        { id: 'bag-buy', text: 'Leave the bag. I will buy what I need and send you the receipts.', quality: 'wrong', explanation: 'Receipts are not a claim. Leaving the bag untags it from the new flight.', next: 'held' },
      ],
    },
    {
      id: 'claim',
      speaker: 'character',
      audioKey: 'airport-c1-claim',
      text: 'The note number is LC-2281. It says the bag missed the connection and should leave on the 19:40. May I print that, and add your mobile number?',
      options: [
        { id: 'claim-print', text: 'Please print LC-2281 and add my mobile, so I can be reached if the bag is delayed again.', quality: 'correct', explanation: 'You repeat the number and the reason for the phone. That is the written note.', next: 'ticket' },
        { id: 'claim-have', text: 'Print the number. You already have my phone on the booking.', quality: 'partial', explanation: 'The print is the important part. Checking the phone number would still be wise.', next: 'ticket' },
        { id: 'claim-memory', text: 'I will remember LC-2281. Do not write it down.', quality: 'wrong', explanation: 'A remembered claim number is easy to lose. The mission is a note in writing.', next: 'held' },
      ],
    },
    {
      id: 'ticket',
      speaker: 'character',
      audioKey: 'airport-c1-ticket',
      text: 'Here is the new boarding pass for the 19:40, gate C4. The fare is unchanged. Would you like me to email a copy as well?',
      options: [
        { id: 'ticket-email', text: 'Yes, please email a copy, and I will keep this paper pass. Thank you for rebooking me.', quality: 'correct', explanation: 'You keep paper and email. Thank you for rebooking me closes the main request.', next: 'copy' },
        { id: 'ticket-paper', text: 'The paper pass is enough if the gate is C4.', quality: 'partial', explanation: 'Paper meets the need. The email is a second copy.', next: 'copy' },
        { id: 'ticket-sorry', text: 'I will not accept C4 until someone apologises properly.', quality: 'wrong', explanation: 'The gate is not a bargaining chip. Refusing the pass leaves you without a seat.', next: 'closed' },
      ],
    },
    {
      id: 'copy',
      speaker: 'character',
      audioKey: 'airport-c1-copy',
      text: 'The email is sent, and the claim note is on the file. Is the 19:40 and the bag note correct, as far as you are concerned?',
      options: [
        { id: 'copy-yes', text: 'Yes. The 19:40 rebooking and the bag note LC-2281 are what I needed. Thank you.', quality: 'correct', explanation: 'You confirm both parts of the mission in one sentence.', next: 'rebooked' },
        { id: 'copy-email', text: 'It looks right. I will check my email.', quality: 'partial', explanation: 'You accept. Checking later is sensible, and the paper pass is already in your hand.', next: 'rebooked' },
        { id: 'copy-hand', text: 'It is not correct until the bag is in my hand.', quality: 'wrong', explanation: 'The note cannot put the bag in your hand now. It records that the bag should leave at 19:40.', next: 'held' },
      ],
    },
  ],
};
