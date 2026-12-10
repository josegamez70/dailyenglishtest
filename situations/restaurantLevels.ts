import type { SituationScenario } from './types.ts';

const modes = { guided: true, writing: false, speaking: false };

const lena = {
  name: 'Lena Brooks',
  role: 'Waiter',
  gender: 'female' as const,
  portrait: '/situations/lena-brooks.jpg',
  portraitCredit: 'Portrait of Lena Brooks generated for this prototype. She is a fictional character, not a real person.',
};

const restaurantScene = {
  image: '/situations/restaurant.jpg',
  alt: 'A restaurant dining room with set tables by a window.',
  credit: 'Original scene generated for this prototype. It is not a stock photo.',
};

/** B2: a quieter table, a cold starter sent back politely, and a bill that does not charge for it. */
export const RESTAURANT_B2: SituationScenario = {
  id: 'restaurant-b2',
  situationId: 'restaurant',
  title: 'At the Restaurant',
  level: 'B2',
  mission: 'Ask for a quieter table, have a cold starter replaced, and check that the bill does not charge you for it.',
  character: lena,
  scene: restaurantScene,
  modes,
  start: 'book',
  vocabulary: [
    { word: 'starter', meaning: 'the small dish that comes before the main course', example: 'The soup is the starter.' },
    { word: 'quietly', meaning: 'with little noise', example: 'Could we sit somewhere quietly?' },
    { word: 'replace', meaning: 'to take something away and bring another in its place', example: 'Could you replace the soup?' },
    { word: 'bill', meaning: 'the paper that says how much you must pay', example: 'Could you check the bill?' },
  ],
  expressions: [
    'Could we sit quietly, away from the kitchen?',
    "I'm afraid the soup is cold.",
    'Could you replace it with a hot one?',
    'Could you check that the starter is not on the bill?',
  ],
  endings: [
    {
      id: 'settled',
      title: 'The table and the bill are settled',
      missionAchieved: true,
      summary: 'You moved to a quieter table, the cold starter was replaced, and the bill does not charge for it. Mission achieved.',
    },
    {
      id: 'charged',
      title: 'The bill was not agreed',
      missionAchieved: false,
      summary: 'The meal was not closed fairly. A calmer check of the bill would have removed the starter.',
    },
    {
      id: 'left',
      title: 'You left the table',
      missionAchieved: false,
      summary: 'You left before the table or the starter was put right. The mission is not finished.',
    },
  ],
  nodes: [
    {
      id: 'book',
      speaker: 'character',
      audioKey: 'restaurant-b2-book',
      text: 'Good evening. Do you have a booking under a name?',
      options: [
        { id: 'book-hale', text: 'Yes. The booking is under Hale, for two, at half past seven.', quality: 'correct', explanation: 'You give the name, the number of people, and the time. That is enough to find the table.', next: 'quiet' },
        { id: 'book-forgot', text: 'We booked for this evening, but I have forgotten the name.', quality: 'partial', explanation: 'Honest, but she still needs a name or a time before she can seat you.', next: 'name' },
        { id: 'book-late', text: 'Just find us a table. We are already late.', quality: 'wrong', explanation: 'Just find us a table skips the booking. She may seat you, but not where you hoped.', next: 'soup' },
      ],
    },
    {
      id: 'name',
      speaker: 'character',
      audioKey: 'restaurant-b2-name',
      text: 'I can search. What name is on the booking, or what time was it for?',
      options: [
        { id: 'name-hale', text: 'Hale, at half past seven, please.', quality: 'correct', explanation: 'Name and time together let her find the booking.', next: 'quiet' },
        { id: 'name-time', text: 'It was about half past seven.', quality: 'partial', explanation: 'The time helps. The name would make the search faster.', next: 'quiet' },
        { id: 'name-refuse', text: 'I should not have to remember a name.', quality: 'wrong', explanation: 'She cannot invent the booking. Refusing the name ends the visit.', next: 'left' },
      ],
    },
    {
      id: 'quiet',
      speaker: 'character',
      audioKey: 'restaurant-b2-quiet',
      text: 'I have a table by the kitchen door, or one by the window. The window is quieter. Which would you prefer?',
      options: [
        { id: 'quiet-window', text: 'The window, please. Could we sit quietly, away from the kitchen?', quality: 'correct', explanation: 'You choose and repeat the reason. Quietly is the polite way to ask.', next: 'soup' },
        { id: 'quiet-fine', text: 'The window is fine.', quality: 'partial', explanation: 'She understands the choice. Saying quieter would explain why.', next: 'soup' },
        { id: 'quiet-stop', text: 'Anywhere. Stop asking and seat us.', quality: 'wrong', explanation: 'Stop asking is rude. She cannot guess which table you want.', next: 'left' },
      ],
    },
    {
      id: 'soup',
      speaker: 'character',
      audioKey: 'restaurant-b2-soup',
      text: 'Here is the tomato soup to start. Is everything all right with it?',
      options: [
        { id: 'soup-cold', text: "I'm afraid the soup is cold. Could you replace it, please?", quality: 'correct', explanation: "I'm afraid softens a complaint. Replace tells her what you want instead.", next: 'kitchen' },
        { id: 'soup-warm', text: 'It is not very warm.', quality: 'partial', explanation: 'She can guess the problem, but replace would be a clearer request.', next: 'kitchen' },
        { id: 'soup-rude', text: 'This is disgusting. Take it away.', quality: 'wrong', explanation: 'Disgusting attacks the kitchen. A cold soup is a problem you can name calmly.', next: 'left' },
      ],
    },
    {
      id: 'kitchen',
      speaker: 'character',
      audioKey: 'restaurant-b2-kitchen',
      text: 'I am sorry about that. I can replace the soup, or take it off the order. What would you like me to do?',
      options: [
        { id: 'kitchen-hot', text: 'Please replace it with a hot soup.', quality: 'correct', explanation: 'You choose the replacement and keep the starter in the meal.', next: 'main' },
        { id: 'kitchen-trouble', text: 'A hot one, if it is no trouble.', quality: 'partial', explanation: 'Polite, but if it is no trouble makes the request sound optional.', next: 'main' },
        { id: 'kitchen-leave', text: 'Forget the food. We are leaving.', quality: 'wrong', explanation: 'Leaving drops both the meal and the chance to correct the bill.', next: 'left' },
      ],
    },
    {
      id: 'main',
      speaker: 'character',
      audioKey: 'restaurant-b2-main',
      text: 'The new soup is on its way. Shall I hold the main courses until you have finished the starter?',
      options: [
        { id: 'main-hold', text: 'Yes, please hold the mains until we have finished the soup.', quality: 'correct', explanation: 'Hold the mains is a precise request. It keeps the courses in order.', next: 'bill' },
        { id: 'main-ready', text: 'You can bring the mains when they are ready.', quality: 'partial', explanation: 'Possible, but the soup may arrive with the mains.', next: 'bill' },
        { id: 'main-now', text: 'Bring everything now. We do not have all night.', quality: 'wrong', explanation: 'We do not have all night pressures her. The courses will clash.', next: 'charged' },
      ],
    },
    {
      id: 'bill',
      speaker: 'character',
      audioKey: 'restaurant-b2-bill',
      text: 'Here is the bill. I have taken the first soup off it. Would you like me to read the total?',
      options: [
        { id: 'bill-check', text: 'Yes, please. Could you check that the cold starter is not on the bill?', quality: 'correct', explanation: 'You ask her to confirm the correction, which is the last part of the mission.', next: 'settled' },
        { id: 'bill-if', text: 'The total is fine if the soup is off.', quality: 'partial', explanation: 'You state the condition. Asking her to read the line would be safer.', next: 'settled' },
        { id: 'bill-none', text: 'I am not paying for any of this.', quality: 'wrong', explanation: 'Refusing the whole bill ignores the meal you did have. The starter was the only problem.', next: 'charged' },
      ],
    },
  ],
};

const priya = {
  name: 'Priya Shah',
  role: 'Restaurant manager',
  gender: 'female' as const,
  portrait: '/situations/priya-shah.jpg',
  portraitCredit: 'Portrait of Priya Shah generated for this prototype. She is a fictional character, not a real person.',
};

/** C1: a wrong dish and a bill that charges for both, settled in writing without a scene. */
export const RESTAURANT_C1: SituationScenario = {
  id: 'restaurant-c1',
  situationId: 'restaurant',
  title: 'At the Restaurant',
  level: 'C1',
  mission: 'The chicken arrived instead of the fish, and the bill charges for both. Agree a corrected bill in writing, without accusing the staff.',
  character: priya,
  scene: restaurantScene,
  modes,
  start: 'manager',
  vocabulary: [
    { word: 'revised', meaning: 'changed to show the correct version', example: 'Could I have the revised bill?' },
    { word: 'gesture', meaning: 'something extra offered to put a problem right', example: 'Taking the dessert off is a gesture of goodwill.' },
    { word: 'acceptable', meaning: 'fair enough to agree to', example: 'That solution is acceptable.' },
    { word: 'in writing', meaning: 'on paper or in an email, not only spoken', example: 'Could I have the change in writing?' },
  ],
  expressions: [
    'I would like to sort this out calmly.',
    'I ordered the fish, and the chicken was served.',
    'I am not blaming you personally.',
    'Could the revised bill show that the chicken has been removed?',
  ],
  endings: [
    {
      id: 'adjusted',
      title: 'The bill was corrected',
      missionAchieved: true,
      summary: 'The wrong dish came off the bill, the fish was agreed, and you have a copy. Mission achieved.',
    },
    {
      id: 'later',
      title: 'Nothing was recorded',
      missionAchieved: false,
      summary: 'The evening ended without a written correction. The same dispute could appear on the next bill.',
    },
    {
      id: 'closed',
      title: 'The manager could not continue',
      missionAchieved: false,
      summary: 'The conversation stopped. A diplomatic account of the two dishes would have kept it open.',
    },
  ],
  nodes: [
    {
      id: 'manager',
      speaker: 'character',
      audioKey: 'restaurant-c1-manager',
      text: 'Good evening. I am the manager. I was told you wanted a word about the order. How can I help?',
      options: [
        { id: 'manager-calm', text: 'Thank you for coming over. The fish I ordered did not arrive, and I would like to sort the bill out calmly.', quality: 'correct', explanation: 'You name both problems and the tone. Sort the bill out is the aim, not a demand for a free meal.', next: 'plate' },
        { id: 'manager-problem', text: 'There is a problem with the food.', quality: 'partial', explanation: 'True, but she still needs to know which dish and what you want done.', next: 'which' },
        { id: 'manager-free', text: 'Your staff have ruined the evening. I expect this to be free.', quality: 'wrong', explanation: 'Ruined accuses the team before she has heard the facts. A free meal is not the fair correction.', next: 'tone' },
      ],
    },
    {
      id: 'which',
      speaker: 'character',
      audioKey: 'restaurant-c1-which',
      text: 'I am sorry it has not been clear. Which dish did you order, and which one was brought?',
      options: [
        { id: 'which-both', text: 'I ordered the grilled fish. The chicken arrived instead.', quality: 'correct', explanation: 'Ordered and arrived are the two facts she needs, in one calm pair.', next: 'plate' },
        { id: 'which-else', text: 'Not the fish. Something else came.', quality: 'partial', explanation: 'She knows the fish was wanted. The dish that arrived is still missing.', next: 'plate' },
        { id: 'which-menu', text: 'I should not have to explain your menu to you.', quality: 'wrong', explanation: 'She was not at the table. Refusing the details closes the correction.', next: 'closed' },
      ],
    },
    {
      id: 'tone',
      speaker: 'character',
      audioKey: 'restaurant-c1-tone',
      text: 'I do want to put this right. Could you tell me, calmly, what you ordered and what arrived?',
      options: [
        { id: 'tone-rest', text: 'Of course. I ordered the fish, and the chicken was served. I am not blaming you personally.', quality: 'correct', explanation: 'You drop the accusation and give the two facts. Not blaming you personally keeps the talk diplomatic.', next: 'plate' },
        { id: 'tone-short', text: 'The chicken came. I wanted fish.', quality: 'partial', explanation: 'The facts are there. The tone is still thin, but she can work with it.', next: 'plate' },
        { id: 'tone-none', text: 'I will not repeat myself. Take it off or I pay nothing.', quality: 'wrong', explanation: 'Or I pay nothing is an ultimatum. She cannot correct a bill she is not allowed to discuss.', next: 'closed' },
      ],
    },
    {
      id: 'plate',
      speaker: 'character',
      audioKey: 'restaurant-c1-plate',
      text: 'The bill shows both the fish and the chicken. You ordered only the fish. I can remove the chicken and have the fish sent out. Would that be acceptable?',
      options: [
        { id: 'plate-yes', text: 'Yes, that is acceptable. Please remove the chicken and send the fish I ordered.', quality: 'correct', explanation: 'Acceptable agrees the offer. You repeat both parts so nothing is left vague.', next: 'kitchen' },
        { id: 'plate-unsure', text: 'Remove the chicken. I am not sure I still want the fish.', quality: 'partial', explanation: 'The wrong charge is clear. Leaving the fish open means the bill is not finished.', next: 'kitchen' },
        { id: 'plate-free', text: 'Both should be free. That is the only offer I will accept.', quality: 'wrong', explanation: 'The only offer I will accept shuts the fair middle. You did not receive a free meal.', next: 'closed' },
      ],
    },
    {
      id: 'kitchen',
      speaker: 'character',
      audioKey: 'restaurant-c1-kitchen',
      text: 'The kitchen can send the fish in about fifteen minutes. I will also take a dessert off the bill as a gesture of goodwill. Does that help?',
      options: [
        { id: 'kitchen-wait', text: 'That is a fair gesture. I am happy to wait for the fish, and I appreciate the dessert being taken off.', quality: 'correct', explanation: 'You accept the wait and the gesture. Appreciate recognises the goodwill without demanding more.', next: 'wait' },
        { id: 'kitchen-fish', text: 'I can wait for the fish. The dessert is not necessary.', quality: 'partial', explanation: 'The fish is the real point. Declining the dessert is fine, and still polite.', next: 'wait' },
        { id: 'kitchen-insult', text: 'Fifteen minutes is an insult. Cancel the whole table.', quality: 'wrong', explanation: 'Insult rejects a reasonable wait. Cancelling the table loses the corrected bill.', next: 'closed' },
      ],
    },
    {
      id: 'wait',
      speaker: 'character',
      audioKey: 'restaurant-c1-wait',
      text: 'While we wait, I can print a revised bill that shows only the fish and the water, with no chicken. Shall I do that now?',
      options: [
        { id: 'wait-print', text: 'Yes, please. Could the revised bill show that the chicken has been removed?', quality: 'correct', explanation: 'Revised bill is the written record. You ask for the removal to be visible.', next: 'total' },
        { id: 'wait-help', text: 'A revised bill would help.', quality: 'partial', explanation: 'She will print it. Naming the chicken line would make the copy harder to dispute later.', next: 'total' },
        { id: 'wait-price', text: 'Do not print anything. I will tell you the price I am willing to pay.', quality: 'wrong', explanation: 'A price you invent is not the menu. She needs a bill both of you can read.', next: 'closed' },
      ],
    },
    {
      id: 'total',
      speaker: 'character',
      audioKey: 'restaurant-c1-total',
      text: 'The revised total is twenty-two euros, for the fish and the water. The chicken is not on it. May I take payment, or would you like a moment?',
      options: [
        { id: 'total-copy', text: 'Twenty-two euros is correct. I will pay that, and could I have a copy of this bill?', quality: 'correct', explanation: 'You confirm the figure and ask for the copy, which is the written end of the mission.', next: 'copy' },
        { id: 'total-if', text: 'I will pay the twenty-two if the chicken is gone.', quality: 'partial', explanation: 'The condition is fair. A copy would still protect you after you leave.', next: 'copy' },
        { id: 'total-ten', text: 'I am paying ten euros and nothing more.', quality: 'wrong', explanation: 'Ten euros does not match the revised bill you have just been shown.', next: 'closed' },
      ],
    },
    {
      id: 'copy',
      speaker: 'character',
      audioKey: 'restaurant-c1-copy',
      text: 'Here is your copy. I have noted the change on the account. Is there anything else I should record?',
      options: [
        { id: 'copy-note', text: 'Please note, in writing, that the fish was served in place of the chicken that was brought by mistake. Thank you for resolving it.', quality: 'correct', explanation: 'In writing records the swap. Thank you closes a diplomatic conversation.', next: 'adjusted' },
        { id: 'copy-enough', text: 'The copy is enough. Thank you.', quality: 'partial', explanation: 'The paper already shows the change. An extra sentence would only make the note fuller.', next: 'adjusted' },
        { id: 'copy-free', text: 'Note that the restaurant owes me a free meal next time.', quality: 'wrong', explanation: 'A free meal next time was not agreed. The note would promise something she did not offer.', next: 'later' },
      ],
    },
  ],
};
