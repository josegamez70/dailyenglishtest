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
    genre: 'Thriller ligero',
    place: 'Aeropuerto',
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
      { prompt: 'Where are Mara and Owen?', options: ['At a train station', 'At an airport gate', 'In a hotel lobby', 'On a city bus'], answer: 1, why: 'Hablan de un vuelo nocturno, de la puerta de embarque y de la última llamada.' },
      { prompt: 'What changed on the board?', options: ['The flight was cancelled', 'The gate moved to twelve', 'The plane left early', 'The ticket price went up'], answer: 1, why: 'Owen dice que el panel cambió y que los han pasado a la puerta doce.' },
      { prompt: 'Why does Mara go back?', options: ['She forgot her passport at home', 'She left a blue bag at the coffee stand', 'She wants another coffee', 'She needs a new ticket'], answer: 1, why: 'Mara dice que dejó su bolsa azul en el puesto de café.' },
      { prompt: 'What will Owen do?', options: ['He will take her bag', 'He will wait at the new gate and tell the desk', 'He will buy two tickets', 'He will call a taxi'], answer: 1, why: 'Owen espera en la puerta nueva y avisa al mostrador de que Mara llega.' },
    ],
    grammar: [
      { line: 'Is this the gate for the night flight to Lisbon?', answer: 'Is', options: ['Is', 'Are', 'Do', 'Does'], why: 'Para preguntar por una cosa usamos Is + this. Are iría con un sujeto plural.' },
      { line: 'They moved us to gate twelve.', answer: 'moved', options: ['moved', 'move', 'moving', 'moves'], why: 'El cambio ya ocurrió, así que el verbo va en pasado: moved.' },
      { line: 'Please do not let them close the gate.', answer: 'do not', options: ['do not', 'does not', 'did not', 'are not'], why: 'Una petición negativa usa do not + verbo base: do not let.' },
    ],
    words: [
      { term: 'boarding call', meaning: 'la llamada para embarcar', quote: 'The last boarding call is in eight minutes.', note: 'Es el aviso de que ya puedes subir al avión.' },
      { term: 'gate', meaning: 'la puerta de embarque', quote: 'They moved us to gate twelve.', note: 'En un aeropuerto, gate es la puerta del vuelo, no la puerta de casa.' },
      { term: 'ticket', meaning: 'el billete', quote: 'My ticket still says gate four.', note: 'El billete puede mostrar una puerta antigua si el vuelo cambia.' },
      { term: 'desk', meaning: 'el mostrador', quote: 'I will tell the desk that you are coming.', note: 'The desk es el personal del mostrador de la puerta.' },
      { term: 'flight', meaning: 'el vuelo', quote: 'Is this the gate for the night flight to Lisbon?', note: 'Night flight es un vuelo de noche.' },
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
    genre: 'Comedia urbana',
    place: 'Cafetería',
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
      { prompt: 'What is wrong with Nina\'s cup?', options: ['It is empty', 'It has Leo\'s name on it', 'It is too hot', 'It has no lid'], answer: 1, why: 'Nina dice que pidió un café con leche, pero el vaso pone Leo.' },
      { prompt: 'What did Leo receive?', options: ['A small coffee with milk', 'A large black coffee', 'Tea with sugar', 'Two cups of juice'], answer: 1, why: 'Leo dice que le dieron un café negro grande.' },
      { prompt: 'Why does Leo need his own coffee?', options: ['He does not drink milk and he is late', 'He wants to sit down', 'He lost his wallet', 'He is the barista'], answer: 0, why: 'Leo no bebe leche y llega tarde a una reunión.' },
      { prompt: 'What will Nina do next time?', options: ['She will order tea', 'She will wait until they call her name', 'She will leave the shop', 'She will write Leo\'s name'], answer: 1, why: 'Nina dice que esperará a que digan su nombre.' },
    ],
    grammar: [
      { line: 'I ordered a small coffee with milk, but this cup says Leo.', answer: 'ordered', options: ['ordered', 'order', 'ordering', 'orders'], why: 'El pedido ya se hizo, así que usamos el pasado: ordered.' },
      { line: 'Did you get my coffee by mistake?', answer: 'Did', options: ['Did', 'Do', 'Does', 'Are'], why: 'Una pregunta en pasado empieza con Did + sujeto + verbo base.' },
      { line: 'I do not drink milk, so this is not mine.', answer: 'do not', options: ['do not', 'does not', 'am not', 'did'], why: 'Con I, la negación en presente es do not + verbo.' },
    ],
    words: [
      { term: 'ordered', meaning: 'pidió', quote: 'I ordered a small coffee with milk.', note: 'Order es pedir algo en un café o un restaurante.' },
      { term: 'barista', meaning: 'la persona que prepara el café', quote: 'I think the barista mixed up our orders.', note: 'El barista trabaja detrás de la barra.' },
      { term: 'mixed up', meaning: 'confundió', quote: 'I think the barista mixed up our orders.', note: 'Mix up significa intercambiar dos cosas por error.' },
      { term: 'swap', meaning: 'intercambiar', quote: 'Then we can swap.', note: 'Swap es cambiar una cosa por otra.' },
      { term: 'by mistake', meaning: 'por error', quote: 'Did you get my coffee by mistake?', note: 'By mistake describe algo que no era intencionado.' },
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
    genre: 'Misterio',
    place: 'Cabina',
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
      { prompt: 'What is strange about the payphone?', options: ['It is broken and silent', 'It rings on an empty street', 'It only takes coins', 'It is inside a shop'], answer: 1, why: 'Elena dice que el teléfono suena y no hay nadie en la calle.' },
      { prompt: 'Why is Victor careful?', options: ['The last call came from a number that does not exist', 'He lost his card', 'The street is closed', 'Elena cannot hear'], answer: 0, why: 'Victor recuerda que la última llamada vino de un número inexistente.' },
      { prompt: 'What does Elena hear?', options: ['A train announcement', 'Static, then a woman saying the station clock', 'Victor\'s voice', 'A busy signal only'], answer: 1, why: 'Elena oye estática y luego a una mujer que menciona el reloj de la estación.' },
      { prompt: 'What do they decide?', options: ['To hang up and go home', 'To go to the station and stay together', 'To call the police from a shop', 'To wait until morning'], answer: 1, why: 'Quieren ir a la estación y no separarse si el teléfono vuelve a sonar.' },
    ],
    grammar: [
      { line: 'Do not answer it yet.', answer: 'Do not', options: ['Do not', 'Does not', 'Did not', 'Are not'], why: 'Una orden negativa usa Do not + verbo base.' },
      { line: 'If we ignore it, we may miss the only clue we have.', answer: 'may', options: ['may', 'must', 'did', 'are'], why: 'May expresa una posibilidad: quizá perdamos la pista.' },
      { line: 'If the phone rings again, we do not split up.', answer: 'rings', options: ['rings', 'ring', 'rang', 'ringing'], why: 'En el primer condicional, la condición en presente lleva rings con the phone.' },
    ],
    words: [
      { term: 'payphone', meaning: 'el teléfono público', quote: 'The payphone is ringing, but nobody is on this street.', note: 'En los noventa, un payphone era una cabina de monedas.' },
      { term: 'receiver', meaning: 'el auricular', quote: 'Keep the receiver away from your ear for a second.', note: 'The receiver es la pieza que se acerca al oído.' },
      { term: 'static', meaning: 'la interferencia', quote: 'There is only static, and then a woman says the station clock.', note: 'Static es el ruido de una línea mala.' },
      { term: 'clue', meaning: 'la pista', quote: 'We may miss the only clue we have.', note: 'Una clue ayuda a resolver un misterio.' },
      { term: 'split up', meaning: 'separarse', quote: 'If the phone rings again, we do not split up.', note: 'Split up significa dejar de ir juntos.' },
      { term: 'goes dead', meaning: 'se corta', quote: 'We should leave before the line goes dead.', note: 'A line goes dead cuando la llamada se corta.' },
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
      { prompt: 'What is missing?', options: ['A room key', 'A briefcase', 'A towel', 'A car'], answer: 1, why: 'Clara dice que el maletín estaba en la silla y ahora no está.' },
      { prompt: 'Why does the lock matter?', options: ['It looks broken', 'It does not look broken, so someone used a key', 'It was never locked', 'It belongs to the garage'], answer: 1, why: 'Hugo observa que la cerradura no está forzada.' },
      { prompt: 'What clue does Clara find?', options: ['A towel with a name', 'A garage receipt stamped at 11:20', 'A broken key', 'A note from Hugo'], answer: 1, why: 'Clara encuentra un recibo del garaje del hotel de las 11:20.' },
      { prompt: 'What will Clara do?', options: ['Drive away', 'Call the front desk and ask them to hold the car', 'Hide the receipt', 'Finish the clerk\'s shift'], answer: 1, why: 'Clara llama a recepción para que retengan el coche.' },
    ],
    grammar: [
      { line: 'The briefcase was on the chair when I left the room.', answer: 'was', options: ['was', 'were', 'is', 'been'], why: 'Briefcase es singular, así que el pasado de be es was.' },
      { line: 'Did anyone else have a key?', answer: 'Did', options: ['Did', 'Does', 'Was', 'Has'], why: 'La pregunta sobre el pasado usa Did + sujeto + have.' },
      { line: 'If the case is still in the garage, we can catch him before he drives away.', answer: 'can', options: ['can', 'could have', 'must to', 'did'], why: 'Can expresa que todavía es posible alcanzarle.' },
    ],
    words: [
      { term: 'briefcase', meaning: 'el maletín', quote: 'The briefcase was on the chair when I left the room.', note: 'Un briefcase suele llevar documentos.' },
      { term: 'night clerk', meaning: 'el recepcionista de noche', quote: 'Only the night clerk.', note: 'El clerk atiende el hotel cuando el turno de día termina.' },
      { term: 'service lift', meaning: 'el montacargas', quote: 'We should check the service lift before he finishes his shift.', note: 'El service lift lo usa el personal, no los huéspedes.' },
      { term: 'receipt', meaning: 'el recibo', quote: 'I found a receipt under the chair.', note: 'Un receipt prueba un pago o una hora.' },
      { term: 'shift', meaning: 'el turno', quote: 'Before he finishes his shift.', note: 'A shift es el periodo de trabajo de una persona.' },
      { term: 'front desk', meaning: 'la recepción', quote: 'I will call the front desk and ask them to hold the car.', note: 'The front desk es el mostrador principal del hotel.' },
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
    genre: 'Sci-fi retro',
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
      { prompt: 'What stays the same in the diner?', options: ['The menu prices', 'Every clock shows 11:47', 'The waitress leaves', 'The jukebox is silent'], answer: 1, why: 'Rhea dice que todos los relojes marcan las 11:47.' },
      { prompt: 'Why does Jonas reject the idea of a power cut?', options: ['The lights are bright', 'The radio keeps repeating the same weather report', 'The neon sign is off', 'The road is closed'], answer: 1, why: 'Jonas nota que la radio repite el mismo parte meteorológico.' },
      { prompt: 'What does the waitress answer?', options: ['She says it is Friday', 'She says Thursday as if the question were ordinary', 'She refuses to speak', 'She asks them to leave'], answer: 1, why: 'La camarera sonríe y dice Thursday con total naturalidad.' },
      { prompt: 'How do they plan to leave?', options: ['Through the front window', 'Through the service door behind the jukebox', 'In the car that keeps passing', 'They decide to stay'], answer: 1, why: 'Rhea encuentra abierta la puerta de servicio detrás de la máquina de discos.' },
    ],
    grammar: [
      { line: 'The radio has been repeating the same weather report since we sat down.', answer: 'has been repeating', options: ['has been repeating', 'repeated', 'is repeat', 'had repeat'], why: 'Present perfect continuous: la acción empezó antes y sigue ahora.' },
      { line: 'She smiled and said Thursday, as if the question were perfectly ordinary.', answer: 'were', options: ['were', 'was being', 'is', 'be'], why: 'As if puede llevar were incluso con un sujeto singular, en un tono más formal.' },
      { line: 'If we stay, we may never find the road out.', answer: 'may', options: ['may', 'must have', 'did', 'are'], why: 'May never expresa una posibilidad negativa sobre el futuro.' },
    ],
    words: [
      { term: 'flickering', meaning: 'parpadeando', quote: 'Every clock in this diner shows 11:47, and the neon sign keeps flickering.', note: 'Flicker describe una luz que se enciende y se apaga.' },
      { term: 'looping', meaning: 'repitiéndose en bucle', quote: 'If the town is looping, the waitress should have noticed.', note: 'A loop vuelve al mismo momento una y otra vez.' },
      { term: 'booth', meaning: 'el reservado', quote: 'If she says Thursday, we leave the booth.', note: 'En un diner, el booth es el asiento con mesa fija.' },
      { term: 'refilled', meaning: 'volvió a llenar la taza', quote: 'She just refilled my cup again.', note: 'A refill es otra taza del mismo café.' },
      { term: 'jukebox', meaning: 'la máquina de discos', quote: 'The service door behind the jukebox was locked, and now it is open.', note: 'El jukebox era habitual en los diners de los noventa.' },
      { term: 'ordinary', meaning: 'corriente, normal', quote: 'As if the question were perfectly ordinary.', note: 'Ordinary significa que algo no llama la atención.' },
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
    genre: 'Drama corporativo',
    place: 'Sala de juntas',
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
      { prompt: 'What makes the vote unusual?', options: ['The board is empty', 'Half the board arrived with the same sealed folder', 'The meeting starts at noon', 'Helena refuses to sit down'], answer: 1, why: 'Helena observa que media junta llega con la misma carpeta sellada.' },
      { prompt: 'What does Helena prefer?', options: ['Approving the numbers immediately', 'Postponing the vote until the figures are checked', 'Leaving the company', 'Opening every folder in public'], answer: 1, why: 'Helena prefiere aplazar la votación antes que aprobar cifras sin revisar.' },
      { prompt: 'What clue points to the fourteenth floor?', options: ['A broken chair', 'The watermark on the folders', 'The chair\'s speech', 'A missing vote'], answer: 1, why: 'La marca de agua coincide con la fotocopiadora de la planta catorce.' },
      { prompt: 'What do they decide at the end?', options: ['To vote at once', 'To call a recess and compare the figures', 'To lock the boardroom', 'To destroy the folders'], answer: 1, why: 'Marcus propone un receso para comparar las cifras antes de votar.' },
    ],
    grammar: [
      { line: 'The vote was supposed to be routine, yet half the board brought the same sealed folder.', answer: 'was supposed to', options: ['was supposed to', 'is suppose to', 'supposed', 'was suppose'], why: 'Was supposed to describe lo que se esperaba que ocurriera.' },
      { line: 'I would rather postpone the vote than approve numbers we have not checked.', answer: 'would rather', options: ['would rather', 'rather would', 'had rather to', 'will rather'], why: 'Would rather + verbo base expresa una preferencia.' },
      { line: 'We will compare the figures before anyone is asked to vote.', answer: 'is asked', options: ['is asked', 'asks', 'asked', 'is asking'], why: 'La voz pasiva is asked indica que otra persona hará la pregunta.' },
    ],
    words: [
      { term: 'sealed folder', meaning: 'la carpeta sellada', quote: 'Half the board brought the same sealed folder.', note: 'Sealed significa que la carpeta no se ha abierto.' },
      { term: 'leaked', meaning: 'filtró', quote: 'Someone leaked the draft.', note: 'Leak aquí es revelar información que debía ser privada.' },
      { term: 'postpone', meaning: 'aplazar', quote: 'I would rather postpone the vote than approve numbers we have not checked.', note: 'Postpone es dejar una decisión para más tarde.' },
      { term: 'watermark', meaning: 'la marca de agua', quote: 'The watermark matches the copier on the fourteenth floor.', note: 'Una watermark puede identificar la máquina que imprimió un papel.' },
      { term: 'audit', meaning: 'la auditoría', quote: 'That floor was locked after the audit. Only two people still have a card.', note: 'An audit revisa las cuentas de una empresa.' },
      { term: 'recess', meaning: 'el receso', quote: 'Call a short recess.', note: 'A recess es una pausa breve en una reunión.' },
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
