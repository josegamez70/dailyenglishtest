import type { SituationLevel } from './types.ts';

export type GuidedLines = {
  placeId: string;
  level: SituationLevel;
  title: string;
  mission: string;
  name: string;
  role: string;
  portrait: string;
  image: string;
  alt: string;
  vocab: { word: string; meaning: string; example: string }[];
  nodes: { staff: string; correct: string; partial: string; wrong: string }[];
};

export type AdventureLines = {
  placeId: string;
  level: SituationLevel;
  title: string;
  briefing: string;
  name: string;
  role: string;
  portrait: string;
  image: string;
  alt: string;
  objectives: { id: string; text: string; main?: boolean }[];
  complication: string;
  listening: { prompt: string; choices: [string, string, string]; answer: string };
  vocab: GuidedLines['vocab'];
  expressions: string[];
  nodes: { staff: string; a: string; b: string }[];
};

const v = (word: string, meaning: string, example: string) => ({ word, meaning, example });
const t = (staff: string, correct: string, partial: string, wrong: string) => ({ staff, correct, partial, wrong });
const a = (staff: string, first: string, second: string) => ({ staff, a: first, b: second });

type Who = {
  placeId: string;
  title: string;
  name: string;
  role: string;
  portrait: string;
  image: string;
  alt: string;
};

function who(input: Who) {
  return input;
}

const hospital = who({ placeId: 'hospital', title: 'At the Hospital', name: 'Maya Chen', role: 'Receptionist', portrait: '/situations/hospital-female.jpg', image: '/situations/hospital.jpg', alt: 'A hospital reception desk.' });
const travel = who({ placeId: 'travel', title: 'At the Travel Agency', name: 'Elena Vargas', role: 'Travel agent', portrait: '/situations/travel-female.jpg', image: '/situations/travel.jpg', alt: 'A travel desk with a small map.' });
const doctor = who({ placeId: 'doctor', title: "At the Doctor's", name: 'Ana Costa', role: 'Doctor', portrait: '/situations/doctor-female.jpg', image: '/situations/doctor.jpg', alt: 'A doctor’s desk.' });
const hotel = who({ placeId: 'hotel', title: 'At the Hotel', name: 'Laura Bennett', role: 'Receptionist', portrait: '/situations/hotel-female.jpg', image: '/situations/hotel.jpg', alt: 'A hotel reception desk.' });
const pharmacy = who({ placeId: 'pharmacy', title: 'At the Pharmacy', name: 'Rosa Diaz', role: 'Pharmacist', portrait: '/situations/pharmacy-female.jpg', image: '/situations/pharmacy.jpg', alt: 'A pharmacy counter.' });
const interview = who({ placeId: 'interview', title: 'Job Interview', name: 'Hannah Cole', role: 'Interviewer', portrait: '/situations/interview-female.jpg', image: '/situations/interview.jpg', alt: 'Two chairs for an interview.' });
const car = who({ placeId: 'car', title: 'Renting a Car', name: 'Nora Ellis', role: 'Rental agent', portrait: '/situations/car-female.jpg', image: '/situations/car.jpg', alt: 'A car-rental counter.' });
const university = who({ placeId: 'university', title: 'At the University', name: 'Elena Ruiz', role: 'Student office adviser', portrait: '/situations/university-female.jpg', image: '/situations/university.jpg', alt: 'A university office.' });
const shopping = who({ placeId: 'shopping', title: 'Going Shopping', name: 'Mia Santos', role: 'Shop assistant', portrait: '/situations/shopping-female.jpg', image: '/situations/shopping.jpg', alt: 'A shop counter.' });
const bank = who({ placeId: 'bank', title: 'At the Bank', name: 'Helen Ward', role: 'Bank teller', portrait: '/situations/helen-ward.jpg', image: '/situations/bank-teller.jpg', alt: 'A bank counter with a teller window.' });
const restaurantB1 = who({ placeId: 'restaurant', title: 'At the Restaurant', name: 'Nina Costa', role: 'Waitress', portrait: '/situations/nina-costa.jpg', image: '/situations/restaurant.jpg', alt: 'A restaurant dining room with set tables by a window.' });
const restaurantB2 = who({ ...restaurantB1, name: 'Lena Brooks', role: 'Waiter', portrait: '/situations/lena-brooks.jpg' });
const restaurantC1 = who({ ...restaurantB1, name: 'Priya Shah', role: 'Restaurant manager', portrait: '/situations/priya-shah.jpg' });

function guided(base: Who, level: SituationLevel, mission: string, vocab: GuidedLines['vocab'], nodes: GuidedLines['nodes']): GuidedLines {
  return { ...base, level, mission, vocab, nodes };
}

function adventure(base: Who, level: SituationLevel, briefing: string, objectives: AdventureLines['objectives'], complication: string, listening: AdventureLines['listening'], vocab: GuidedLines['vocab'], expressions: string[], nodes: AdventureLines['nodes']): AdventureLines {
  return { ...base, level, briefing, objectives, complication, listening, vocab, expressions, nodes };
}

export const GUIDED_LINES: GuidedLines[] = [
  guided(hospital, 'B1', 'Say which clinic your appointment is for, give your name, and wait where she says.', [
    v('appointment', 'a time booked to see someone', 'I have an appointment at ten.'),
    v('clinic', 'a part of the hospital for one kind of visit', 'The clinic is oncology.'),
    v('letter', 'the paper that shows your booking', 'Here is the letter.'),
    v('nurse', 'the person who will call your name', 'A nurse will call you.'),
  ], [
    t('Good morning. Which clinic is your appointment for?', 'Oncology at ten, please.', 'I have an appointment this morning.', 'I need a doctor.'),
    t('What name is the appointment under?', 'The name is Anna Ruiz.', 'Ruiz.', 'You will know me when you see me.'),
    t('Do you have the appointment letter?', 'Yes. Here is the letter.', 'It is on my phone.', 'I left it at home.'),
    t('The oncology clinic has moved to the new wing. Can you walk there?', 'Yes. Where is the new wing?', 'I can walk. Which way is it?', 'I want to stay at this desk.'),
    t('Please wait by the blue chairs. A nurse will call your name.', 'I will wait by the blue chairs.', 'Which chairs do you mean?', 'I will wait outside.'),
    t('You are on the list. The nurse will call Anna Ruiz.', 'Thank you. I will wait for my name.', 'OK. I will sit down.', 'I am leaving now.'),
  ]),
  guided(hospital, 'B2', 'The clinic desk has moved. Confirm the appointment and where to wait.', [
    v('appointment', 'a time booked to see someone', 'I have an appointment at ten.'),
    v('clinic', 'a part of the hospital for one kind of visit', 'Which clinic is it?'),
    v('wing', 'one part of a large building', 'The clinic is in the new wing.'),
    v('reception', 'the front desk', 'I will go back to reception if I am lost.'),
  ], [
    t('Good morning. Do you have an appointment with us today?', 'Yes. Oncology at ten, under Anna Ruiz.', 'Yes, I have an appointment this morning.', 'I am just looking around the hospital.'),
    t('Could you tell me the clinic and the name on the letter?', 'The clinic is oncology, and the name is Anna Ruiz.', 'Oncology, I think.', 'I do not have those details with me.'),
    t('Thank you. The clinic desk has moved to the new wing this week.', 'Could you tell me how to get to the new wing?', 'So I should not wait here?', 'Then I will come back another day.'),
    t('Take the lift to floor two. Reception there will have the list.', 'Floor two, and I ask at reception. Thank you.', 'The lift, and then I ask someone.', 'I would rather wait at this desk.'),
    t('Please take a seat by the window upstairs. A nurse will call you.', 'I will sit by the window and wait for the nurse.', 'By the window. Is that on floor two?', 'I will stand in the corridor.'),
    t('You are on the oncology list. They will call Anna Ruiz.', 'Thank you. I have the clinic, the floor, and where to wait.', 'Thanks. I will go up now.', 'I am not sure this is my appointment.'),
  ]),
  guided(hospital, 'C1', 'The list is under another spelling. Confirm the clinic, the booking, and where to wait, without sounding abrupt.', [
    v('appointment', 'a time booked to see someone', 'The appointment is at ten.'),
    v('spelling', 'the letters of a name', 'Could you check the spelling?'),
    v('records', 'the hospital notes of a visit', 'It may be under the records.'),
    v('wing', 'one part of a large building', 'Oncology is in the new wing.'),
  ], [
    t('Good morning. I would need the name on the appointment before I can find you on this morning\'s list.', 'The appointment is for Anna Ruiz, oncology at ten.', 'It should be under Ruiz, for this morning.', 'You should already have me on the list.'),
    t('I am afraid the records show Ruiz with a different spelling. Could you confirm the letters?', 'It is R-U-I-Z, Anna, for the oncology clinic.', 'Anna Ruiz. I am not sure about the spelling on the letter.', 'The spelling should not matter.'),
    t('Thank you. That matches a booking in the new wing, not at this desk.', 'Could you tell me where in the new wing I should go, and where I should wait?', 'So the clinic has moved. Where do I go?', 'Then this desk has made a mistake.'),
    t('Take the lift to the second floor. The oncology reception will add the corrected spelling.', 'I will go to the second-floor reception and give them the spelling.', 'Second floor, and they have the list.', 'I would prefer you to change it here.'),
    t('Please wait by the window there. A nurse will call the name on the records.', 'I will wait by the window until the nurse calls me.', 'By the window. Will she use Anna Ruiz?', 'I will keep standing by the lift.'),
    t('You are on the list under the corrected spelling. Nothing about your care has been refused.', 'Thank you. I have the clinic, the spelling, and where to wait.', 'Thanks. I will go up and wait.', 'I still think this was handled poorly.'),
  ]),
  guided(travel, 'B1', 'Book a train to Valencia on Friday morning and check the time.', [
    v('train', 'a vehicle that runs on rails', 'I would like a train to Valencia.'),
    v('ticket', 'the paper or pass that lets you travel', 'Could I have a ticket?'),
    v('Friday', 'the day after Thursday', 'I want to go on Friday.'),
    v('platform', 'the place in the station where you catch the train', 'The train leaves from platform four.'),
  ], [
    t('Good morning. Where would you like to go?', 'A train to Valencia, please.', 'I need to travel on Friday.', 'Somewhere warm.'),
    t('Which day, and morning or afternoon?', 'Friday morning, please.', 'Friday.', 'Whenever is cheap.'),
    t('The Friday train leaves at nine. Shall I book one ticket?', 'Yes. One ticket at nine, please.', 'Yes, the morning train.', 'I will think about it outside.'),
    t('That train is now at half past nine. Is that all right?', 'Half past nine is fine.', 'Later than nine is OK.', 'No. I only want nine exactly.'),
    t('Your ticket is for Friday at half past nine. The platform is four.', 'Friday, half past nine, platform four. Thank you.', 'Platform four. What time was it?', 'I do not need the platform.'),
    t('Here is your ticket. Have a good trip to Valencia.', 'Thank you. I have the ticket.', 'Thanks. Goodbye.', 'This is the wrong city.'),
  ]),
  guided(travel, 'B2', 'The morning train is full. Choose another time and confirm the ticket.', [
    v('reservation', 'a saved booking', 'I would like a reservation for Friday.'),
    v('available', 'free to book', 'Is the later train available?'),
    v('ticket', 'the pass that lets you travel', 'Could I have the ticket by email?'),
    v('platform', 'where the train stops in the station', 'Which platform is it?'),
  ], [
    t('Good morning. How can I help you with your trip?', 'I would like a reservation for the Friday morning train to Valencia.', 'I need a train to Valencia.', 'I am only looking at the posters.'),
    t('Could you tell me the day and whether you prefer the morning?', 'Friday, and the morning if it is available.', 'Friday is the day I need.', 'I have not decided the day.'),
    t('I am afraid the nine o\'clock train is full. The half past ten is available.', 'The half past ten is fine. Could I book that ticket?', 'A later train is OK if I still arrive on Friday.', 'Then I do not want to travel.'),
    t('One ticket at half past ten. Would you like it on your phone as well?', 'Yes, the ticket on my phone, please.', 'A paper ticket is enough.', 'I will pick it up at the station with no name on it.'),
    t('It leaves from platform four. I have put that on the ticket.', 'Platform four, half past ten. Thank you.', 'Could you repeat the platform?', 'I never look at the platform.'),
    t('Your reservation is confirmed. Here are the details.', 'Thank you. I have the time, the platform, and the ticket.', 'Thanks. I will read it on the train.', 'I think you booked the wrong day.'),
  ]),
  guided(travel, 'C1', 'The fare can be changed only once. Ask what that means and confirm the booking.', [
    v('fare', 'the price of the journey', 'The fare can be changed once.'),
    v('reservation', 'a saved booking', 'Please hold the reservation.'),
    v('flexible', 'able to be changed', 'Is this fare flexible?'),
    v('itinerary', 'the plan of the trip', 'Could I have the itinerary in writing?'),
  ], [
    t('Good morning. If you tell me the route and the day, I can see what is still open.', 'I would like a Friday morning train to Valencia, and I need to know whether the fare is flexible.', 'A train to Valencia on Friday, if you have one.', 'Just show me the cheapest thing on the board.'),
    t('The morning departure is available. I am afraid this fare can be changed only once.', 'Could you clarify what happens if I need to move it after that one change?', 'So I can change it one time. Is that right?', 'Then the fare is useless to me.'),
    t('After one change, a further move would mean a new reservation at the price on that day.', 'I understand. Please make the reservation, and I will keep the one change for later.', 'All right. Book Friday, and I will try not to change it.', 'Book it, and I will argue about the rule later.'),
    t('I can put the itinerary on your phone: Friday, half past nine, platform four.', 'Yes. The itinerary on my phone, with the platform, would be perfect.', 'The phone is fine. I can read the time there.', 'I do not want anything in writing.'),
    t('Would you like me to note that the fare is not fully flexible?', 'Yes, please note that it can be changed only once.', 'A short note is useful.', 'No notes. I will remember.'),
    t('The reservation is held. Your itinerary shows the train, the platform, and the change rule.', 'Thank you. I have the itinerary and I understand the fare.', 'Thanks. I will check the phone on the way.', 'I still expect to change it as often as I like.'),
  ]),
  guided(doctor, 'B1', 'Describe a sore throat and ask what to do next.', [
    v('throat', 'the passage at the back of your mouth', 'My throat is sore.'),
    v('symptom', 'a sign that you are ill', 'A sore throat is my symptom.'),
    v('medicine', 'something you take when you are ill', 'Do I need medicine?'),
    v('rest', 'time spent not working so you can get better', 'She told me to rest.'),
  ], [
    t('Good morning. What brings you in today?', 'My throat is sore.', 'I do not feel well.', 'I am fine. I was walking past.'),
    t('How long has your throat been sore?', 'Since yesterday.', 'A short time.', 'I do not remember anything.'),
    t('A sore throat is a common symptom. Are you taking any medicine?', 'No, I am not taking any medicine.', 'Only a drink of water.', 'I take something, but I will not say what.'),
    t('I would like you to rest and drink water. Do you need a note for work?', 'Yes, a note for work, please. I will rest.', 'A note would help.', 'I do not need rest.'),
    t('The note says two days of rest. Come back if the symptom gets worse.', 'I will rest for two days and come back if it gets worse.', 'Two days. What if it gets worse?', 'I will go straight back to work.'),
    t('You can collect the note at the desk. Rest, and take care of that throat.', 'Thank you. I have the note and I know to rest.', 'Thanks. I will pick up the note.', 'I did not need this visit.'),
  ]),
  guided(doctor, 'B2', 'Explain how long the symptom has lasted and what you have already taken.', [
    v('symptom', 'a sign that you are ill', 'The symptom started on Monday.'),
    v('throat', 'the passage at the back of your mouth', 'My throat hurts when I swallow.'),
    v('medicine', 'something you take when you are ill', 'I took some medicine yesterday.'),
    v('appointment', 'a booked time with the doctor', 'I have an appointment this morning.'),
  ], [
    t('Good morning. You have an appointment. What symptom should we start with?', 'My throat has been sore since Monday.', 'My throat hurts.', 'I only came because my friend told me to.'),
    t('Have you taken any medicine for it?', 'I took some medicine yesterday, but the throat is still sore.', 'I took something from the cupboard.', 'I never take medicine.'),
    t('That medicine can help, but I would like to check your throat.', 'Of course. The symptom is worse when I swallow.', 'Yes, please check it.', 'I do not want to be examined.'),
    t('It looks irritated. I can give you a note and suggest rest, rather than more medicine today.', 'Rest is fine. Could I have the note for work?', 'A note would be useful.', 'I want a stronger medicine now.'),
    t('The appointment note covers today and tomorrow. Come back if you feel worse.', 'I will rest today and tomorrow, and come back if the symptom gets worse.', 'Today and tomorrow. I understand.', 'I will ignore the note.'),
    t('Take the note to reception. Rest, and do not start a new medicine unless we agree it.', 'Thank you. I will rest and I will not start a new medicine.', 'Thanks. I will hand in the note.', 'I am going to take whatever I have at home.'),
  ]),
  guided(doctor, 'C1', 'She suggests a test rather than a prescription. Ask what the test is for and when it is.', [
    v('symptom', 'a sign that you are ill', 'The symptom has lasted ten days.'),
    v('prescription', 'a doctor\'s note for medicine', 'I was expecting a prescription.'),
    v('sample', 'a small amount used for a test', 'She asked for a throat sample.'),
    v('results', 'what the test shows', 'The results come back on Friday.'),
  ], [
    t('Good morning. Before we talk about medicine, could you describe the symptom and how long it has lasted?', 'My throat has been sore for ten days, and that is the symptom that worries me.', 'A sore throat, for quite a few days.', 'I need a prescription. The details are not important.'),
    t('I am afraid I would not write a prescription yet. A throat sample would tell us more.', 'Could you explain what the sample would show, and when I would get the results?', 'A sample instead of medicine. When do I hear back?', 'Then this appointment is a waste of time.'),
    t('The sample checks for an infection. The results are usually back on Friday.', 'Friday is fine. Where do I go for the sample?', 'Friday. Do I stay here for the sample?', 'I will not wait until Friday.'),
    t('The nurse next door can take it now. You do not need a prescription for that.', 'I will see the nurse now, and I understand there is no prescription today.', 'The nurse next door. All right.', 'I still want you to write the prescription.'),
    t('Please tell reception you are waiting for Friday\'s results. Rest until then.', 'I will tell reception about the results and I will rest.', 'Reception, and then I rest. Is that right?', 'I am not going to mention the results.'),
    t('You are booked for the sample. We can talk about a prescription if the results say you need one.', 'Thank you. I know what the sample is for, and I will wait for the results.', 'Thanks. I will come back if you call.', 'I am going to another doctor for a prescription today.'),
  ]),
  guided(hotel, 'B1', 'Check in, ask about breakfast, and get the room key.', [
    v('reservation', 'a saved booking', 'I have a reservation for tonight.'),
    v('key', 'what opens your room', 'Here is your key.'),
    v('breakfast', 'the morning meal', 'Is breakfast included?'),
    v('floor', 'a level of the building', 'Your room is on floor three.'),
  ], [
    t('Good evening. Do you have a reservation?', 'Yes. The name is Sam Taylor.', 'Yes, for tonight.', 'I will decide later if I want a room.'),
    t('Sam Taylor, two nights. Could I see a card or a passport?', 'Here is my passport.', 'Here is my card.', 'I do not have any ID with me.'),
    t('Your room is three one two, on floor three. Here is the key.', 'Thank you. Is breakfast included?', 'Floor three. What about food in the morning?', 'I wanted a room on floor one.'),
    t('Breakfast is from seven to ten, in the room behind reception.', 'Seven to ten, behind reception. Thank you.', 'In the morning, near reception?', 'I never eat breakfast.'),
    t('The lift is on the left. Do you need help with your bag?', 'No, thank you. I have the key and I know the floor.', 'The lift on the left. I can manage the bag.', 'You should carry my bag.'),
    t('Enjoy your stay. Breakfast starts at seven.', 'Thank you. I will be there for breakfast.', 'Thanks. Good night.', 'I think the key is for the wrong room.'),
  ]),
  guided(hotel, 'B2', 'The quiet room is taken. Agree another room and check breakfast.', [
    v('reservation', 'a saved booking', 'The reservation is under Sam Taylor.'),
    v('available', 'free to use', 'Is another quiet room available?'),
    v('breakfast', 'the morning meal', 'What time is breakfast?'),
    v('key', 'what opens your room', 'Could I have two keys?'),
  ], [
    t('Good evening. Welcome. What name is the reservation under?', 'Sam Taylor, for two nights.', 'Taylor, arriving today.', 'I did not make a reservation.'),
    t('I am afraid the quiet room you booked is not available. I can offer a room on floor four.', 'Floor four is fine if it is quiet enough to sleep.', 'Another room is OK. Is it available now?', 'Then I refuse to stay.'),
    t('It is at the back, so it should be quiet. Breakfast is from seven until ten.', 'The back room is perfect. Could I have the key, and is breakfast included?', 'Seven until ten. And the key?', 'I do not care about breakfast or the key.'),
    t('Breakfast is included. Here are two keys for room four two zero.', 'Two keys, room four two zero. Thank you.', 'One key is enough, thank you.', 'I need four keys.'),
    t('The lift is on your left. Would you like a wake-up call?', 'No wake-up call. I will come down for breakfast at eight.', 'A call at eight would help.', 'Call me every hour.'),
    t('You are checked in. Breakfast is included, and the room is at the back.', 'Thank you. I have the keys and I know where breakfast is.', 'Thanks. I will find the lift.', 'This is not the hotel I booked.'),
  ]),
  guided(hotel, 'C1', 'The rate does not include breakfast. Ask for a clear total and a late checkout.', [
    v('rate', 'the price of the room', 'Does the rate include breakfast?'),
    v('checkout', 'the time you leave the hotel', 'Could I have a late checkout?'),
    v('invoice', 'a written bill', 'Could I have an invoice for the company?'),
    v('reservation', 'a saved booking', 'The reservation is under Sam Taylor.'),
  ], [
    t('Good evening. If you give me the name on the reservation, I can bring up the rate we are holding.', 'The reservation is under Sam Taylor. Could you confirm whether the rate includes breakfast?', 'Sam Taylor. I had a question about the price.', 'You should know who I am.'),
    t('I am afraid breakfast is not included. It is twelve euros, and the room rate is otherwise unchanged.', 'Could you add one breakfast to the rate and show me the total before I accept?', 'Twelve euros. Can you put it on the bill?', 'Then the website was dishonest, and I am leaving.'),
    t('The total for the room and one breakfast is one hundred and forty-two euros. I can put that on the invoice.', 'Yes, please. And could I request a late checkout, around one o\'clock?', 'The invoice with breakfast is fine. Is a later leave possible?', 'I will not pay for breakfast and I will leave at noon anyway.'),
    t('A one o\'clock checkout is possible tomorrow. I have noted it on the reservation.', 'Thank you. One o\'clock, with breakfast on the invoice.', 'One o\'clock is helpful.', 'I need to leave at four, and I expect that for free.'),
    t('Here are your keys. The invoice will be ready at checkout, with the breakfast listed.', 'I will check that the invoice shows the room, the breakfast, and the late checkout.', 'I will read the invoice tomorrow.', 'I do not want anything in writing.'),
    t('You are all set. Breakfast is seven to ten, and checkout is one o\'clock tomorrow.', 'Thank you. The rate, the breakfast, and the checkout are clear.', 'Thanks. I will be down for breakfast.', 'I still assume breakfast was free.'),
  ]),
  guided(pharmacy, 'B1', 'Ask for something for a cold that will not make you sleepy.', [
    v('cold', 'a common illness with a sore nose or throat', 'I have a cold.'),
    v('tablet', 'a small piece of medicine', 'One tablet at night.'),
    v('sleepy', 'wanting to sleep', 'Will this make me sleepy?'),
    v('counter', 'the desk where you pay', 'I will pay at the counter.'),
  ], [
    t('Hello. What do you need today?', 'Something for a cold, please.', 'I do not feel well.', 'I am only looking.'),
    t('Is it a cold in your nose, or a sore throat?', 'A cold. My nose is blocked.', 'My nose.', 'I will not describe it.'),
    t('This tablet helps a cold. It can make you sleepy.', 'I need one that will not make me sleepy. I have to work.', 'Is there one that is not sleepy?', 'Sleepy is fine. I do not work.'),
    t('This one does not make you sleepy. One tablet in the morning.', 'One tablet in the morning. I will take that.', 'The morning one, please.', 'I will take four tablets now.'),
    t('You can pay at this counter. Would you like a bag?', 'Yes, a bag, please. I will pay at the counter.', 'No bag. I will pay now.', 'I will pay tomorrow.'),
    t('Here you are. One tablet in the morning, and it should not make you sleepy.', 'Thank you. I have the right tablet for my cold.', 'Thanks. Goodbye.', 'This is not what I asked for.'),
  ]),
  guided(pharmacy, 'B2', 'The usual tablets are out. Choose another that does not make you sleepy.', [
    v('cold', 'a common illness with a sore nose or throat', 'I need something for a cold.'),
    v('tablet', 'a small piece of medicine', 'The usual tablet is out.'),
    v('drowsy', 'sleepy from medicine', 'I cannot take anything drowsy.'),
    v('counter', 'the desk where you pay', 'I will pay at the counter.'),
  ], [
    t('Hello. How can I help you?', 'I usually take the blue tablets for a cold, but I must not feel drowsy at work.', 'Something for a cold, please.', 'I want whatever is strongest.'),
    t('I am afraid the blue tablets are out. I have a white tablet that does not make you drowsy.', 'The white tablet is fine if it is for a cold and it is not drowsy.', 'A different tablet is OK.', 'Then I will go without.'),
    t('One tablet in the morning with food. Do you take any other medicine?', 'No other medicine. Morning with food is clear.', 'Only this, I think.', 'I take several things and I will not list them.'),
    t('Then this is suitable. I can print a short note for the box.', 'Yes, the note would help. I will read it at home.', 'A note is useful.', 'I do not read notes.'),
    t('Please pay at this counter. The note is in the bag.', 'I will pay at the counter and keep the note with the tablets.', 'The counter. Thank you.', 'Put it on a tab. I will pay next month.'),
    t('You are all set. Morning only, with food, and it should not make you drowsy.', 'Thank you. I have a tablet for the cold that is not drowsy.', 'Thanks. I will start tomorrow morning.', 'I will take it tonight as well, to be sure.'),
  ]),
  guided(pharmacy, 'C1', 'She asks about other medicine you take before she can recommend something for a cold.', [
    v('cold', 'a common illness with a sore nose or throat', 'This is for a cold, not an allergy.'),
    v('interaction', 'a problem when two medicines are taken together', 'I need to avoid an interaction.'),
    v('dose', 'how much medicine you take', 'What dose do you suggest?'),
    v('leaflet', 'the paper inside the box', 'I will read the leaflet.'),
  ], [
    t('Hello. Before I suggest anything, could you tell me what else you take, and whether this is a cold or an allergy?', 'It is a cold. I take one blood-pressure tablet in the morning, so I need to avoid an interaction.', 'A cold. I take something for blood pressure.', 'Just give me the strongest box. My other medicine is private.'),
    t('I am afraid the night tablet can interact with that. A daytime dose would be safer.', 'Could you confirm the daytime dose, and that it does not make an interaction with the morning tablet?', 'The daytime one, then. What amount?', 'I will take both and see what happens.'),
    t('One dose in the morning, after food, and not with the blood-pressure tablet at the same moment.', 'I will leave a gap between them. Could you write the dose on the leaflet?', 'Morning, after food. I can do that.', 'I do not want anything written down.'),
    t('I have marked the leaflet. Please pay at the counter when you are ready.', 'I will read the leaflet and pay at the counter.', 'The counter. Thank you.', 'I am not paying until I feel better.'),
    t('If the cold is not better in five days, ask a doctor rather than taking a second dose.', 'Five days, and then a doctor, not a second dose. I understand.', 'Five days. I will remember.', 'I will double the dose if I am busy.'),
    t('You have the leaflet with the dose. It is for a cold, and it avoids the interaction we talked about.', 'Thank you. The dose, the leaflet, and the interaction are clear.', 'Thanks. I will follow the leaflet.', 'I still plan to take it at night.'),
  ]),
  guided(interview, 'B1', 'Say which job you want and give one example of your experience.', [
    v('experience', 'work you have done before', 'I have experience in a shop.'),
    v('role', 'the job you are applying for', 'The role is shop assistant.'),
    v('customer', 'a person who buys something', 'I helped a customer every day.'),
    v('example', 'one story that shows what you can do', 'Can I give an example?'),
  ], [
    t('Good morning. Which role are you here for?', 'Shop assistant, please.', 'A job in the shop.', 'Any job. I do not mind.'),
    t('Tell me about your experience.', 'I worked in a shop for one year.', 'I have some experience.', 'I have no experience and I do not want to talk about it.'),
    t('Can you give an example of helping a customer?', 'A customer could not find a size, and I brought three shirts.', 'I help customers when they ask.', 'Customers should help themselves.'),
    t('That example is useful. Why do you want this role?', 'I like helping a customer find the right thing.', 'I need the work.', 'I only want the money, nothing else.'),
    t('We will call you on Friday. Is the number on your form correct?', 'Yes. The number on the form is correct.', 'I think so.', 'Do not call me.'),
    t('Thank you. I have your example and the number. We will be in touch.', 'Thank you. I hope to hear about the role.', 'Thanks. Goodbye.', 'I need the answer now.'),
  ]),
  guided(interview, 'B2', 'Explain why you left your last job, calmly, and give one example.', [
    v('experience', 'work you have done before', 'My experience is in a hotel.'),
    v('role', 'the job you are applying for', 'This role is receptionist.'),
    v('reference', 'a person who can describe your work', 'My manager can be a reference.'),
    v('notice', 'the time you must work after you resign', 'I can start after one week of notice.'),
  ], [
    t('Thanks for coming. What interests you about this role?', 'I have hotel experience, and this receptionist role uses the same skills.', 'I want to work at reception.', 'I applied to many roles. This was one of them.'),
    t('Why did you leave your last job?', 'The hotel closed the night desk. I would like a role with daytime hours.', 'I wanted a change.', 'My manager was terrible and I walked out.'),
    t('Could you give an example of a busy morning at reception?', 'A tour group arrived early, and I checked them in before breakfast.', 'Mornings were busy. I managed.', 'I do not like busy mornings.'),
    t('That is a clear example. When could you start, and can we call a reference?', 'I need one week of notice, and my manager is happy to be a reference.', 'After notice. Yes, you can call someone.', 'I can start tomorrow, and I have no reference.'),
    t('We will take the reference and write to you next week.', 'Thank you. I will wait for the letter about the role.', 'Next week is fine.', 'Call me tonight with a yes.'),
    t('Thank you for a calm and clear interview. We have your example and your notice period.', 'Thank you. I appreciated the chance to explain my experience.', 'Thanks. Goodbye.', 'So do I have the job?'),
  ]),
  guided(interview, 'C1', 'One question is more specific than the advert. Answer it and ask one clear question back.', [
    v('experience', 'work you have done before', 'My experience includes a difficult guest.'),
    v('remit', 'the area a job is responsible for', 'Is cash handling in the remit?'),
    v('example', 'one story that shows what you can do', 'May I give a specific example?'),
    v('notice', 'the time you must work after you resign', 'My notice is one month.'),
  ], [
    t('Thank you for coming. The advert was broad. Could you tell me which part of the role you have experience in?', 'Guest arrivals and complaints. May I give a specific example?', 'Front desk work, mostly arrivals.', 'I can do whatever you put in the remit.'),
    t('Please do. I am interested in a time when a guest was unhappy.', 'A guest was charged twice. I checked the bill, removed the extra charge, and wrote to him the same day.', 'There was a billing problem and I fixed it.', 'Guests are often wrong, so I do not spend long on them.'),
    t('That example is more useful than the advert. Cash handling is also in the remit. Is that a problem?', 'It is not a problem. Could you clarify how much cash the role actually holds?', 'I have done cash before. How much is it?', 'I will not touch cash.'),
    t('A small float, counted at the end of the shift. We would need you to start after your notice.', 'A counted float is fine. My notice is one month.', 'One month of notice, and the float is all right.', 'I can leave my job tomorrow if you insist.'),
    t('We will write with the remit in more detail. May we take a reference?', 'Yes. Please send the remit, and my manager can be the reference.', 'A reference is fine.', 'I would rather you did not check anything.'),
    t('Thank you. You answered the specific question, and you asked a fair one about the remit.', 'Thank you. I understand the remit better than I did from the advert.', 'Thanks for the conversation.', 'I still expect an offer before I leave the building.'),
  ]),
  guided(car, 'B1', 'Collect the booked car and ask about the insurance.', [
    v('booking', 'a saved reservation', 'I have a booking for today.'),
    v('insurance', 'cover if the car is damaged', 'Is insurance included?'),
    v('licence', 'the card that lets you drive', 'Here is my licence.'),
    v('key', 'what starts the car', 'Here are the keys.'),
  ], [
    t('Hello. Do you have a booking?', 'Yes. The name is Sam Taylor.', 'Yes, for a car today.', 'I want any car you have.'),
    t('Sam Taylor, a small car. May I see your licence?', 'Here is my licence.', 'Here is my passport.', 'I left my licence at home.'),
    t('The car is outside. Is the basic insurance enough for you?', 'What does the basic insurance cover?', 'Basic is fine, I think.', 'I do not want insurance.'),
    t('Basic insurance covers the other car, not our car. Full cover is ten euros a day.', 'I will take full cover, please.', 'Ten euros is OK.', 'I will risk it with no cover.'),
    t('Full cover is on the form. Here is the key for the blue car.', 'Thank you. I have the key and the insurance.', 'The blue car. Thank you.', 'I wanted a red car.'),
    t('Please be back by six on Friday. The key goes in this box.', 'Friday at six. I will return the key here.', 'Friday. I understand.', 'I might keep it until Sunday.'),
  ]),
  guided(car, 'B2', 'The booked car is a different model. Decide, and check the insurance.', [
    v('booking', 'a saved reservation', 'The booking was for a small car.'),
    v('insurance', 'cover if the car is damaged', 'Is full insurance extra?'),
    v('model', 'the kind of car', 'The model is larger than I booked.'),
    v('excess', 'the amount you pay if there is damage', 'What is the excess?'),
  ], [
    t('Hello. I have your booking. The small car is not here, but a larger model is ready.', 'Is the larger model the same price as my booking?', 'A different car might be OK.', 'Then cancel everything.'),
    t('The price is the same. Would you like to see the model?', 'Yes. And could you tell me about the insurance?', 'Yes, I will look at it.', 'No. I will wait for the small car all day.'),
    t('Basic insurance has an excess of eight hundred euros. Full cover removes that excess.', 'I would like full cover if it removes the excess.', 'Full cover sounds safer.', 'I never pay for insurance.'),
    t('Full cover is twelve euros a day. I can add it to the booking.', 'Please add it. I will take this model.', 'Add it, please.', 'Take it off. I changed my mind about the car as well.'),
    t('Here are the keys. The form shows the model and the insurance.', 'I will check the form before I drive.', 'The keys. Thank you.', 'I do not need to read the form.'),
    t('You are booked until Friday at six. Bring the keys back to this desk.', 'Friday at six, at this desk. Thank you.', 'Friday. I will remember.', 'I will leave the keys in the car.'),
  ]),
  guided(car, 'C1', 'The insurance excess is higher than you expected. Ask what it covers and decide.', [
    v('excess', 'the amount you pay if there is damage', 'The excess is higher than I expected.'),
    v('waiver', 'an extra payment that removes the excess', 'Does the waiver remove the excess?'),
    v('booking', 'a saved reservation', 'The booking was made online.'),
    v('liability', 'what you are responsible for if something goes wrong', 'I need the liability in writing.'),
  ], [
    t('Good morning. Your booking is on the screen. Before I release the keys, we should look at the excess.', 'I saw a lower excess online. Could you explain what this figure actually covers?', 'The excess looks high. What does it mean?', 'Just give me the keys. I will read it later.'),
    t('I am afraid the online figure was the excess with a waiver. Without it, the liability is twelve hundred euros.', 'Could you add the waiver, and confirm in writing that the liability then falls to zero?', 'Please add the waiver if it removes that amount.', 'I refuse to pay a waiver and I refuse the excess.'),
    t('The waiver is fourteen euros a day, and I can print the liability on the agreement.', 'Yes. Print it on the agreement, and I will take the car on that basis.', 'The agreement with the waiver is fine.', 'I will sign nothing.'),
    t('Here is the agreement. The booking now includes the waiver until Friday at six.', 'I will check the waiver line before I sign.', 'Friday at six. I see it.', 'I am changing the return time to Monday without asking.'),
    t('The keys are for the grey car in bay four. The agreement stays in the glove box.', 'Bay four, and the agreement stays in the car. Thank you.', 'Bay four. Thank you.', 'I will leave the agreement at the hotel.'),
    t('You are all set. The excess is waived, and the liability is the one printed on the agreement.', 'Thank you. The excess, the waiver, and the return time are clear.', 'Thanks. I will be back on Friday.', 'I still expect the online price with no waiver.'),
  ]),
  guided(university, 'B1', 'Ask about a class and the deadline for the form.', [
    v('course', 'a class you study', 'I want the marketing course.'),
    v('deadline', 'the last day you can do something', 'When is the deadline?'),
    v('form', 'a paper you must fill in', 'Here is the form.'),
    v('office', 'the room where you hand something in', 'Is this the right office?'),
  ], [
    t('Hello. Are you here about a course?', 'Yes. The marketing course, please.', 'Yes, a class.', 'I am lost.'),
    t('The marketing course is open. There is a form to fill in.', 'Where do I get the form?', 'I can fill in a form.', 'I do not want a form.'),
    t('The form is on the desk. The deadline is Friday.', 'I will hand in the form by Friday.', 'Friday. Is that the deadline?', 'Friday is too soon, so I will ignore it.'),
    t('Please write your name and the course on the form.', 'Sam Taylor, marketing course.', 'My name and the class.', 'I will leave the name blank.'),
    t('You can leave the form in this office. We close at four.', 'I will bring it to this office before four.', 'This office. Thank you.', 'I will post it next month.'),
    t('Good. Friday is the deadline, and this is the office.', 'Thank you. I know the course, the deadline, and the office.', 'Thanks. Goodbye.', 'I still do not know what to do.'),
  ]),
  guided(university, 'B2', 'The form deadline has moved. Confirm the new date and where to hand it in.', [
    v('course', 'a class you study', 'I am asking about the marketing course.'),
    v('deadline', 'the last day you can do something', 'Has the deadline changed?'),
    v('form', 'a paper you must fill in', 'I have the form here.'),
    v('extension', 'extra time before a deadline', 'Is an extension possible?'),
  ], [
    t('Hello. Which course are you asking about?', 'The marketing course. I have the form, but I heard the deadline moved.', 'Marketing. I am a bit late with the form.', 'I am not sure which course I want.'),
    t('Yes. The deadline is now next Monday, not this Friday.', 'Next Monday. Can I still hand the form in here?', 'Monday is better. Where do I leave it?', 'Then I will not apply.'),
    t('This office, before four o\'clock. An extension after Monday is not usual.', 'I will bring the form on Monday before four. I do not need an extension.', 'Monday, this office. I can do that.', 'I need an extension until June.'),
    t('Please check that the course name on the form matches the marketing class.', 'It says marketing. I will check the spelling before Monday.', 'I think the name is right.', 'The course name is their problem, not mine.'),
    t('If you email a photo of the form, we still need the paper copy by the deadline.', 'I will email a photo and bring the paper by the deadline.', 'The paper on Monday. I understand.', 'The photo should be enough forever.'),
    t('You are clear. Monday, this office, marketing course, no extension.', 'Thank you. I have the new deadline and the office.', 'Thanks. I will be here on Monday.', 'I will come on Friday anyway and argue.'),
  ]),
  guided(university, 'C1', 'The course is full. Ask about the waiting list and what you must send.', [
    v('course', 'a class you study', 'The course is full.'),
    v('waiting', 'a list of people hoping for a place', 'Can I join the waiting list?'),
    v('transcript', 'an official list of your grades', 'Do you need my transcript?'),
    v('deadline', 'the last day you can do something', 'The deadline for the list is Friday.'),
  ], [
    t('Hello. If this is about the marketing course, I should tell you it is full.', 'Could I join the waiting list, and what would you need from me?', 'Is there a waiting list?', 'Then open another class. I have already decided.'),
    t('The waiting list needs a short statement and your transcript. The deadline is Friday.', 'I can send the transcript today and the statement by the deadline.', 'The transcript and a statement. Friday.', 'I will not send a transcript.'),
    t('Please put the course name in the subject line, and say that you accept a place if one opens.', 'I will accept a place if one opens, and I will name the course in the subject.', 'I accept, if a place opens.', 'I want a guaranteed place, not a list.'),
    t('If a place opens, we write within two weeks. There is no fee to join the waiting list.', 'No fee, and I may hear within two weeks. That is fair.', 'Two weeks. I understand.', 'I expect a daily update.'),
    t('Send the transcript to this office, not to the teacher.', 'This office, not the teacher. I will do that before the deadline.', 'This office. Thank you.', 'I will hand it to the teacher in the corridor.'),
    t('You are on the waiting list once the transcript arrives. The course itself is still full.', 'Thank you. I know what to send, where, and by when.', 'Thanks. I will send it today.', 'I still consider myself enrolled.'),
  ]),
  guided(shopping, 'B1', 'Find a medium blue sweater and ask about returns.', [
    v('size', 'how big a piece of clothing is', 'I need a medium size.'),
    v('sweater', 'a warm top', 'I am looking for a blue sweater.'),
    v('return', 'to bring something back to the shop', 'Can I return it?'),
    v('receipt', 'the paper that shows what you paid', 'Keep the receipt.'),
  ], [
    t('Hello. What are you looking for?', 'A blue sweater, medium size, please.', 'A sweater.', 'I am just walking through.'),
    t('Medium blue is on this rail. Would you like to try it?', 'Yes, please. I will try the medium.', 'I will look at it.', 'No. Bring me a small.'),
    t('It suits you. Would you like to buy it?', 'Yes. Can I return it if it is wrong?', 'Yes. What if I change my mind?', 'I will wear it and decide next month.'),
    t('You can return it within fourteen days with the receipt.', 'I will keep the receipt. Fourteen days.', 'Fourteen days. OK.', 'I never keep a receipt.'),
    t('The card machine is at this counter. Do you need a bag?', 'Yes, a bag, please.', 'No bag. I will pay by card.', 'I will pay tomorrow.'),
    t('Here is your sweater and the receipt. You have fourteen days.', 'Thank you. I have the sweater, the receipt, and the return time.', 'Thanks. Goodbye.', 'I want to return it now, before I leave.'),
  ]),
  guided(shopping, 'B2', 'Medium is gone. Try a large or another colour, and check the return.', [
    v('size', 'how big a piece of clothing is', 'Medium is my usual size.'),
    v('sweater', 'a warm top', 'Do you have the sweater in large?'),
    v('return', 'to bring something back to the shop', 'What is the return policy?'),
    v('receipt', 'the paper that shows what you paid', 'I will need the receipt.'),
  ], [
    t('Hello. Can I help you find something?', 'I am looking for the blue sweater in a medium size.', 'The blue sweater, please.', 'I want a discount, not a sweater.'),
    t('I am afraid medium has gone. Large is on the rail, and there is a green medium.', 'I will try the large. If it is too big, can I return it?', 'Large might be OK.', 'Then you should have ordered more.'),
    t('Yes. A return is fourteen days with the receipt, even if you only tried the size at home.', 'Fourteen days with the receipt. I will take the large and keep the receipt.', 'The receipt. I understand.', 'I will take it with no receipt.'),
    t('The green medium is the same price, if you would rather keep your usual size.', 'I prefer the blue large. Please tell me if the return is the same for both.', 'The blue one. The return is the same, yes?', 'Give me both and I will pay for one.'),
    t('The return is the same. I will put the receipt in the bag.', 'Thank you. I can see the receipt.', 'The bag is fine.', 'Do not put a receipt in. It is a gift and also I might return it.'),
    t('You are all set. Large blue sweater, fourteen days, receipt in the bag.', 'Thank you. I know the size, the return, and where the receipt is.', 'Thanks. Goodbye.', 'I will wash it and then decide about the return.'),
  ]),
  guided(shopping, 'C1', 'The sale price has a no-return rule. Ask before you buy.', [
    v('sale', 'a period of lower prices', 'This sweater is in the sale.'),
    v('return', 'to bring something back to the shop', 'Can I return a sale item?'),
    v('exception', 'a case that does not follow the usual rule', 'Is there an exception if the size is wrong?'),
    v('receipt', 'the paper that shows what you paid', 'The receipt must show the sale price.'),
  ], [
    t('Hello. That rail is in the sale. Were you looking for a particular size?', 'A medium blue sweater. Before I try it, could you tell me whether a sale item can be returned?', 'Medium, in blue. What is the return rule?', 'I will try it and worry about the rules later.'),
    t('I am afraid sale items cannot be returned, unless there is a fault.', 'Is there an exception if the size is simply wrong for me?', 'So no return, even for the size?', 'That rule is unacceptable. Change it.'),
    t('There is no exception for size. If you are unsure, the full-price sweater can be returned within fourteen days.', 'Then I would rather pay the full price and keep the right to return it.', 'The full-price one, if I can return it.', 'I will buy the sale one and return it anyway.'),
    t('The full-price medium is on the other rail. The receipt will show that it is not a sale item.', 'Please let me check that the receipt does not say sale.', 'I will look at the receipt.', 'I do not need a receipt.'),
    t('It does not say sale. You have fourteen days, with this receipt.', 'Fourteen days, and the receipt is clear. I will take it.', 'Fourteen days. Thank you.', 'I am still taking the sale price with a return.'),
    t('You are all set. Full price, fourteen days, and the receipt shows it is not in the sale.', 'Thank you. I understood the sale rule before I chose.', 'Thanks. I will keep the receipt.', 'I expect to argue about a return if I change my mind tomorrow.'),
  ]),
];

export { ADVENTURE_LINES } from './exampleAdventures.ts';
