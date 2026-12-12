import { withOutcomes, type NodeDraft } from '../adventureBuild.ts';
import type { Adventure, AdventureOutcome } from '../adventure.ts';
import type { SituationLevel } from '../types.ts';

const character = {
  name: 'Maya Chen',
  role: 'Receptionist',
  gender: 'female' as const,
  portrait: '/situations/hospital-female.jpg',
  portraitCredit: 'Portrait of Maya Chen generated for this prototype. She is a fictional character, not a real person.',
};

const scene = {
  image: '/situations/hospital.jpg',
  alt: 'A hospital reception desk.',
  credit: 'Original scene generated for this prototype. It is not a stock photo.',
};

const objectives = [
  { id: 'clinic', text: 'Say which clinic the appointment is for.', main: true },
  { id: 'name', text: 'Give the name on the appointment.', main: false },
  { id: 'seat', text: 'Go to the waiting place she names.', main: false },
];

const outcomes: AdventureOutcome[] = [
  {
    id: 'done',
    kind: 'accomplished',
    title: 'MISSION ACCOMPLISHED',
    summary: 'You are on the clinic list, and you know where to wait. A nurse will call your name. Nothing about your care was refused.',
  },
  {
    id: 'partial',
    kind: 'partial',
    title: 'PARTIALLY COMPLETED',
    summary: 'The desk has your appointment, but the waiting place or the next step is still unclear. You can ask again. The clinic is open.',
  },
  {
    id: 'failed',
    kind: 'failed',
    title: 'FAILED',
    summary: 'The desk does not have you on the call list yet. That is not a refusal of care. The desk is still open if you give your name.',
  },
];

function hospital(level: SituationLevel, briefing: string, vocabulary: Adventure['vocabulary'], expressions: string[], nodes: NodeDraft[]): Adventure {
  return withOutcomes({
    id: `hospital-${level.toLowerCase()}`,
    situationId: 'hospital',
    level,
    title: 'At the Hospital',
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

const listen = {
  prompt: 'Where did she tell you to sit?',
  choices: ['The blue chairs by the window', 'By the main door', 'In the cafe'] as [string, string, string],
  answer: 'The blue chairs by the window',
};

export const HOSPITAL_B1 = hospital(
  'B1',
  'You have an appointment this morning. Talk to the receptionist, get on the list, and wait in the right place.',
  [
    { word: 'appointment', meaning: 'a time booked to see someone', example: 'I have an appointment at ten.' },
    { word: 'clinic', meaning: 'a place in the hospital for one kind of visit', example: 'The clinic is in the new wing.' },
    { word: 'receptionist', meaning: 'the person at the front desk', example: 'The receptionist added my name.' },
    { word: 'wing', meaning: 'one part of a large building', example: 'Oncology is in the new wing.' },
  ],
  ['I have an appointment at ten.', 'The name is Anna Ruiz.', 'Where should I wait?'],
  [
    {
      id: 'open',
      text: 'Good morning. Do you have an appointment today?',
      timeout: 1,
      options: [
        { text: 'Yes. Oncology at ten, please.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'You named the clinic and the time in one line.' },
        { text: 'Yes, I have an appointment this morning.', quality: 'acceptable', next: 'detail', review: 'She still needs the clinic and the time.' },
        { text: 'I need to see a doctor.', quality: 'needs-clarification', next: 'detail', review: 'That is true, but she cannot find the right desk from it.' },
      ],
    },
    {
      id: 'detail',
      text: 'Which clinic is it, and what time?',
      timeout: 0,
      options: [
        { text: 'Oncology at ten.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'Clinic and time are enough.' },
        { text: 'The cancer clinic, at ten.', quality: 'acceptable', next: 'name', sets: ['clinic'], review: 'She understands. The letter may say Oncology.' },
      ],
    },
    {
      id: 'name',
      text: 'Thank you. What name is the appointment under?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'The full name is what the nurse will call.' },
        { text: 'Ruiz.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'The surname helps. A first name avoids a mix-up.' },
        { text: 'You can call me when you are ready.', quality: 'ineffective', next: 'nameAgain', review: 'She cannot call you without a name.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'I need the name on the letter so the nurse can call you. The clinic is open.',
      timeout: 0,
      options: [
        { text: 'The name is Anna Ruiz.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'You gave the name she asked for.' },
        { text: 'It is under Ruiz.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'The surname is enough to search.' },
      ],
    },
    {
      id: 'proof',
      text: 'Do you have the appointment letter, or a message on your phone?',
      timeout: 1,
      options: [
        { text: 'Yes. Here is the letter.', quality: 'optimal', next: 'snag', review: 'The letter lets her check the booking.' },
        { text: 'It is on my phone.', quality: 'acceptable', next: 'snag', review: 'A phone message is fine.' },
        { text: 'I left it at home.', quality: 'needs-clarification', next: 'proofHelp', review: 'She can still look the booking up.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'That is all right. Tell me the name and the time again, and I will look it up.',
      timeout: 0,
      options: [
        { text: 'Anna Ruiz, oncology at ten.', quality: 'optimal', next: 'snag', sets: ['clinic', 'name'], review: 'Name, clinic, and time are the lookup.' },
        { text: 'Please look up Ruiz at ten.', quality: 'acceptable', next: 'snag', sets: ['name'], review: 'She can search. The clinic name would make it faster.' },
      ],
    },
    {
      id: 'snag',
      text: 'Oncology has moved to the new wing this week. I can add you to the list there.',
      timeout: 1,
      complication: 'The clinic has moved.',
      options: [
        { text: 'Please add me, and tell me how to get there.', quality: 'optimal', next: 'place', review: 'You asked to be added and for the way.' },
        { text: 'The new wing. Is it far?', quality: 'acceptable', next: 'fix', review: 'A fair question. You have not asked to be added yet.' },
        { text: 'I was told to wait here.', quality: 'needs-clarification', next: 'fix', review: 'The old instruction is out of date. She can explain the move.' },
      ],
    },
    {
      id: 'fix',
      text: 'It is a short walk. The list at this desk is for the new wing, not the old corridor.',
      timeout: 0,
      options: [
        { text: 'Please add Anna Ruiz and show me the way.', quality: 'optimal', next: 'place', sets: ['name'], review: 'You asked for the list and the directions.' },
        { text: 'I will go to the new wing.', quality: 'acceptable', next: 'place', review: 'You accepted the move. Asking to be added is safer.' },
      ],
    },
    {
      id: 'place',
      text: 'Please sit in the blue chairs by the window. A nurse will call you.',
      timeout: 1,
      listening: listen,
      options: [
        { text: 'The blue chairs by the window. Thank you.', quality: 'optimal', next: 'close', sets: ['seat'], review: 'You repeated the place so you both agree.' },
        { text: 'Any chair is fine.', quality: 'acceptable', next: 'closeWrong', review: 'Other chairs belong to a different clinic.' },
        { text: 'I will wait by the main door.', quality: 'ineffective', next: 'closeWrong', review: 'The door is not the oncology waiting area.' },
      ],
    },
    {
      id: 'close',
      text: 'You are on the list. The nurse calls people in order. Is there anything else you need?',
      timeout: 0,
      options: [
        { text: 'No, thank you. I will wait in the blue chairs.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You confirmed the list and the chairs.' },
        { text: 'How long is the wait?', quality: 'acceptable', next: 'partial', review: 'A normal question. You did not repeat where you will sit.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'Those seats are for blood tests. Oncology is the blue chairs by the window. Shall I keep you on the list?',
      timeout: 1,
      options: [
        { text: 'Yes. I will sit in the blue chairs.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You corrected the seat and stayed on the list.' },
        { text: 'Please point to them.', quality: 'acceptable', next: 'partial', sets: ['seat'], review: 'Asking her to point is fine. You still need to go there.' },
        { text: 'I will come back to the desk later.', quality: 'ineffective', next: 'failed', review: 'If you leave now, she cannot call a name that is not on the list.' },
      ],
    },
  ],
);

export const HOSPITAL_B2 = hospital(
  'B2',
  'Your letter says a morning appointment. Check in, deal with a change of location, and wait where the nurse can find you.',
  [
    { word: 'outpatient', meaning: 'a visit where you do not stay overnight', example: 'This is an outpatient appointment.' },
    { word: 'referral', meaning: 'a letter sending you to a specialist', example: 'I have a referral for oncology.' },
    { word: 'corridor', meaning: 'a long indoor passage', example: 'The old clinic was in that corridor.' },
    { word: 'call list', meaning: 'the names the nurse uses, in order', example: 'Please put me on the call list.' },
  ],
  ['I have a referral for the oncology clinic.', 'Could you add me to the call list?', 'The blue chairs by the window, is that right?'],
  [
    {
      id: 'open',
      text: 'Good morning. Are you here for a booked appointment, or do you need directions?',
      timeout: 1,
      options: [
        { text: 'A booked appointment. Oncology at ten.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'Booked, clinic, and time are the three facts she needs first.' },
        { text: 'I have an appointment, but I am not sure which desk.', quality: 'acceptable', next: 'detail', review: 'Honest. She will ask which clinic.' },
        { text: 'Someone told me to come to the hospital today.', quality: 'needs-clarification', next: 'detail', review: 'She needs the clinic, not only the building.' },
      ],
    },
    {
      id: 'detail',
      text: 'No problem. Which clinic is named on the letter, and what time is written there?',
      timeout: 0,
      options: [
        { text: 'Oncology, at ten o\'clock.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'You read the two facts off the letter.' },
        { text: 'It says cancer clinic, ten in the morning.', quality: 'acceptable', next: 'name', sets: ['clinic'], review: 'She can match that to oncology.' },
      ],
    },
    {
      id: 'name',
      text: 'Thanks. Whose name should I put on the call list?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz, please.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'The full name, politely.' },
        { text: 'The surname is Ruiz.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'Useful. A first name separates two people called Ruiz.' },
        { text: 'I will tell the nurse myself.', quality: 'ineffective', next: 'nameAgain', review: 'The nurse calls from this list, not from the corridor.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'The nurse calls from this list. If your name is not on it, she will not know you are here. The appointment still stands.',
      timeout: 0,
      options: [
        { text: 'Please put Anna Ruiz on the list.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'You asked her to add the name.' },
        { text: 'Add Ruiz, then.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'Clear enough. Please would be warmer.' },
      ],
    },
    {
      id: 'proof',
      text: 'Could I see the letter or the text message, so I match the right booking?',
      timeout: 1,
      options: [
        { text: 'Here is the referral letter.', quality: 'optimal', next: 'snag', review: 'The referral is the document she asked for.' },
        { text: 'The text message is on my phone.', quality: 'acceptable', next: 'snag', review: 'A message with the time is enough.' },
        { text: 'I did not bring either.', quality: 'needs-clarification', next: 'proofHelp', review: 'She can look the booking up without the paper.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'I can search by name and time. What should I type?',
      timeout: 0,
      options: [
        { text: 'Anna Ruiz, oncology, ten o\'clock.', quality: 'optimal', next: 'snag', sets: ['clinic', 'name'], review: 'All three search fields.' },
        { text: 'Ruiz, at ten.', quality: 'acceptable', next: 'snag', sets: ['name'], review: 'Enough to start the search.' },
      ],
    },
    {
      id: 'snag',
      text: 'One change: oncology outpatients moved to the new wing on Monday. I can transfer your name to that list.',
      timeout: 1,
      complication: 'The clinic moved this week.',
      options: [
        { text: 'Yes, please transfer my name and tell me the way.', quality: 'optimal', next: 'place', review: 'You accepted the transfer and asked for directions.' },
        { text: 'How far is the new wing?', quality: 'acceptable', next: 'fix', review: 'Reasonable. The transfer is not confirmed yet.' },
        { text: 'My letter says the old corridor.', quality: 'needs-clarification', next: 'fix', review: 'The letter is out of date. She can explain without cancelling the visit.' },
      ],
    },
    {
      id: 'fix',
      text: 'The letter was printed before the move. Your appointment is the same. Only the corridor has changed.',
      timeout: 0,
      options: [
        { text: 'Please transfer Anna Ruiz and direct me.', quality: 'optimal', next: 'place', sets: ['name'], review: 'You kept the appointment and asked for the new route.' },
        { text: 'All right. I will follow the signs to the new wing.', quality: 'acceptable', next: 'place', review: 'The signs may help. The list transfer is the part that gets you called.' },
      ],
    },
    {
      id: 'place',
      text: 'Sit in the blue chairs by the window in the new wing. The nurse calls in appointment order.',
      timeout: 1,
      listening: listen,
      options: [
        { text: 'Blue chairs by the window. I will wait there.', quality: 'optimal', next: 'close', sets: ['seat'], review: 'You repeated the place and said you would wait.' },
        { text: 'I will find a seat nearby.', quality: 'acceptable', next: 'closeWrong', review: 'Nearby may be another clinic\'s chairs.' },
        { text: 'I would rather wait by the main door.', quality: 'ineffective', next: 'closeWrong', review: 'The main door is outside the nurse\'s view.' },
      ],
    },
    {
      id: 'close',
      text: 'Your name is on the new-wing list. The nurse will call you in turn. Do you need anything else?',
      timeout: 0,
      options: [
        { text: 'No, thank you. I will stay in the blue chairs.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You closed the check-in and named the chairs.' },
        { text: 'Can you tell me roughly how long it will be?', quality: 'acceptable', next: 'partial', review: 'A fair question. You did not confirm the chairs.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'The chairs by the door are for blood tests. If you still want this appointment, the blue chairs are the right ones. Shall I leave you on the list?',
      timeout: 1,
      options: [
        { text: 'Yes, leave me on the list. I will move to the blue chairs.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You kept the appointment and corrected the seat.' },
        { text: 'Could you point to the blue chairs?', quality: 'acceptable', next: 'partial', sets: ['seat'], review: 'A clear request. Go there once she points.' },
        { text: 'Take me off the list. I will sort it out later.', quality: 'ineffective', next: 'failed', review: 'Later means the nurse has no name to call. You can still come back.' },
      ],
    },
  ],
);

export const HOSPITAL_C1 = hospital(
  'C1',
  'You are here for a preliminary outpatient consultation, not a ward stay. Check in, handle a change of desk, and wait where the nurse calls from.',
  [
    { word: 'preliminary', meaning: 'the first meeting, before any later decision', example: 'This is only a preliminary consultation.' },
    { word: 'outpatient', meaning: 'care you attend and then go home', example: 'I am an outpatient, not a ward patient.' },
    { word: 'consultation', meaning: 'a meeting with a specialist', example: 'The consultation is at ten.' },
    { word: 'queue', meaning: 'the order in which people are called', example: 'Please add me to the queue.' },
  ],
  ['It is a preliminary consultation, not a ward admission.', 'Could you add me to the outpatient queue?', 'I will wait where the nurse can see me.'],
  [
    {
      id: 'open',
      text: 'Good morning. Is this a booked outpatient appointment, or are you looking for the ward?',
      timeout: 1,
      options: [
        { text: 'An outpatient appointment in oncology at ten. It is a preliminary consultation.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'You separated the clinic visit from a ward stay, and you gave the time.' },
        { text: 'I have a referral, but I am not sure which desk handles it.', quality: 'acceptable', next: 'detail', review: 'A precise problem. She can sort the desk from the letter.' },
        { text: 'I think I am meant to be on the ward.', quality: 'needs-clarification', next: 'detail', review: 'The ward is a different service. She needs to check the letter before anyone walks you there.' },
      ],
    },
    {
      id: 'detail',
      text: 'The ward is for patients who are staying. A preliminary consultation is at the outpatient desk. Which one is on your letter?',
      timeout: 0,
      options: [
        { text: 'Outpatients. Oncology at ten. It is not an admission.', quality: 'optimal', next: 'name', sets: ['clinic'], review: 'You corrected the setting and kept the time.' },
        { text: 'The letter says oncology clinic, this morning.', quality: 'acceptable', next: 'name', sets: ['clinic'], review: 'Clinic is the useful word. The exact time would still help.' },
      ],
    },
    {
      id: 'name',
      text: 'I will add you to the outpatient queue, not the ward list. What name should the nurse call?',
      timeout: 1,
      options: [
        { text: 'Anna Ruiz.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'Short and exact.' },
        { text: 'Ruiz, Anna.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'Surname first is how some lists are filed. Both names are there.' },
        { text: 'Whichever name you already have.', quality: 'ineffective', next: 'nameAgain', review: 'She may have several similar bookings. The name has to come from you.' },
      ],
    },
    {
      id: 'nameAgain',
      text: 'I do not want to call the wrong person. The consultation is still yours once the name matches the letter.',
      timeout: 0,
      options: [
        { text: 'Please call Anna Ruiz.', quality: 'optimal', next: 'proof', sets: ['name'], review: 'You named yourself and asked her to use that name.' },
        { text: 'It should be under Ruiz.', quality: 'acceptable', next: 'proof', sets: ['name'], review: 'Searchable. A first name would avoid another Ruiz.' },
      ],
    },
    {
      id: 'proof',
      text: 'May I check the referral against the booking? A photo on your phone is fine if you do not have the paper.',
      timeout: 1,
      options: [
        { text: 'Here is the referral. It says preliminary consultation.', quality: 'optimal', next: 'snag', review: 'You showed the document and the type of visit.' },
        { text: 'I have a photo of it on my phone.', quality: 'acceptable', next: 'snag', review: 'A photo is enough for her to read the details.' },
        { text: 'I would rather not show it.', quality: 'needs-clarification', next: 'proofHelp', review: 'You can still confirm the facts aloud. She is not refusing the visit.' },
      ],
    },
    {
      id: 'proofHelp',
      text: 'Of course. Read me the name, the clinic, and the time, and I will match them without taking the letter.',
      timeout: 0,
      options: [
        { text: 'Anna Ruiz, oncology outpatients, ten.', quality: 'optimal', next: 'snag', sets: ['clinic', 'name'], review: 'The three facts, with the paper staying in your hand.' },
        { text: 'Ruiz, ten o\'clock, the clinic on the letter.', quality: 'acceptable', next: 'snag', sets: ['name'], review: 'Time and name help. Saying oncology would remove the doubt.' },
      ],
    },
    {
      id: 'snag',
      text: 'A practical change: the outpatient oncology desk moved to the new wing. Your consultation is unchanged. I can move your name onto that queue.',
      timeout: 1,
      complication: 'The outpatient desk has moved.',
      options: [
        { text: 'Please move me onto that queue and tell me where to wait.', quality: 'optimal', next: 'place', review: 'You accepted the same appointment in the new place.' },
        { text: 'Does the move change the time I will be seen?', quality: 'acceptable', next: 'fix', review: 'A fair check. The queue transfer is still open.' },
        { text: 'The letter gives the old corridor. I will follow the letter.', quality: 'needs-clarification', next: 'fix', review: 'The letter predates the move. Following it takes you to an empty desk.' },
      ],
    },
    {
      id: 'fix',
      text: 'The time is the same. The old corridor no longer runs this clinic. If I leave your name here, the nurse in the new wing will not see it.',
      timeout: 0,
      options: [
        { text: 'Then please put Anna Ruiz on the new-wing queue.', quality: 'optimal', next: 'place', sets: ['name'], review: 'You chose the queue the nurse actually uses.' },
        { text: 'I see. I will go to the new wing.', quality: 'acceptable', next: 'place', review: 'You understood the move. Naming yourself for the queue is the remaining step.' },
      ],
    },
    {
      id: 'place',
      text: 'Wait in the blue chairs by the window. That is the outpatient queue. The nurse calls in order, not by who stands nearest the door.',
      timeout: 1,
      listening: listen,
      options: [
        { text: 'The blue chairs by the window. I understand I will be called in order.', quality: 'optimal', next: 'close', sets: ['seat'], review: 'You confirmed both the place and the order.' },
        { text: 'I will sit somewhere in that area.', quality: 'acceptable', next: 'closeWrong', review: 'The area has more than one set of chairs.' },
        { text: 'I will stand by the door so I am seen first.', quality: 'ineffective', next: 'closeWrong', review: 'Standing by the door does not move you up the queue.' },
      ],
    },
    {
      id: 'close',
      text: 'You are on the outpatient queue for a preliminary consultation. Is there anything you want me to note before you sit down?',
      timeout: 0,
      options: [
        { text: 'No. I will wait in the blue chairs until my name is called.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You closed the check-in without asking to jump the queue.' },
        { text: 'Only whether the wait is usually long.', quality: 'acceptable', next: 'partial', review: 'A normal question. The seat was left unconfirmed.' },
      ],
    },
    {
      id: 'closeWrong',
      text: 'The door is the blood-test queue. Your consultation is the blue chairs. I can keep you on the oncology list if you want to move.',
      timeout: 1,
      options: [
        { text: 'Please keep me on the list. I will move to the blue chairs.', quality: 'optimal', next: 'done', sets: ['seat'], review: 'You stayed in the right queue and corrected the seat.' },
        { text: 'Could you show me the blue chairs from here?', quality: 'acceptable', next: 'partial', sets: ['seat'], review: 'A practical request. Follow her once she points.' },
        { text: 'Leave it. I will decide later whether to check in.', quality: 'ineffective', next: 'failed', review: 'Later means you are not in the queue. The desk can still add you. Care is not being withheld.' },
      ],
    },
  ],
);

export const HOSPITAL_ADVENTURES: Adventure[] = [HOSPITAL_B1, HOSPITAL_B2, HOSPITAL_C1];
