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
  turns: VhsTurn[];
  quiz: VhsQuizItem[];
  grammar: VhsGrammarItem[];
  words: VhsWord[];
  builder: VhsBuilderItem[];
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
];

export function tapeById(id: string): VhsTape | undefined {
  return VHS_TAPES.find((tape) => tape.id === id);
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
