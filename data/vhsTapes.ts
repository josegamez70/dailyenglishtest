export type VhsLevel = 'B1' | 'B2' | 'C1';

export type VhsTurn = {
  speaker: string;
  gender: 'female' | 'male';
  line: string;
};

export type VhsQuizItem = {
  prompt: string;
  options: [string, string, string, string];
  answer: number;
  why: string;
};

export type VhsGrammarItem = {
  line: string;
  answer: string;
  options: string[];
  why: string;
};

export type VhsWord = {
  term: string;
  meaning: string;
  quote: string;
  note: string;
};

export type VhsBuilderItem = {
  prompt: string;
  options: string[];
  answer: string;
};

export type VhsTape = {
  id: string;
  title: string;
  year: number;
  genre: string;
  place: string;
  level: VhsLevel;
  accent: string;
  imageAlt: string;
  turns: VhsTurn[];
  quiz: VhsQuizItem[];
  grammar: VhsGrammarItem[];
  words: VhsWord[];
  builder: VhsBuilderItem[];
  /** Existing `/videoclub/<coverId>.jpg` still used when this tape has no photo of its own. */
  coverId?: string;
  /** Madrid day for a generated daily tape. */
  day?: string;
};

export const VHS_LEVELS: VhsLevel[] = ['B1', 'B2', 'C1'];

export const VHS_TAPES: VhsTape[] = [
  {
    id: 'last-boarding-call',
    title: 'Last Boarding Call',
    year: 1994,
    genre: 'Light thriller',
    place: 'Airport',
    level: 'B1',
    accent: '#c2410c',
    imageAlt: 'An empty airport gate at dusk, with rows of seats facing a jet bridge.',
    turns: [
      { speaker: 'Mara', gender: 'female', line: 'Excuse me. Is this the gate for the night flight to Lisbon?' },
      { speaker: 'Owen', gender: 'male', line: 'Yes, but the board just changed. They moved us to gate twelve.' },
      { speaker: 'Mara', gender: 'female', line: 'Gate twelve? My ticket still says gate four.' },
      { speaker: 'Owen', gender: 'male', line: 'The last boarding call is in eight minutes. We should walk now.' },
      { speaker: 'Mara', gender: 'female', line: 'I left my blue bag at the coffee stand. I cannot leave without it.' },
      { speaker: 'Owen', gender: 'male', line: 'Go and get it. I will tell the desk that you are coming.' },
      { speaker: 'Mara', gender: 'female', line: 'Thank you. Please do not let them close the gate.' },
      { speaker: 'Owen', gender: 'male', line: 'I will wait by the new gate. Run, but do not miss the call.' },
    ],
    quiz: [
      { prompt: 'Where are Mara and Owen?', options: ['At a train station', 'At an airport gate', 'In a hotel lobby', 'On a city bus'], answer: 1, why: 'They are talking about a night flight, the boarding gate, and the last call.' },
      { prompt: 'What changed on the board?', options: ['The flight was cancelled', 'The gate moved to twelve', 'The plane left early', 'The ticket price went up'], answer: 1, why: 'Owen says the board changed and they moved the flight to gate twelve.' },
      { prompt: 'Why does Mara go back?', options: ['She forgot her passport at home', 'She left a blue bag at the coffee stand', 'She wants another coffee', 'She needs a new ticket'], answer: 1, why: 'Mara says she left her blue bag at the coffee stand.' },
      { prompt: 'What will Owen do?', options: ['He will take her bag', 'He will wait at the new gate and tell the desk', 'He will buy two tickets', 'He will call a taxi'], answer: 1, why: 'Owen waits at the new gate and tells the desk that Mara is coming.' },
    ],
    grammar: [
      { line: 'Is this the gate for the night flight to Lisbon?', answer: 'Is', options: ['Is', 'Are', 'Do', 'Does'], why: 'A question about one thing uses Is + this. Are would need a plural subject.' },
      { line: 'They moved us to gate twelve.', answer: 'moved', options: ['moved', 'move', 'moving', 'moves'], why: 'The change already happened, so the verb is past tense: moved.' },
      { line: 'Please do not let them close the gate.', answer: 'do not', options: ['do not', 'does not', 'did not', 'are not'], why: 'A negative request uses do not + the base verb: do not let.' },
    ],
    words: [
      { term: 'boarding call', meaning: 'the announcement asking passengers to board their plane', quote: 'The last boarding call is in eight minutes.', note: 'This is the announcement that you can get on the plane.' },
      { term: 'gate', meaning: 'the airport area where passengers wait to board a plane', quote: 'They moved us to gate twelve.', note: 'At an airport, a gate is the door for the flight, not a door at home.' },
      { term: 'ticket', meaning: 'a printed or digital pass for a flight', quote: 'My ticket still says gate four.', note: 'A ticket can still show an old gate if the flight changes.' },
      { term: 'desk', meaning: 'the airport counter where staff assist passengers', quote: 'I will tell the desk that you are coming.', note: 'At an airport, the desk is the gate counter and the staff working there.' },
      { term: 'flight', meaning: 'a scheduled journey made by airplane', quote: 'Is this the gate for the night flight to Lisbon?', note: 'A night flight leaves after dark.' },
    ],
    builder: [
      { prompt: 'The last ______ is in eight minutes.', options: ['boarding call', 'coffee stand', 'blue bag', 'night desk'], answer: 'boarding call' },
      { prompt: 'They moved us to ______ twelve.', options: ['gate', 'ticket', 'flight', 'board'], answer: 'gate' },
      { prompt: 'My ______ still says gate four.', options: ['ticket', 'bag', 'call', 'stand'], answer: 'ticket' },
      { prompt: 'I will tell the ______ that you are coming.', options: ['desk', 'gate', 'flight', 'bag'], answer: 'desk' },
    ],
  },
  {
    id: 'coffee-shop-mix-up',
    title: 'Coffee Shop Mix-Up',
    year: 1996,
    genre: 'Urban comedy',
    place: 'Coffee shop',
    level: 'B1',
    accent: '#b45309',
    imageAlt: 'A barista at a wooden coffee counter, with cups and steam in warm afternoon light.',
    turns: [
      { speaker: 'Nina', gender: 'female', line: 'Hi. I ordered a small coffee with milk, but this cup says Leo.' },
      { speaker: 'Leo', gender: 'male', line: 'That is my name. I think the barista mixed up our orders.' },
      { speaker: 'Nina', gender: 'female', line: 'Oh no. Did you get my coffee by mistake?' },
      { speaker: 'Leo', gender: 'male', line: 'I got a large black coffee. I do not drink milk, so this is not mine.' },
      { speaker: 'Nina', gender: 'female', line: 'Then we can swap. Mine is the small one with milk.' },
      { speaker: 'Leo', gender: 'male', line: 'Perfect. I am late for a meeting, and I need the black coffee.' },
      { speaker: 'Nina', gender: 'female', line: 'Here you are. Next time I will wait until they call my name.' },
      { speaker: 'Leo', gender: 'male', line: 'Good idea. Enjoy your coffee, Nina.' },
    ],
    quiz: [
      { prompt: 'What is wrong with Nina\'s cup?', options: ['It is empty', 'It has Leo\'s name on it', 'It is too hot', 'It has no lid'], answer: 1, why: 'Nina says she ordered coffee with milk, but the cup says Leo.' },
      { prompt: 'What did Leo receive?', options: ['A small coffee with milk', 'A large black coffee', 'Tea with sugar', 'Two cups of juice'], answer: 1, why: 'Leo says he was given a large black coffee.' },
      { prompt: 'Why does Leo need his own coffee?', options: ['He does not drink milk and he is late', 'He wants to sit down', 'He lost his wallet', 'He is the barista'], answer: 0, why: 'Leo does not drink milk, and he is late for a meeting.' },
      { prompt: 'What will Nina do next time?', options: ['She will order tea', 'She will wait until they call her name', 'She will leave the shop', 'She will write Leo\'s name'], answer: 1, why: 'Nina says she will wait until they call her name.' },
    ],
    grammar: [
      { line: 'I ordered a small coffee with milk, but this cup says Leo.', answer: 'ordered', options: ['ordered', 'order', 'ordering', 'orders'], why: 'The order already happened, so the verb is past tense: ordered.' },
      { line: 'Did you get my coffee by mistake?', answer: 'Did', options: ['Did', 'Do', 'Does', 'Are'], why: 'A past question starts with Did + subject + base verb.' },
      { line: 'I do not drink milk, so this is not mine.', answer: 'do not', options: ['do not', 'does not', 'am not', 'did'], why: 'With I, the present negative is do not + verb.' },
    ],
    words: [
      { term: 'ordered', meaning: 'asked for food or a drink at a counter', quote: 'I ordered a small coffee with milk.', note: 'To order is to ask for something in a cafe or restaurant.' },
      { term: 'barista', meaning: 'the person who makes the coffee', quote: 'I think the barista mixed up our orders.', note: 'The barista works behind the counter.' },
      { term: 'mixed up', meaning: 'confused two things and swapped them by mistake', quote: 'I think the barista mixed up our orders.', note: 'Mix up means to swap two things by mistake.' },
      { term: 'swap', meaning: 'to give one thing and receive another', quote: 'Then we can swap.', note: 'To swap is to exchange one thing for another.' },
      { term: 'by mistake', meaning: 'done without intending it to happen', quote: 'Did you get my coffee by mistake?', note: 'By mistake describes something that was not intended.' },
    ],
    builder: [
      { prompt: 'I think the ______ mixed up our orders.', options: ['barista', 'meeting', 'name', 'milk'], answer: 'barista' },
      { prompt: 'Did you get my coffee ______?', options: ['by mistake', 'with milk', 'next time', 'large'], answer: 'by mistake' },
      { prompt: 'Then we can ______.', options: ['swap', 'order', 'wait', 'drink'], answer: 'swap' },
      { prompt: 'Next time I will wait until they call my ______.', options: ['name', 'coffee', 'cup', 'meeting'], answer: 'name' },
    ],
  },
  {
    id: 'midnight-payphone',
    title: 'Midnight Payphone',
    year: 1993,
    genre: 'Mystery',
    place: 'Payphone',
    level: 'B2',
    accent: '#1d4ed8',
    imageAlt: 'A lit phone box on a wet city street at night, with lamps reflecting on the road.',
    turns: [
      { speaker: 'Elena', gender: 'female', line: 'The payphone is ringing, but nobody is on this street.' },
      { speaker: 'Victor', gender: 'male', line: 'Do not answer it yet. The last call came from a number that does not exist.' },
      { speaker: 'Elena', gender: 'female', line: 'If we ignore it, we may miss the only clue we have.' },
      { speaker: 'Victor', gender: 'male', line: 'Then pick it up, but keep the receiver away from your ear for a second.' },
      { speaker: 'Elena', gender: 'female', line: 'Hello? There is only static, and then a woman says the station clock.' },
      { speaker: 'Victor', gender: 'male', line: 'The station clock stopped at midnight. Someone wants us to go there.' },
      { speaker: 'Elena', gender: 'female', line: 'I wrote the time on this card. We should leave before the line goes dead.' },
      { speaker: 'Victor', gender: 'male', line: 'Stay close. If the phone rings again, we do not split up.' },
    ],
    quiz: [
      { prompt: 'What is strange about the payphone?', options: ['It is broken and silent', 'It rings on an empty street', 'It only takes coins', 'It is inside a shop'], answer: 1, why: 'Elena says the phone is ringing and nobody is on the street.' },
      { prompt: 'Why is Victor careful?', options: ['The last call came from a number that does not exist', 'He lost his card', 'The street is closed', 'Elena cannot hear'], answer: 0, why: 'Victor remembers that the last call came from a number that does not exist.' },
      { prompt: 'What does Elena hear?', options: ['A train announcement', 'Static, then a woman saying the station clock', 'Victor\'s voice', 'A busy signal only'], answer: 1, why: 'Elena hears static, then a woman mentioning the station clock.' },
      { prompt: 'What do they decide?', options: ['To hang up and go home', 'To go to the station and stay together', 'To call the police from a shop', 'To wait until morning'], answer: 1, why: 'They want to go to the station and stay together if the phone rings again.' },
    ],
    grammar: [
      { line: 'Do not answer it yet.', answer: 'Do not', options: ['Do not', 'Does not', 'Did not', 'Are not'], why: 'A negative order uses Do not + the base verb.' },
      { line: 'If we ignore it, we may miss the only clue we have.', answer: 'may', options: ['may', 'must', 'did', 'are'], why: 'May expresses a possibility: they might miss the clue.' },
      { line: 'If the phone rings again, we do not split up.', answer: 'rings', options: ['rings', 'ring', 'rang', 'ringing'], why: 'In a first conditional, the present condition uses rings with the phone.' },
    ],
    words: [
      { term: 'payphone', meaning: 'a public telephone that people pay to use', quote: 'The payphone is ringing, but nobody is on this street.', note: 'In the nineties, a payphone was a coin phone on the street.' },
      { term: 'receiver', meaning: 'the part of a phone you hold to your ear', quote: 'Keep the receiver away from your ear for a second.', note: 'The receiver is the part you hold to your ear.' },
      { term: 'static', meaning: 'crackling noise heard on a bad phone line', quote: 'There is only static, and then a woman says the station clock.', note: 'Static is the noise on a bad phone line.' },
      { term: 'clue', meaning: 'a fact that helps someone solve a mystery', quote: 'We may miss the only clue we have.', note: 'A clue helps solve a mystery.' },
      { term: 'split up', meaning: 'to stop staying or traveling together', quote: 'If the phone rings again, we do not split up.', note: 'Split up means to stop staying together.' },
      { term: 'goes dead', meaning: 'a phone connection that suddenly stops working', quote: 'We should leave before the line goes dead.', note: 'When a phone line goes dead, the connection suddenly cuts off.' },
    ],
    builder: [
      { prompt: 'The ______ is ringing, but nobody is on this street.', options: ['payphone', 'receiver', 'clue', 'card'], answer: 'payphone' },
      { prompt: 'We may miss the only ______ we have.', options: ['clue', 'static', 'street', 'clock'], answer: 'clue' },
      { prompt: 'Keep the ______ away from your ear.', options: ['receiver', 'payphone', 'card', 'line'], answer: 'receiver' },
      { prompt: 'If the phone rings again, we do not ______.', options: ['split up', 'pick up', 'write down', 'go dead'], answer: 'split up' },
    ],
  },
  {
    id: 'missing-briefcase',
    title: 'The Missing Briefcase',
    year: 1995,
    genre: 'Suspense',
    place: 'Hotel',
    level: 'B2',
    accent: '#0f766e',
    imageAlt: 'A hotel lobby at night, with a leather briefcase beside an armchair near the desk.',
    turns: [
      { speaker: 'Clara', gender: 'female', line: 'The briefcase was on the chair when I left the room. Now it is gone.' },
      { speaker: 'Hugo', gender: 'male', line: 'Did anyone else have a key? The lock does not look broken.' },
      { speaker: 'Clara', gender: 'female', line: 'Only the night clerk. He brought towels at eleven, and he seemed nervous.' },
      { speaker: 'Hugo', gender: 'male', line: 'Then we should check the service lift before he finishes his shift.' },
      { speaker: 'Clara', gender: 'female', line: 'I found a receipt under the chair. It is from the hotel garage, stamped at 11:20.' },
      { speaker: 'Hugo', gender: 'male', line: 'If the case is still in the garage, we can catch him before he drives away.' },
      { speaker: 'Clara', gender: 'female', line: 'Take the stairs. I will call the front desk and ask them to hold the car.' },
      { speaker: 'Hugo', gender: 'male', line: 'Good. Do not mention the receipt until we see the briefcase.' },
    ],
    quiz: [
      { prompt: 'What is missing?', options: ['A room key', 'A briefcase', 'A towel', 'A car'], answer: 1, why: 'Clara says the briefcase was on the chair and now it is gone.' },
      { prompt: 'Why does the lock matter?', options: ['It looks broken', 'It does not look broken, so someone used a key', 'It was never locked', 'It belongs to the garage'], answer: 1, why: 'Hugo notices that the lock does not look forced.' },
      { prompt: 'What clue does Clara find?', options: ['A towel with a name', 'A garage receipt stamped at 11:20', 'A broken key', 'A note from Hugo'], answer: 1, why: 'Clara finds a hotel garage receipt stamped at 11:20.' },
      { prompt: 'What will Clara do?', options: ['Drive away', 'Call the front desk and ask them to hold the car', 'Hide the receipt', 'Finish the clerk\'s shift'], answer: 1, why: 'Clara calls the front desk and asks them to hold the car.' },
    ],
    grammar: [
      { line: 'The briefcase was on the chair when I left the room.', answer: 'was', options: ['was', 'were', 'is', 'been'], why: 'Briefcase is singular, so the past of be is was.' },
      { line: 'Did anyone else have a key?', answer: 'Did', options: ['Did', 'Does', 'Was', 'Has'], why: 'A past question uses Did + subject + have.' },
      { line: 'If the case is still in the garage, we can catch him before he drives away.', answer: 'can', options: ['can', 'could have', 'must to', 'did'], why: 'Can means it is still possible to catch him.' },
    ],
    words: [
      { term: 'briefcase', meaning: 'a flat case used for carrying papers and documents', quote: 'The briefcase was on the chair when I left the room.', note: 'A briefcase usually carries documents.' },
      { term: 'night clerk', meaning: 'the hotel worker who receives guests overnight', quote: 'Only the night clerk.', note: 'The clerk looks after the hotel when the day shift ends.' },
      { term: 'service lift', meaning: 'an elevator used by hotel staff, not guests', quote: 'We should check the service lift before he finishes his shift.', note: 'Staff use the service lift. Guests do not.' },
      { term: 'receipt', meaning: 'a paper record showing that a payment was made', quote: 'I found a receipt under the chair.', note: 'A receipt proves a payment or a time.' },
      { term: 'shift', meaning: 'the hours during which a person is working', quote: 'Before he finishes his shift.', note: 'A shift is the period when a person is working.' },
      { term: 'front desk', meaning: 'the main hotel counter where guests get help', quote: 'I will call the front desk and ask them to hold the car.', note: 'The front desk is the main counter in a hotel.' },
    ],
    builder: [
      { prompt: 'The ______ was on the chair when I left the room.', options: ['briefcase', 'receipt', 'shift', 'lift'], answer: 'briefcase' },
      { prompt: 'Only the night ______ had a key.', options: ['clerk', 'garage', 'chair', 'lock'], answer: 'clerk' },
      { prompt: 'I found a ______ under the chair.', options: ['receipt', 'briefcase', 'towel', 'key'], answer: 'receipt' },
      { prompt: 'I will call the ______ and ask them to hold the car.', options: ['front desk', 'service lift', 'night shift', 'hotel garage'], answer: 'front desk' },
    ],
  },
  {
    id: 'neon-diner-1994',
    title: 'Neon Diner 1994',
    year: 1994,
    genre: 'Retro sci-fi',
    place: 'Diner',
    level: 'C1',
    accent: '#7c3aed',
    imageAlt: 'A neon diner at night, with rain on the window, red booths, and a long counter.',
    turns: [
      { speaker: 'Rhea', gender: 'female', line: 'Every clock in this diner shows 11:47, and the neon sign keeps flickering.' },
      { speaker: 'Jonas', gender: 'male', line: 'The radio has been repeating the same weather report since we sat down.' },
      { speaker: 'Rhea', gender: 'female', line: 'If the town is looping, she should have noticed. She just refilled my cup again.' },
      { speaker: 'Jonas', gender: 'male', line: 'Ask her the day. If she says Thursday, we leave the booth.' },
      { speaker: 'Rhea', gender: 'female', line: 'She smiled and said Thursday, as if the question were perfectly ordinary.' },
      { speaker: 'Jonas', gender: 'male', line: 'The same car has passed the window twice. The rain is part of the loop.' },
      { speaker: 'Rhea', gender: 'female', line: 'The service door behind the jukebox was locked, and now it is open.' },
      { speaker: 'Jonas', gender: 'male', line: 'Take the door. If we stay, we may never find the road out.' },
    ],
    quiz: [
      { prompt: 'What stays the same in the diner?', options: ['The menu prices', 'Every clock shows 11:47', 'The waitress leaves', 'The jukebox is silent'], answer: 1, why: 'Rhea says every clock shows 11:47.' },
      { prompt: 'Why does Jonas reject the idea of a power cut?', options: ['The lights are bright', 'The radio keeps repeating the same weather report', 'The neon sign is off', 'The road is closed'], answer: 1, why: 'Jonas notices that the radio keeps repeating the same weather report.' },
      { prompt: 'What does the waitress answer?', options: ['She says it is Friday', 'She says Thursday as if the question were ordinary', 'She refuses to speak', 'She asks them to leave'], answer: 1, why: 'The waitress smiles and says Thursday as if nothing is strange.' },
      { prompt: 'How do they plan to leave?', options: ['Through the front window', 'Through the service door behind the jukebox', 'In the car that keeps passing', 'They decide to stay'], answer: 1, why: 'Rhea finds the service door behind the jukebox open.' },
    ],
    grammar: [
      { line: 'The radio has been repeating the same weather report since we sat down.', answer: 'has been repeating', options: ['has been repeating', 'repeated', 'is repeat', 'had repeat'], why: 'Present perfect continuous: the action started earlier and is still happening.' },
      { line: 'She smiled and said Thursday, as if the question were perfectly ordinary.', answer: 'were', options: ['were', 'was being', 'is', 'be'], why: 'As if can take were even with a singular subject, in a more formal tone.' },
      { line: 'If we stay, we may never find the road out.', answer: 'may', options: ['may', 'must have', 'did', 'are'], why: 'May never expresses a negative possibility about the future.' },
    ],
    words: [
      { term: 'flickering', meaning: 'shining unsteadily and repeatedly going dark', quote: 'Every clock in this diner shows 11:47, and the neon sign keeps flickering.', note: 'Flicker describes a light that keeps going on and off.' },
      { term: 'looping', meaning: 'happening again and again in the same way', quote: 'If the town is looping, the waitress should have noticed.', note: 'A loop returns to the same moment again and again.' },
      { term: 'booth', meaning: 'a diner seat with its own fixed table', quote: 'If she says Thursday, we leave the booth.', note: 'In a diner, a booth is the seat with a fixed table.' },
      { term: 'refilled', meaning: 'filled a cup or glass one more time', quote: 'She just refilled my cup again.', note: 'A refill is another cup of the same coffee.' },
      { term: 'jukebox', meaning: 'a machine that plays a song you choose', quote: 'The service door behind the jukebox was locked, and now it is open.', note: 'A jukebox was common in nineties diners.' },
      { term: 'ordinary', meaning: 'usual, familiar, and not surprising at all', quote: 'As if the question were perfectly ordinary.', note: 'Ordinary means something does not stand out.' },
    ],
    builder: [
      { prompt: 'The neon sign keeps ______.', options: ['flickering', 'looping', 'refilling', 'ordinary'], answer: 'flickering' },
      { prompt: 'If the town is ______, the waitress should have noticed.', options: ['looping', 'flickering', 'smiling', 'locked'], answer: 'looping' },
      { prompt: 'We leave the ______ and do not look back.', options: ['booth', 'jukebox', 'refill', 'sign'], answer: 'booth' },
      { prompt: 'There is a service door behind the ______.', options: ['jukebox', 'booth', 'clock', 'radio'], answer: 'jukebox' },
    ],
  },
  {
    id: 'boardroom-twist',
    title: 'Boardroom Twist',
    year: 1997,
    genre: 'Corporate drama',
    place: 'Boardroom',
    level: 'C1',
    accent: '#9f1239',
    imageAlt: 'A man in a suit at a boardroom table, with folders and a city skyline at dusk.',
    turns: [
      { speaker: 'Helena', gender: 'female', line: 'The vote was supposed to be routine, yet half the board brought the same sealed folder.' },
      { speaker: 'Marcus', gender: 'male', line: 'If those folders hold the revised figures, someone leaked the draft.' },
      { speaker: 'Helena', gender: 'female', line: 'I would rather postpone the vote than approve numbers we have not checked.' },
      { speaker: 'Marcus', gender: 'male', line: 'The chair expects a decision before noon.' },
      { speaker: 'Helena', gender: 'female', line: 'The watermark matches the copier on the fourteenth floor.' },
      { speaker: 'Marcus', gender: 'male', line: 'That floor was locked after the audit. Only two people still have a card.' },
      { speaker: 'Helena', gender: 'female', line: 'One of them is at this table, and he has not opened his folder.' },
      { speaker: 'Marcus', gender: 'male', line: 'Call a short recess. We will compare the figures before anyone is asked to vote.' },
    ],
    quiz: [
      { prompt: 'What makes the vote unusual?', options: ['The board is empty', 'Half the board arrived with the same sealed folder', 'The meeting starts at noon', 'Helena refuses to sit down'], answer: 1, why: 'Helena notices that half the board arrived with the same sealed folder.' },
      { prompt: 'What does Helena prefer?', options: ['Approving the numbers immediately', 'Postponing the vote until the figures are checked', 'Leaving the company', 'Opening every folder in public'], answer: 1, why: 'Helena would rather delay the vote than approve unchecked figures.' },
      { prompt: 'What clue points to the fourteenth floor?', options: ['A broken chair', 'The watermark on the folders', 'The chair\'s speech', 'A missing vote'], answer: 1, why: 'The watermark matches the copier on the fourteenth floor.' },
      { prompt: 'What do they decide at the end?', options: ['To vote at once', 'To call a recess and compare the figures', 'To lock the boardroom', 'To destroy the folders'], answer: 1, why: 'Marcus suggests a recess so they can compare the figures before voting.' },
    ],
    grammar: [
      { line: 'The vote was supposed to be routine, yet half the board brought the same sealed folder.', answer: 'was supposed to', options: ['was supposed to', 'is suppose to', 'supposed', 'was suppose'], why: 'Was supposed to describes what people expected to happen.' },
      { line: 'I would rather postpone the vote than approve numbers we have not checked.', answer: 'would rather', options: ['would rather', 'rather would', 'had rather to', 'will rather'], why: 'Would rather + base verb expresses a preference.' },
      { line: 'We will compare the figures before anyone is asked to vote.', answer: 'is asked', options: ['is asked', 'asks', 'asked', 'is asking'], why: 'The passive is asked means someone else will ask the question.' },
    ],
    words: [
      { term: 'sealed folder', meaning: 'a folder that has not been opened yet', quote: 'Half the board brought the same sealed folder.', note: 'Sealed means the folder has not been opened.' },
      { term: 'leaked', meaning: 'made private information known without permission', quote: 'Someone leaked the draft.', note: 'Here, leak means to reveal information that should stay private.' },
      { term: 'postpone', meaning: 'to put off a decision until a later time', quote: 'I would rather postpone the vote than approve numbers we have not checked.', note: 'Postpone means to leave a decision for later.' },
      { term: 'watermark', meaning: 'a faint design pressed or printed into paper', quote: 'The watermark matches the copier on the fourteenth floor.', note: 'A watermark can identify the machine that printed a page.' },
      { term: 'audit', meaning: 'an official examination of a company accounts', quote: 'That floor was locked after the audit. Only two people still have a card.', note: 'An audit checks the accounts of a company.' },
      { term: 'recess', meaning: 'a short pause in the middle of a meeting', quote: 'Call a short recess.', note: 'A recess is a short pause in a meeting.' },
    ],
    builder: [
      { prompt: 'Someone ______ the draft before the meeting.', options: ['leaked', 'sealed', 'postponed', 'audited'], answer: 'leaked' },
      { prompt: 'I would rather ______ the vote than approve unchecked numbers.', options: ['postpone', 'leak', 'print', 'open'], answer: 'postpone' },
      { prompt: 'The ______ matches the copier on the fourteenth floor.', options: ['watermark', 'recess', 'folder', 'vote'], answer: 'watermark' },
      { prompt: 'Call a short ______ before anyone votes.', options: ['recess', 'audit', 'draft', 'board'], answer: 'recess' },
    ],
  },
  {
    id: 'night-train-to-york',
    title: 'Night Train to York',
    year: 1995,
    genre: 'Travel comedy',
    place: 'Train',
    level: 'B1',
    accent: '#1e3a8a',
    imageAlt: 'A woman reading in a dim train compartment at night, with rain on the window.',
    turns: [
      { speaker: 'Hannah', gender: 'female', line: 'Excuse me. Is this compartment four? My ticket says seat twelve.' },
      { speaker: 'Peter', gender: 'male', line: 'This is compartment six. The numbers on the doors are hard to read at night.' },
      { speaker: 'Hannah', gender: 'female', line: 'Then I am in the wrong place. My bag is still on the rack above seat twelve.' },
      { speaker: 'Peter', gender: 'male', line: 'I can walk with you. The corridor is narrow, and the train is moving fast.' },
      { speaker: 'Hannah', gender: 'female', line: 'Thank you. I hope nobody has taken my seat while I was looking for it.' },
      { speaker: 'Peter', gender: 'male', line: 'The conductor is coming this way. He can check both tickets for us.' },
      { speaker: 'Hannah', gender: 'female', line: 'Good. I do not want to argue with the person sitting there now.' },
      { speaker: 'Peter', gender: 'male', line: 'Stay calm. We will sort this out before the train reaches York.' },
    ],
    quiz: [
      { prompt: 'Where are Hannah and Peter?', options: ['In a hotel lobby', 'On a night train', 'At a bus station', 'In an airport cafe'], answer: 1, why: 'They are talking about a compartment, a ticket, and the train to York.' },
      { prompt: 'What mistake has Hannah made?', options: ['She lost her ticket', 'She sat in the wrong compartment', 'She missed the last stop', 'She left York too early'], answer: 1, why: 'Hannah thought she was in compartment four, but Peter says this is compartment six.' },
      { prompt: 'Where is Hannah\'s bag?', options: ['Under Peter\'s seat', 'On the rack above seat twelve', 'With the conductor', 'In the dining car'], answer: 1, why: 'Hannah says her bag is still on the rack above seat twelve.' },
      { prompt: 'Who can check the tickets?', options: ['The driver only', 'The conductor coming down the corridor', 'A passenger in seat twelve', 'The station clerk in York'], answer: 1, why: 'Peter says the conductor is coming and can check both tickets.' },
    ],
    grammar: [
      { line: 'Excuse me. Is this compartment four? My ticket says seat twelve.', answer: 'Is', options: ['Is', 'Are', 'Do', 'Does'], why: 'A question about one compartment uses Is + this.' },
      { line: 'I do not want to argue with the person sitting there now.', answer: 'do not', options: ['do not', 'does not', 'did not', 'am not'], why: 'With I, the present negative is do not + the base verb.' },
      { line: 'The conductor is coming this way. He can check both tickets for us.', answer: 'can', options: ['can', 'cans', 'could to', 'must to'], why: 'Can + base verb means he is able to check the tickets.' },
    ],
    words: [
      { term: 'compartment', meaning: 'a separate seating room inside a railway carriage', quote: 'Excuse me. Is this compartment four?', note: 'On some trains, a compartment is a small closed seating area.' },
      { term: 'ticket', meaning: 'a printed pass that shows the reserved seat', quote: 'My ticket says seat twelve.', note: 'A train ticket can show the compartment and the seat number.' },
      { term: 'rack', meaning: 'a shelf above the seats for bags', quote: 'My bag is still on the rack above seat twelve.', note: 'On a train, the rack holds luggage above the seats.' },
      { term: 'conductor', meaning: 'the railway worker who checks passenger tickets', quote: 'The conductor is coming this way.', note: 'The conductor walks through the train and checks tickets.' },
      { term: 'corridor', meaning: 'the narrow passage that runs along the train', quote: 'The corridor is narrow, and the train is moving fast.', note: 'Passengers walk along the corridor to reach another compartment.' },
    ],
    builder: [
      { prompt: 'My ______ says seat twelve.', options: ['ticket', 'rack', 'corridor', 'night'], answer: 'ticket' },
      { prompt: 'This is ______ six.', options: ['compartment', 'ticket', 'seat', 'train'], answer: 'compartment' },
      { prompt: 'The ______ is coming this way.', options: ['conductor', 'corridor', 'rack', 'bag'], answer: 'conductor' },
      { prompt: 'My bag is still on the ______ above seat twelve.', options: ['rack', 'ticket', 'door', 'seat'], answer: 'rack' },
    ],
  },
  {
    id: 'the-wrong-parcel',
    title: 'The Wrong Parcel',
    year: 1996,
    genre: 'Everyday mystery',
    place: 'Bookshop',
    level: 'B1',
    accent: '#92400e',
    imageAlt: 'A brown-paper parcel tied with string, sitting among stacks of books in a shop.',
    turns: [
      { speaker: 'Sophie', gender: 'female', line: 'This brown-paper parcel is on the counter, but it is not for our bookshop.' },
      { speaker: 'Daniel', gender: 'male', line: 'The label says Hill Street, number nine. We are number nineteen.' },
      { speaker: 'Sophie', gender: 'female', line: 'Should we open it? There is no sender name on the paper.' },
      { speaker: 'Daniel', gender: 'male', line: 'No. We should keep it closed and call the delivery office.' },
      { speaker: 'Sophie', gender: 'female', line: 'I already rang them. They said the driver may come back after lunch.' },
      { speaker: 'Daniel', gender: 'male', line: 'Then we can leave it behind the desk until someone collects it.' },
      { speaker: 'Sophie', gender: 'female', line: 'There is a small tear in the paper. I can see a blue notebook inside.' },
      { speaker: 'Daniel', gender: 'male', line: 'Do not pull it out. If this is a mistake, the owner will want it sealed.' },
    ],
    quiz: [
      { prompt: 'Where has the parcel been left?', options: ['At a railway station', 'On the bookshop counter', 'Inside a cafe', 'At the delivery office'], answer: 1, why: 'Sophie says the brown-paper parcel is on the counter of the bookshop.' },
      { prompt: 'Why is the address a problem?', options: ['The street name is missing', 'The label shows the wrong house number', 'The parcel has no paper', 'The shop has moved city'], answer: 1, why: 'The label says number nine, but the bookshop is number nineteen.' },
      { prompt: 'What do they decide to do first?', options: ['Open the parcel at once', 'Keep it closed and call the delivery office', 'Throw the parcel away', 'Sell the notebook in the shop'], answer: 1, why: 'Daniel says they should keep it closed and call the delivery office.' },
      { prompt: 'What can Sophie see through the tear?', options: ['A train ticket', 'A blue notebook', 'A shop receipt', 'A house key'], answer: 1, why: 'Sophie says she can see a blue notebook inside.' },
    ],
    grammar: [
      { line: 'The label says Hill Street, number nine. We are number nineteen.', answer: 'says', options: ['says', 'say', 'saying', 'said to'], why: 'The label is singular, so the present verb is says.' },
      { line: 'We should keep it closed and call the delivery office.', answer: 'should', options: ['should', 'should to', 'must to', 'ought'], why: 'Should + base verb gives advice about the right action.' },
      { line: 'Do not pull it out. If this is a mistake, the owner will want it sealed.', answer: 'Do not', options: ['Do not', 'Does not', 'Did not', 'Are not'], why: 'A negative order uses Do not + the base verb.' },
    ],
    words: [
      { term: 'parcel', meaning: 'a package wrapped in paper and tied with string', quote: 'This brown-paper parcel is on the counter, but it is not for our bookshop.', note: 'A parcel is something sent or delivered in wrapping.' },
      { term: 'label', meaning: 'a paper tag that shows the delivery address', quote: 'The label says Hill Street, number nine.', note: 'The label tells the driver where the parcel should go.' },
      { term: 'bookshop', meaning: 'a shop that sells books to the public', quote: 'This brown-paper parcel is on the counter, but it is not for our bookshop.', note: 'A bookshop sells books. It is not a library.' },
      { term: 'delivery', meaning: 'the act of bringing a package to an address', quote: 'No. We should keep it closed and call the delivery office.', note: 'A delivery office handles parcels that arrive at the wrong place.' },
      { term: 'sealed', meaning: 'closed so that the contents stay inside', quote: 'If this is a mistake, the owner will want it sealed.', note: 'If a parcel stays sealed, nobody has opened it.' },
    ],
    builder: [
      { prompt: 'This brown-paper ______ is on the counter.', options: ['parcel', 'label', 'desk', 'driver'], answer: 'parcel' },
      { prompt: 'The ______ says Hill Street, number nine.', options: ['label', 'parcel', 'tear', 'desk'], answer: 'label' },
      { prompt: 'We should call the ______ office.', options: ['delivery', 'bookshop', 'lunch', 'paper'], answer: 'delivery' },
      { prompt: 'The owner will want it ______.', options: ['sealed', 'open', 'torn', 'lost'], answer: 'sealed' },
    ],
  },
  {
    id: 'backstage-pass',
    title: 'Backstage Pass',
    year: 1994,
    genre: 'Music drama',
    place: 'Concert venue',
    level: 'B2',
    accent: '#7c2d12',
    imageAlt: 'Flight cases and coiled cables backstage, with a curtain opening onto a lit stage.',
    turns: [
      { speaker: 'Maya', gender: 'female', line: 'The left speaker just cut out, and the band walks on in twelve minutes.' },
      { speaker: 'Chris', gender: 'male', line: 'Can you fix it before the doors open? The crowd is already loud outside.' },
      { speaker: 'Maya', gender: 'female', line: 'I need a spare cable from the flight case. The old one is cracked near the plug.' },
      { speaker: 'Chris', gender: 'male', line: 'I will stay out of your way. I only need two quotes after the sound check.' },
      { speaker: 'Maya', gender: 'female', line: 'Ask me after the first song. If I talk now, I may miss a second fault.' },
      { speaker: 'Chris', gender: 'male', line: 'Fair enough. My editor wants the review tonight, but the gig comes first.' },
      { speaker: 'Maya', gender: 'female', line: 'The spare cable is in. Listen. The left speaker is live again.' },
      { speaker: 'Chris', gender: 'male', line: 'Good. I will wait by the curtain and keep my recorder switched off until then.' },
    ],
    quiz: [
      { prompt: 'What has gone wrong backstage?', options: ['The singer has lost a microphone', 'The left speaker has cut out', 'The doors will not open', 'The journalist has lost a pass'], answer: 1, why: 'Maya says the left speaker just cut out before the band walks on.' },
      { prompt: 'What does Maya need from the flight case?', options: ['A new guitar', 'A spare cable', 'Two press quotes', 'A louder drum'], answer: 1, why: 'Maya needs a spare cable because the old one is cracked near the plug.' },
      { prompt: 'Why does Maya refuse to talk yet?', options: ['She does not like journalists', 'She may miss a second fault if she talks now', 'The editor cancelled the review', 'The crowd has already gone home'], answer: 1, why: 'Maya says that if she talks now, she may miss a second fault.' },
      { prompt: 'What will Chris do after the repair?', options: ['Start recording at once', 'Wait by the curtain with his recorder switched off', 'Open the doors himself', 'Call the editor from the stage'], answer: 1, why: 'Chris will wait by the curtain and keep the recorder switched off until then.' },
    ],
    grammar: [
      { line: 'Can you fix it before the doors open? The crowd is already loud outside.', answer: 'Can', options: ['Can', 'Do', 'Are', 'Must to'], why: 'Can you + base verb asks if someone is able to do something.' },
      { line: 'Ask me after the first song. If I talk now, I may miss a second fault.', answer: 'may', options: ['may', 'must', 'did', 'am'], why: 'May expresses a possibility: she might miss another fault.' },
      { line: 'Good. I will wait by the curtain and keep my recorder switched off until then.', answer: 'will', options: ['will', 'will to', 'am wait', 'waiting'], why: 'Will + base verb states a future decision.' },
    ],
    words: [
      { term: 'speaker', meaning: 'a box that sends music or voices into a room', quote: 'The left speaker just cut out, and the band walks on in twelve minutes.', note: 'At a gig, a speaker is the loudspeaker, not the person talking.' },
      { term: 'flight case', meaning: 'a strong box used to carry music equipment', quote: 'I need a spare cable from the flight case.', note: 'Crews keep cables and spare parts in a flight case.' },
      { term: 'sound check', meaning: 'a short test of the music system before a show', quote: 'I only need two quotes after the sound check.', note: 'The band tests the sound before the audience comes in.' },
      { term: 'gig', meaning: 'a live music performance in front of an audience', quote: 'My editor wants the review tonight, but the gig comes first.', note: 'A gig is a live concert, often in a club or hall.' },
      { term: 'curtain', meaning: 'a heavy cloth that hides the stage from the audience', quote: 'I will wait by the curtain and keep my recorder switched off until then.', note: 'Backstage, people wait by the curtain until the show starts.' },
    ],
    builder: [
      { prompt: 'The left ______ just cut out.', options: ['speaker', 'curtain', 'editor', 'crowd'], answer: 'speaker' },
      { prompt: 'I need a spare cable from the ______.', options: ['flight case', 'sound check', 'press pass', 'front door'], answer: 'flight case' },
      { prompt: 'I only need two quotes after the ______.', options: ['sound check', 'flight case', 'left speaker', 'night editor'], answer: 'sound check' },
      { prompt: 'I will wait by the ______.', options: ['curtain', 'cable', 'plug', 'review'], answer: 'curtain' },
    ],
  },
  {
    id: 'last-ferry-home',
    title: 'Last Ferry Home',
    year: 1992,
    genre: 'Coastal suspense',
    place: 'Harbor',
    level: 'B2',
    accent: '#0e7490',
    imageAlt: 'A lit ferry at a foggy harbor pier at night, with two figures walking the wet quay.',
    turns: [
      { speaker: 'Irene', gender: 'female', line: 'The fog is so thick that I can hardly see the ferry lights.' },
      { speaker: 'Callum', gender: 'male', line: 'This is the last sailing tonight. If we miss it, we sleep in the waiting room.' },
      { speaker: 'Irene', gender: 'female', line: 'The board still says delayed. Nobody has opened the gate yet.' },
      { speaker: 'Callum', gender: 'male', line: 'Listen. That horn means they are ready, even if the board has not changed.' },
      { speaker: 'Irene', gender: 'female', line: 'Then we should walk to the ramp now. The wet stones are slippery.' },
      { speaker: 'Callum', gender: 'male', line: 'Stay on the yellow line. The harbour edge is hard to see in this fog.' },
      { speaker: 'Irene', gender: 'female', line: 'I have both tickets. Please do not run. The ramp is already down.' },
      { speaker: 'Callum', gender: 'male', line: 'We made it. Find a seat inside before the deck fills with spray.' },
    ],
    quiz: [
      { prompt: 'Why is the harbor difficult to cross?', options: ['The lights are too bright', 'The fog is too thick to see clearly', 'The ferry has already left', 'The waiting room is locked'], answer: 1, why: 'Irene says the fog is so thick that she can hardly see the ferry lights.' },
      { prompt: 'What happens if they miss this sailing?', options: ['They take a taxi home', 'They sleep in the waiting room', 'They swim to the next town', 'They wait for a morning train'], answer: 1, why: 'Callum says that if they miss the last sailing, they sleep in the waiting room.' },
      { prompt: 'Why does Callum think the ferry is ready?', options: ['The board now says boarding', 'A horn means they are ready', 'The gate has been open for hours', 'Irene can see the captain'], answer: 1, why: 'Callum hears a horn and says it means they are ready.' },
      { prompt: 'Where should they sit once they are on board?', options: ['On the open deck', 'Inside, before the deck fills with spray', 'In the waiting room', 'By the harbor gate'], answer: 1, why: 'Callum tells Irene to find a seat inside before the deck fills with spray.' },
    ],
    grammar: [
      { line: 'This is the last sailing tonight. If we miss it, we sleep in the waiting room.', answer: 'miss', options: ['miss', 'missed', 'missing', 'misses'], why: 'In a first conditional, the if-clause uses the present: if we miss it.' },
      { line: 'I have both tickets. Please do not run. The ramp is already down.', answer: 'do not', options: ['do not', 'does not', 'did not', 'are not'], why: 'A negative request uses do not + the base verb.' },
      { line: 'Stay on the yellow line. The harbour edge is hard to see in this fog.', answer: 'hard', options: ['hard', 'hardly', 'harder to', 'hardness'], why: 'Hard to see means difficult to see. Hardly would mean almost not.' },
    ],
    words: [
      { term: 'fog', meaning: 'thick cloud near the ground that hides things', quote: 'The fog is so thick that I can hardly see the ferry lights.', note: 'Fog makes it hard to see lights, edges, and signs.' },
      { term: 'sailing', meaning: 'a planned ferry departure at a set time', quote: 'This is the last sailing tonight.', note: 'The last sailing is the final ferry of the night.' },
      { term: 'ramp', meaning: 'a sloping path used to board a ferry', quote: 'Then we should walk to the ramp now.', note: 'Passengers walk up the ramp to get onto the ferry.' },
      { term: 'harbour', meaning: 'a sheltered place where boats and ferries stop', quote: 'The harbour edge is hard to see in this fog.', note: 'The harbour is the water and the quay around the ferry.' },
      { term: 'spray', meaning: 'small drops of water blown up from the sea', quote: 'Find a seat inside before the deck fills with spray.', note: 'On a windy night, spray can soak the open deck.' },
    ],
    builder: [
      { prompt: 'The ______ is so thick that I can hardly see the ferry lights.', options: ['fog', 'ramp', 'ticket', 'seat'], answer: 'fog' },
      { prompt: 'This is the last ______ tonight.', options: ['sailing', 'harbour', 'spray', 'stone'], answer: 'sailing' },
      { prompt: 'Then we should walk to the ______ now.', options: ['ramp', 'fog', 'horn', 'deck'], answer: 'ramp' },
      { prompt: 'Find a seat inside before the deck fills with ______.', options: ['spray', 'fog', 'tickets', 'gates'], answer: 'spray' },
    ],
  },
  {
    id: 'the-auction-lot',
    title: 'The Auction Lot',
    year: 1996,
    genre: 'Art thriller',
    place: 'Auction house',
    level: 'C1',
    accent: '#854d0e',
    imageAlt: 'A gilt-framed landscape painting on an easel, roped off in a dim auction room.',
    turns: [
      { speaker: 'Adrienne', gender: 'female', line: 'Lot forty-two is due in eight minutes, and the varnish still looks too new.' },
      { speaker: 'Julian', gender: 'male', line: 'If the landscape is a later copy, the catalogue note is misleading.' },
      { speaker: 'Adrienne', gender: 'female', line: 'I would rather withdraw the lot than sell a painting we cannot defend.' },
      { speaker: 'Julian', gender: 'male', line: 'The vendor insists the signature matches the eighteen ninety sketchbook.' },
      { speaker: 'Adrienne', gender: 'female', line: 'The craquelure stops at the edge of the sky. That pattern is not natural.' },
      { speaker: 'Julian', gender: 'male', line: 'Then we need a second opinion before the auctioneer opens the bidding.' },
      { speaker: 'Adrienne', gender: 'female', line: 'Ask the conservator to come up. She is still in the viewing room.' },
      { speaker: 'Julian', gender: 'male', line: 'Agreed. If she shares our doubt, we pull the lot and explain why.' },
    ],
    quiz: [
      { prompt: 'What worries Adrienne about the painting?', options: ['The frame is broken', 'The varnish still looks too new', 'The lot number is missing', 'The viewing room is closed'], answer: 1, why: 'Adrienne says the varnish still looks too new, minutes before the lot is due.' },
      { prompt: 'What would Adrienne rather do?', options: ['Sell the painting at once', 'Withdraw the lot rather than sell a painting they cannot defend', 'Hide the catalogue note', 'Lower the starting price'], answer: 1, why: 'Adrienne would rather withdraw the lot than sell a painting they cannot defend.' },
      { prompt: 'What looks unnatural on the canvas?', options: ['The river in the landscape', 'The craquelure stopping at the edge of the sky', 'The gold frame', 'The vendor signature on the back'], answer: 1, why: 'Adrienne says the craquelure stops at the edge of the sky, which is not natural.' },
      { prompt: 'Who do they want a second opinion from?', options: ['The vendor', 'The conservator in the viewing room', 'The auctioneer only', 'A bidder in the front row'], answer: 1, why: 'Adrienne asks Julian to call the conservator, who is still in the viewing room.' },
    ],
    grammar: [
      { line: 'I would rather withdraw the lot than sell a painting we cannot defend.', answer: 'would rather', options: ['would rather', 'rather would', 'had rather to', 'will rather'], why: 'Would rather + base verb expresses a preference.' },
      { line: 'If the landscape is a later copy, the catalogue note is misleading.', answer: 'misleading', options: ['misleading', 'mislead', 'misled', 'misleadingly'], why: 'Misleading is the adjective: the note gives a false impression.' },
      { line: 'Agreed. If she shares our doubt, we pull the lot and explain why.', answer: 'shares', options: ['shares', 'share', 'shared', 'sharing'], why: 'In a first conditional, a singular subject takes shares.' },
    ],
    words: [
      { term: 'varnish', meaning: 'a clear coating painted over a finished picture', quote: 'Lot forty-two is due in eight minutes, and the varnish still looks too new.', note: 'Fresh varnish can make an old painting look newer than it is.' },
      { term: 'catalogue', meaning: 'the printed list of works offered in a sale', quote: 'If the landscape is a later copy, the catalogue note is misleading.', note: 'A catalogue note describes the lot for buyers.' },
      { term: 'craquelure', meaning: 'the fine cracks that form in old paint', quote: 'The craquelure stops at the edge of the sky.', note: 'Natural craquelure usually covers the whole painted surface.' },
      { term: 'auctioneer', meaning: 'the person who calls bids and sells each lot', quote: 'Then we need a second opinion before the auctioneer opens the bidding.', note: 'The auctioneer opens the bidding when the sale of a lot begins.' },
      { term: 'conservator', meaning: 'a specialist who examines and cares for artworks', quote: 'Ask the conservator to come up.', note: 'A conservator can judge whether a painting is genuine.' },
    ],
    builder: [
      { prompt: 'The ______ still looks too new.', options: ['varnish', 'bidding', 'doubt', 'vendor'], answer: 'varnish' },
      { prompt: 'The ______ note is misleading.', options: ['catalogue', 'varnish', 'sketchbook', 'viewing'], answer: 'catalogue' },
      { prompt: 'The ______ stops at the edge of the sky.', options: ['craquelure', 'auctioneer', 'signature', 'landscape'], answer: 'craquelure' },
      { prompt: 'Ask the ______ to come up.', options: ['conservator', 'auctioneer', 'vendor', 'bidder'], answer: 'conservator' },
    ],
  },
  {
    id: 'the-press-embargo',
    title: 'The Press Embargo',
    year: 1998,
    genre: 'Newsroom drama',
    place: 'Newsroom',
    level: 'C1',
    accent: '#365314',
    imageAlt: 'A midnight newsroom with green desk lamps, old monitors, and stacks of papers.',
    turns: [
      { speaker: 'Naomi', gender: 'female', line: 'The embargo lifts at six, but a rival site has already posted the headline.' },
      { speaker: 'Felix', gender: 'male', line: 'If we wait, we lose the story. If we publish now, we break the agreement.' },
      { speaker: 'Naomi', gender: 'female', line: 'A leaked headline is not the same as a confirmed report from our desk.' },
      { speaker: 'Felix', gender: 'male', line: 'The print deadline is in forty minutes. The night editor wants a decision.' },
      { speaker: 'Naomi', gender: 'female', line: 'I would rather be second with the facts than first with a rumour.' },
      { speaker: 'Felix', gender: 'male', line: 'Then we call the press office and ask whether the embargo still stands.' },
      { speaker: 'Naomi', gender: 'female', line: 'If they confirm the leak, we can publish with a clear source.' },
      { speaker: 'Felix', gender: 'male', line: 'Make the call. I will hold the page until we know where we stand.' },
    ],
    quiz: [
      { prompt: 'What has already happened before the official time?', options: ['The paper has gone to print', 'A rival site has posted the headline', 'The night editor has left', 'The press office has closed'], answer: 1, why: 'Naomi says a rival site has already posted the headline, even though the embargo lifts at six.' },
      { prompt: 'Why is Felix worried about waiting?', options: ['The lamps will go out', 'If they wait, they lose the story', 'The rival site will apologise', 'The print deadline is tomorrow'], answer: 1, why: 'Felix says that if they wait, they lose the story.' },
      { prompt: 'What does Naomi prefer?', options: ['Publishing a rumour first', 'Being second with the facts rather than first with a rumour', 'Ignoring the press office', 'Holding the page until morning'], answer: 1, why: 'Naomi would rather be second with the facts than first with a rumour.' },
      { prompt: 'What will Felix do while Naomi phones?', options: ['Post the headline himself', 'Hold the page until they know where they stand', 'Leave the newsroom', 'Call the rival site'], answer: 1, why: 'Felix will hold the page until they know where they stand.' },
    ],
    grammar: [
      { line: 'If we wait, we lose the story. If we publish now, we break the agreement.', answer: 'publish', options: ['publish', 'published', 'publishing', 'publishes'], why: 'In a first conditional, the if-clause uses the present: if we publish now.' },
      { line: 'I would rather be second with the facts than first with a rumour.', answer: 'would rather', options: ['would rather', 'rather would', 'had rather to', 'will rather'], why: 'Would rather + base verb expresses a preference.' },
      { line: 'If they confirm the leak, we can publish with a clear source.', answer: 'can', options: ['can', 'could have', 'must to', 'did'], why: 'Can means they will be able to publish once the leak is confirmed.' },
    ],
    words: [
      { term: 'embargo', meaning: 'an order not to publish a story before a set time', quote: 'The embargo lifts at six, but a rival site has already posted the headline.', note: 'A press embargo keeps a story private until the agreed hour.' },
      { term: 'headline', meaning: 'the short title printed above a news story', quote: 'The embargo lifts at six, but a rival site has already posted the headline.', note: 'A headline tells readers what the story is about.' },
      { term: 'deadline', meaning: 'the latest time by which work must be finished', quote: 'The print deadline is in forty minutes.', note: 'After the print deadline, the page cannot be changed.' },
      { term: 'rumour', meaning: 'a story that is spreading without firm proof', quote: 'I would rather be second with the facts than first with a rumour.', note: 'A rumour may be untrue, even if many people repeat it.' },
      { term: 'source', meaning: 'a person or office that supplies information for a story', quote: 'If they confirm the leak, we can publish with a clear source.', note: 'A clear source lets readers see where the facts came from.' },
    ],
    builder: [
      { prompt: 'The ______ lifts at six.', options: ['embargo', 'rumour', 'deadline', 'headline'], answer: 'embargo' },
      { prompt: 'A rival site has already posted the ______.', options: ['headline', 'embargo', 'source', 'page'], answer: 'headline' },
      { prompt: 'The print ______ is in forty minutes.', options: ['deadline', 'rumour', 'leak', 'desk'], answer: 'deadline' },
      { prompt: 'We can publish with a clear ______.', options: ['source', 'rumour', 'lamp', 'rival'], answer: 'source' },
    ],
  },
];

export function tapeById(id: string): VhsTape | undefined {
  return VHS_TAPES.find((tape) => tape.id === id);
}

const COVER_IDS = new Set(VHS_TAPES.map((tape) => tape.id));

export function tapeCoverId(id: string, coverId?: string): string {
  if (coverId && COVER_IDS.has(coverId)) return coverId;
  if (COVER_IDS.has(id)) return id;
  return 'midnight-payphone';
}

export function tapeImageSrc(id: string, coverId?: string): string {
  return `/videoclub/${tapeCoverId(id, coverId)}.jpg`;
}

export function tapesForLevel(level: 'all' | VhsLevel): VhsTape[] {
  if (level === 'all') return VHS_TAPES;
  return VHS_TAPES.filter((tape) => tape.level === level);
}

export function dialogueText(tape: VhsTape): string {
  return tape.turns.map((turn) => turn.line).join(' ');
}

export function gappedLine(item: VhsGrammarItem): string {
  const at = item.line.toLowerCase().indexOf(item.answer.toLowerCase());
  if (at < 0) return item.line;
  return `${item.line.slice(0, at)}____${item.line.slice(at + item.answer.length)}`;
}
