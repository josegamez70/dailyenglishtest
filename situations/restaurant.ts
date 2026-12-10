import type { SituationScenario } from './types.ts';

const nina = {
  name: 'Nina Costa',
  role: 'Waitress',
  gender: 'female' as const,
  portrait: '/situations/nina-costa.jpg',
  portraitCredit: 'Portrait of Nina Costa generated for this prototype. She is a fictional character, not a real person.',
};

const scene = {
  image: '/situations/restaurant.jpg',
  alt: 'A restaurant dining room with set tables by a window.',
  credit: 'Original scene generated for this prototype. It is not a stock photo.',
};

const modes = { guided: true, writing: false, speaking: false };

export const RESTAURANT_B1: SituationScenario = {
  id: 'restaurant-b1',
  situationId: 'restaurant',
  title: 'At the Restaurant',
  level: 'B1',
  mission: 'Order lunch for one, say you cannot eat nuts, and pay the bill.',
  character: nina,
  scene,
  modes,
  start: 'door',
  vocabulary: [
    { word: 'allergy', meaning: 'a bad reaction your body has to a food', example: 'I have a nut allergy.' },
    { word: 'main course', meaning: 'the largest part of the meal, after a starter', example: 'The pasta is the main course.' },
    { word: 'bill', meaning: 'the paper that says how much you must pay', example: 'Could I have the bill, please?' },
    { word: 'without', meaning: 'not including something', example: 'A salad without nuts, please.' },
  ],
  expressions: [
    'A table for one, please.',
    'I have a nut allergy.',
    'Could I have the bill, please?',
    "I'll pay by card.",
  ],
  endings: [
    {
      id: 'paid',
      title: 'Lunch paid',
      missionAchieved: true,
      summary: 'You ordered a meal without nuts and paid the bill. Mission achieved.',
    },
    {
      id: 'unclear',
      title: 'The bill was not clear',
      missionAchieved: false,
      summary: 'You ate, but the bill or the allergy was not settled. A clearer request would finish the mission.',
    },
    {
      id: 'left',
      title: 'You left the table',
      missionAchieved: false,
      summary: 'The meal stopped before the bill. You can try the order again.',
    },
  ],
  nodes: [
    {
      id: 'door',
      speaker: 'character',
      audioKey: 'restaurant-b1-door',
      text: 'Good afternoon. Do you have a reservation, or would you like a table now?',
      options: [
        { id: 'door-one', text: 'No reservation. A table for one, please.', quality: 'correct', explanation: 'A table for one is the usual phrase. Please keeps it polite.', next: 'menu' },
        { id: 'door-eat', text: 'I want to eat something.', quality: 'partial', explanation: 'She understands you, but a table for one is clearer.', next: 'menu' },
        { id: 'door-now', text: "I'm hungry. Give me a table immediately.", quality: 'wrong', explanation: 'Give me and immediately sound like an order. A table for one, please is enough.', next: 'allergy' },
      ],
    },
    {
      id: 'menu',
      speaker: 'character',
      audioKey: 'restaurant-b1-menu',
      text: 'Here is the menu. The soup, the chicken, and the pasta are the main courses today. Can I tell you about any of them?',
      options: [
        { id: 'menu-nuts', text: 'Before I choose, I need to tell you about a nut allergy.', quality: 'correct', explanation: 'You raise the allergy before the food arrives. Need to tell you is clear and polite.', next: 'allergy' },
        { id: 'menu-chicken', text: 'The chicken, please. I am quite hungry.', quality: 'partial', explanation: 'The order is fine, but you have not mentioned nuts yet.', next: 'allergy' },
        { id: 'menu-whatever', text: "Whatever is fastest. I don't mind what is in it.", quality: 'wrong', explanation: 'Whatever skips the allergy. She may bring a dish with nuts.', next: 'kitchen' },
      ],
    },
    {
      id: 'allergy',
      speaker: 'character',
      audioKey: 'restaurant-b1-allergy',
      text: 'Thank you for saying so. The pasta sauce can contain walnuts. Would you like a dish with no nuts at all?',
      options: [
        { id: 'allergy-none', text: 'Yes. The chicken with no nuts, please.', quality: 'correct', explanation: 'You name the dish and repeat no nuts. That is the safe order.', next: 'order' },
        { id: 'allergy-sauce', text: 'The pasta is fine if you take the walnuts off the top.', quality: 'partial', explanation: 'Taking them off the top may not remove nuts in the sauce. Say no nuts at all.', next: 'order' },
        { id: 'allergy-small', text: "A few nuts are fine. I only get a little sick.", quality: 'wrong', explanation: 'A little sick is still an allergy. The kitchen should not add nuts.', next: 'kitchen' },
      ],
    },
    {
      id: 'order',
      speaker: 'character',
      audioKey: 'restaurant-b1-order',
      text: 'The chicken has no nuts. It comes with potatoes and a salad. Would you like water as well?',
      options: [
        { id: 'order-water', text: 'Yes, still water, please. That is all.', quality: 'correct', explanation: 'Still water is the kind without bubbles. That is all closes the order.', next: 'bill' },
        { id: 'order-tap', text: 'Tap water is fine.', quality: 'partial', explanation: 'Fine is acceptable. Please would make it warmer.', next: 'bill' },
        { id: 'order-wine', text: "Bring a bottle of the house wine and don't ask me again.", quality: 'wrong', explanation: "Don't ask me again is rude, and a whole bottle may be more than you wanted.", next: 'kitchen' },
      ],
    },
    {
      id: 'kitchen',
      speaker: 'character',
      audioKey: 'restaurant-b1-kitchen',
      text: 'The kitchen has already started a pasta with walnut sauce. I can stop it and send the chicken with no nuts. Shall I change it?',
      options: [
        { id: 'kitchen-change', text: 'Yes, please change it to the chicken with no nuts.', quality: 'correct', explanation: 'You correct the order before you eat. Change it to names the safe dish.', next: 'bill' },
        { id: 'kitchen-hurry', text: 'Change it if it does not take long.', quality: 'partial', explanation: 'You still want the change, but if it does not take long is less firm about the allergy.', next: 'bill' },
        { id: 'kitchen-eat', text: "I'll eat the pasta. I don't want to wait.", quality: 'wrong', explanation: 'Waiting is safer than eating walnuts. This choice drops the allergy.', next: 'left' },
      ],
    },
    {
      id: 'bill',
      speaker: 'character',
      audioKey: 'restaurant-b1-bill',
      text: 'How was the chicken? When you are ready, I can bring the bill.',
      options: [
        { id: 'bill-please', text: 'It was very good. Could I have the bill, please?', quality: 'correct', explanation: 'Could I have the bill, please is the normal request.', next: 'card' },
        { id: 'bill-now', text: 'The bill.', quality: 'partial', explanation: 'She will understand, but please makes the short line polite.', next: 'card' },
        { id: 'bill-free', text: 'I should not pay. The menu was confusing.', quality: 'wrong', explanation: 'A confusing menu is not a reason to leave without paying.', next: 'left' },
      ],
    },
    {
      id: 'card',
      speaker: 'character',
      audioKey: 'restaurant-b1-card',
      text: 'The bill is fourteen euros. Will you pay by card or in cash?',
      options: [
        { id: 'card-card', text: "I'll pay by card, please.", quality: 'correct', explanation: "I'll pay by card is complete. Please is enough.", next: 'paid' },
        { id: 'card-either', text: 'Card, if the machine is working.', quality: 'partial', explanation: 'Card is clear. If the machine is working adds a doubt she can answer.', next: 'paid' },
        { id: 'card-later', text: "I'll come back tomorrow and pay.", quality: 'wrong', explanation: 'The bill is for this meal. Tomorrow is not a way to pay now.', next: 'unclear' },
      ],
    },
  ],
};
