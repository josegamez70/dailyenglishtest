import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AZURE_TTS_OUTPUT_FORMAT, AZURE_VOICE_FEMALE, AZURE_VOICE_MALE } from '../azureSpeech.ts';
import {
  AZURE_NEURAL_FREE_PER_MINUTE,
  DAILY_SITUATION_AUDIO_CHUNK,
  DAILY_SITUATION_AUDIO_GAP_MS,
  assignDailyPlaces,
  chooseDailyPlace,
  dailyPlaceCards,
  dailySituationProblems,
  dailySituationPrompt,
  generateDailySituation,
  monthlyAzureEstimate,
  inferSituationGender,
  parseDailySituation,
  situationClips,
  situationGender,
  withPlacePhotos,
  dailyClipList,
  situationLineSsml,
  situationVoices,
  spokenCharacters,
} from '../dailySituation.ts';
import { pastAdventureLabel, pastDailyAdventures } from '../dailyArchive.ts';
import { adventureShape, dailyAdventureMonthlyEstimate, dailyAdventurePrompt, dailyLearnerName, parseDailyAdventure, placePlan } from '../dailyAdventure.ts';
import { exampleCards, scenarioFor, SITUATION_CARDS } from '../situations/catalog.ts';
import { situationQuiz } from '../situations/engine.ts';
import type { SituationTurn } from '../situations/engine.ts';

const DAY = '2026-12-11';

function option(id: string, text: string, quality: 'correct' | 'partial' | 'wrong', next: string) {
  return { id, text, quality, explanation: 'Say the useful detail, and stay polite.', next };
}

function node(id: string, text: string, nextCorrect: string) {
  return {
    id,
    text,
    options: [
      option(`${id}-clear`, 'Yes, I can do that.', 'correct', nextCorrect),
      option(`${id}-possible`, 'Maybe later.', 'partial', 'stopped'),
      option(`${id}-problem`, 'That is your problem.', 'wrong', 'stopped'),
    ],
  };
}

function sampleRaw() {
  return JSON.stringify({
    mission: 'Check in and ask for a quiet room.',
    character: { name: 'Marta Soler', role: 'Receptionist', gender: 'female' },
    vocabulary: [
      { word: 'booking', meaning: 'a reservation', example: 'I have a booking.' },
      { word: 'quiet', meaning: 'with little noise', example: 'A quiet room, please.' },
      { word: 'receipt', meaning: 'paper that shows the payment', example: 'May I keep the receipt?' },
      { word: 'bill', meaning: 'the amount to pay', example: 'The bill is ready.' },
    ],
    expressions: ['I have a booking.', 'Could I have a quiet room?'],
    endings: [
      { id: 'done', title: 'Checked in', missionAchieved: true, summary: 'You have the room and the receipt.' },
      { id: 'stopped', title: 'Not finished', missionAchieved: false, summary: 'The desk cannot continue.' },
    ],
    start: 'n1',
    nodes: [
      node('n1', 'Good morning. Do you have a booking?', 'n2'),
      node('n2', 'Would you like a quiet room?', 'n3'),
      node('n3', 'Shall I print the receipt?', 'n4'),
      node('n4', 'The bill is ready for you.', 'n5'),
      node('n5', 'Do you need another copy?', 'n6'),
      node('n6', 'Would you like to keep the receipt?', 'done'),
    ],
  });
}

test('a daily situation parses, avoids the examples, and builds a five-question quiz', async () => {
  const parsed = parseDailySituation(sampleRaw(), { day: DAY, level: 'B1', placeId: 'hotel', avoidMissions: [] });
  assert.ok(parsed.scenario);
  assert.equal(parsed.scenario?.character.gender, 'female');
  assert.equal(parsed.scenario?.scene.image, '/situations/hotel.jpg');
  assert.equal(parsed.scenario?.character.portrait, '/situations/hotel-female.jpg');
  assert.equal(parsed.scenario?.character.gender, 'female');
  assert.match(parsed.scenario?.scene.credit ?? '', /not a stock photo/);
  assert.match(parsed.scenario?.character.portraitCredit ?? '', /Marta Soler/);
  assert.match(parsed.scenario?.character.portraitCredit ?? '', /fictional character/);
  const turns: SituationTurn[] = [];
  let cursor = parsed.scenario?.start ?? '';
  while (turns.length < 8) {
    const step = parsed.scenario?.nodes.find((item) => item.id === cursor);
    const choice = step?.options.find((item) => item.quality === 'correct');
    if (!step || !choice) break;
    turns.push({ nodeId: step.id, optionId: choice.id, text: choice.text, quality: choice.quality, explanation: choice.explanation });
    cursor = choice.next;
  }
  const quiz = situationQuiz(parsed.scenario!, turns);
  assert.equal(quiz.length, 5);
  const reply = quiz.find((item) => item.id === 'reply:n1');
  assert.ok(reply);
  assert.equal(reply?.choices.filter((choice) => choice.correct).length, 1);
  assert.equal(new Set(reply?.choices.map((choice) => choice.text)).size, 3);
  const blocked = parseDailySituation(sampleRaw(), {
    day: DAY,
    level: 'B1',
    placeId: 'hotel',
    avoidMissions: ['Check in and ask for a quiet room.'],
  });
  assert.equal(blocked.scenario, null);
  assert.ok(blocked.scenario === null && blocked.problems.includes('repeat mission'));
  const place = chooseDailyPlace(DAY, 'B1', []);
  assert.ok(place);
  assert.equal(['bank', 'restaurant', 'airport'].includes(place?.id ?? ''), false);
  const generated = await generateDailySituation({
    level: 'B2',
    day: DAY,
    recentPlaces: [],
    avoidMissions: [],
    attempts: 1,
    complete: async () => sampleRaw(),
  });
  assert.equal(generated.ok, true);
  const voices = situationVoices('female');
  assert.equal(voices.interlocutor, AZURE_VOICE_FEMALE);
  assert.equal(voices.learner, AZURE_VOICE_MALE);
  const male = situationVoices('male');
  assert.equal(male.interlocutor, AZURE_VOICE_MALE);
  assert.equal(male.learner, AZURE_VOICE_FEMALE);
  const line = situationLineSsml('Hello there.', AZURE_VOICE_FEMALE);
  assert.match(line.ssml, /en-US-AvaMultilingualNeural/);
  assert.equal(AZURE_TTS_OUTPUT_FORMAT, 'audio-24khz-48kbitrate-mono-mp3');
  assert.equal(line.spokenCharacters, 'Hello there.'.length);
  const clips = situationClips(parsed.scenario!);
  assert.equal(clips.length, 24);
  assert.equal(clips[0]?.voice, AZURE_VOICE_FEMALE);
  assert.equal(clips[1]?.voice, AZURE_VOICE_MALE);
  const month = monthlyAzureEstimate(spokenCharacters(parsed.scenario!));
  assert.equal(month.situations, 93);
  assert.ok(month.characters < month.freeCharacters);
  assert.ok(DAILY_SITUATION_AUDIO_GAP_MS * AZURE_NEURAL_FREE_PER_MINUTE > 60_000);
  assert.match(dailySituationPrompt({
    level: 'C1',
    placeTitle: 'At the Hotel',
    placeMission: 'Check in.',
    avoidMissions: ['Ask about a class.'],
  }), /Do not set it in a bank/);
  const broken = dailySituationProblems({ ...parsed.scenario!, nodes: parsed.scenario!.nodes.slice(0, 2) }, {
    placeId: 'hotel',
    avoidMissions: [],
  });
  assert.ok(broken.includes('nodes'));
});

test('a stored visit uses the place photo and the portrait for the character gender', () => {
  assert.equal(inferSituationGender('Dr. Sarah Miller', 'General Practitioner'), 'female');
  assert.equal(inferSituationGender('James Porter', 'Mr'), 'male');
  assert.equal(inferSituationGender('Alex', ''), 'female');
  assert.equal(situationGender({ gender: 'male', name: 'Sarah' }), 'male');
  const shown = withPlacePhotos({
    id: 'daily-2026-12-11-b1',
    situationId: 'daily',
    title: "At the Doctor's",
    level: 'B1',
    mission: 'Explain a symptom.',
    character: { name: 'Dr. Sarah Miller', role: 'General Practitioner', gender: 'female' as const, portrait: '/situations/claire-bennett.jpg', portraitCredit: 'old' },
    scene: { image: '/situations/doctor.svg', alt: 'A doctor’s desk.', credit: 'old' },
    modes: { guided: true, writing: false, speaking: false },
    start: 'n1',
    nodes: [],
    endings: [],
    vocabulary: [],
    expressions: [],
  }, 'doctor');
  assert.equal(shown.scene.image, '/situations/doctor.jpg');
  assert.equal(shown.character.portrait, '/situations/doctor-female.jpg');
  assert.match(shown.character.portraitCredit, /fictional character/);
  const older = withPlacePhotos({ ...shown, character: { ...shown.character, gender: '' as unknown as 'female' } }, 'doctor');
  assert.equal(older.character.gender, 'female');
  assert.equal(older.character.portrait, '/situations/doctor-female.jpg');
});

test('the three daily levels use different places, and each level keeps its own 60-day list', () => {
  const taken: string[] = [];
  const today = (['B1', 'B2', 'C1'] as const).map((level) => {
    const place = chooseDailyPlace(DAY, level, [], taken);
    assert.ok(place);
    taken.push(place.id);
    return place.id;
  });
  assert.equal(new Set(today).size, 3);
  const all = dailyPlaceCards().map((card) => card.id);
  const only = all[0];
  const recent = all.filter((id) => id !== only);
  const first = chooseDailyPlace(DAY, 'B1', recent, []);
  assert.equal(first?.id, only);
  const second = chooseDailyPlace(DAY, 'B2', [], [only]);
  assert.ok(second);
  assert.notEqual(second?.id, only);
  const third = chooseDailyPlace(DAY, 'C1', recent, [only, second?.id ?? '']);
  assert.ok(third);
  assert.equal([only, second?.id].includes(third?.id ?? ''), false);
  const sameLevelNextDay = chooseDailyPlace('2026-12-12', 'B2', [], []);
  assert.ok(sameLevelNextDay);
  assert.equal(['bank', 'restaurant', 'airport'].includes(sameLevelNextDay?.id ?? ''), false);
});

test('examples keep every catalog card, with the playable three first', () => {
  const cards = exampleCards();
  assert.deepEqual(cards.map((card) => card.id), [
    'bank', 'restaurant', 'airport',
    'travel', 'doctor', 'hospital', 'hotel', 'pharmacy', 'interview', 'car', 'university', 'shopping',
  ]);
  assert.equal(cards.length, SITUATION_CARDS.length);
  for (const id of ['travel', 'doctor', 'hospital', 'hotel', 'pharmacy', 'interview', 'car', 'university', 'shopping']) {
    assert.equal(scenarioFor(id, 'B1')?.id, `${id}-b1`);
  }
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.match(page, /exampleCards\(\)/);
  assert.match(page, /Coming soon/);
  assert.deepEqual(dailyPlaceCards().map((card) => card.id), [
    'travel', 'doctor', 'hospital', 'hotel', 'pharmacy', 'interview', 'car', 'university', 'shopping',
  ]);
});

test('the daily situation job, page, and migration stay additive', () => {
  const schedule = readFileSync(new URL('../api/daily-situation-schedule.ts', import.meta.url), 'utf8');
  const background = readFileSync(new URL('../api/daily-situation-generate-background.ts', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/daily-situation.ts', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../dailySituationAudio.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  const client = readFileSync(new URL('../dailySituationClient.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261219_daily_situations.sql', import.meta.url), 'utf8');
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(schedule, /5 22,23 \* \* \*/);
  assert.match(schedule, /madridMidnightHour/);
  assert.match(schedule, /DEPLOY_PRIME_URL[\s\S]*DEPLOY_URL[\s\S]*URL/);
  assert.match(background, /attempts: 6/);
  assert.match(background, /loadDailyPlacePlan/);
  assert.match(background, /generateLessonJson|ensureDailySituation/);
  assert.match(background, /recordDailySituationAudio/);
  assert.match(background, /DAILY_SITUATION_AUDIO_CHUNK/);
  assert.match(background, /startDailySituationJob/);
  assert.equal(schedule.includes('synthesizeNeuralMp3'), false);
  assert.equal(api.includes('synthesizeNeuralMp3'), false);
  assert.equal(api.includes('recordDailySituationAudio'), false);
  assert.match(api, /await startDailySituationJob\(env, req\.url, level, rehearsalDay\)/);
  assert.ok(DAILY_SITUATION_AUDIO_CHUNK * DAILY_SITUATION_AUDIO_GAP_MS < 15 * 60 * 1000);
  assert.ok(DAILY_SITUATION_AUDIO_CHUNK * 3 * DAILY_SITUATION_AUDIO_GAP_MS < 15 * 60 * 1000);
  assert.match(audio, /synthesizeNeuralMp3/);
  assert.match(audio, /DAILY_SITUATION_AUDIO_GAP_MS/);
  assert.equal(audio.includes('AIza'), false);
  assert.equal(client.includes('AZURE_SPEECH_KEY'), false);
  assert.match(api, /ensureDailySituation/);
  assert.match(page, /Today's situation/);
  assert.match(page, /Guiado/);
  assert.match(page, /Aventura/);
  assert.match(page, /scoreDaily/);
  assert.match(page, /Examples/);
  assert.match(page, /<BackButton /);
  assert.match(sql, /create table if not exists public\.daily_situations/);
  assert.match(sql, /create table if not exists public\.daily_situation_attempts/);
  assert.match(sql, /daily-situations/);
  assert.match(sql, /for select to anon, authenticated/);
  assert.equal(/insert into public\.daily_situations/i.test(sql), false);
  assert.equal(sql.toLowerCase().includes('alter table public.test_results'), false);
  assert.match(toml, /\[functions\."daily-situation-generate-background"\]\n  timeout = 900/);
  assert.match(schedule, /CONTEXT/);
  assert.match(api, /isDailyRehearsalDay/);
  const store = readFileSync(new URL('../dailySituationStore.ts', import.meta.url), 'utf8');
  assert.match(store, /\.order\('madrid_day', \{ ascending: false \}\)/);
  assert.match(store, /scenario && adventure \? 'both'/);
  assert.match(store, /scenario: row\.source === 'generated' \? scenario : null/);
});

test('a daily adventure tree validates and stays inside the free Azure allowance', async () => {
  const learner = dailyLearnerName('2099-01-15', 'B1');
  const nodes: Record<string, unknown> = {};
  for (const node of adventureShape('B1')) {
    nodes[node.id] = {
      text: node.listening ? 'Please wait by the window with your appointment letter.' : `Can I help ${learner} with the ${node.id} step?`,
      options: node.options.map((_, index) => ({ text: index === 0 ? 'I need help with the letter.' : 'I think the letter can wait.', review: 'She still needs one detail.' })),
    };
  }
  assert.notEqual(adventureShape('B1').map((node) => node.id).join(), adventureShape('B2').map((node) => node.id).join());
  assert.notEqual(adventureShape('B2').map((node) => node.id).join(), adventureShape('C1').map((node) => node.id).join());
  const raw = JSON.stringify({
    format: 'adventure',
    briefing: 'Ask the receptionist for help with your visit.',
    character: { name: 'Maya Chen', role: 'Receptionist', gender: 'female' },
    objectives: [
      { id: 'clinic', text: 'Say why you came.', main: true },
      { id: 'name', text: 'Give your name.' },
      { id: 'seat', text: 'Wait where she says.' },
    ],
    vocabulary: [
      { word: 'appointment', meaning: 'a booked time', example: 'I have an appointment.' },
      { word: 'help', meaning: 'to assist someone', example: 'Can I help you?' },
      { word: 'window', meaning: 'the glass in the wall', example: 'Sit by the window.' },
      { word: 'letter', meaning: 'a written note', example: 'Here is the letter.' },
    ],
    expressions: ['Could you help me?'],
    listening: { prompt: 'Where should you wait?', choices: ['By the window', 'At the door', 'Outside'], answer: 'By the window' },
    complication: 'The desk has moved.',
    summaries: { done: 'You are on the list.', partial: 'One step is still open.', failed: 'The desk is still open if you give your name.' },
    nodes,
  });
  const parsed = parseDailyAdventure(raw, { day: '2099-01-15', level: 'B1', placeId: 'hotel' });
  assert.ok(parsed.adventure, parsed.adventure ? '' : parsed.problems.join(', '));
  if (!parsed.adventure) return;
  assert.deepEqual(parsed.adventure.objectives.map((item) => item.id), ['booking', 'room', 'key']);
  assert.deepEqual(placePlan('pharmacy').objectives.map((item) => item.id), ['symptom', 'medicine', 'counter']);
  assert.notDeepEqual(placePlan('pharmacy').objectives.map((item) => item.id), placePlan('car').objectives.map((item) => item.id));
  const prompt = dailyAdventurePrompt({
    level: 'B1',
    day: '2099-01-16',
    placeId: 'pharmacy',
    placeTitle: 'At the Pharmacy',
    placeMission: 'Ask for something for a cold.',
    avoidMissions: [],
  });
  assert.match(prompt, new RegExp(dailyLearnerName('2099-01-16', 'B1')));
  assert.match(prompt, /"id":"symptom"/);
  assert.match(prompt, /REPLACE/);
  assert.equal(prompt.includes('"id":"clinic"'), false);
  const blocked = JSON.parse(raw) as { nodes: Record<string, { options: { text: string }[] }> };
  const firstId = adventureShape('B1')[0].id;
  blocked.nodes[firstId].options[0].text = 'My name is [Your Name].';
  const rejected = parseDailyAdventure(JSON.stringify(blocked), { day: '2099-01-15', level: 'B1', placeId: 'hotel' });
  assert.equal(rejected.adventure, null);
  assert.ok(rejected.adventure === null && rejected.problems.includes('placeholder'));
  const clips = dailyClipList({ adventure: parsed.adventure });
  assert.equal(clips.length, adventureShape('B1').reduce((sum, node) => sum + 1 + node.options.length, 0));
  assert.equal(clips[0]?.voice, AZURE_VOICE_FEMALE);
  assert.equal(clips[1]?.voice, AZURE_VOICE_MALE);
  const month = dailyAdventureMonthlyEstimate(4000);
  assert.equal(month.withinFreeTier, true);
  assert.ok(month.characters < 500_000);
  const generated = await generateDailySituation({
    level: 'B1',
    day: '2099-01-15',
    recentPlaces: [],
    avoidMissions: [],
    attempts: 2,
    complete: async () => raw,
  });
  assert.equal(generated.ok && generated.format, 'both');
  if (generated.ok) assert.equal(generated.guidedFrom, 'path');
  const guided = parseDailySituation(sampleRaw(), { day: '2099-01-15', level: 'B1', placeId: 'hotel' });
  assert.ok(guided.scenario);
  const bothClips = dailyClipList({ scenario: guided.scenario, adventure: parsed.adventure });
  assert.equal(bothClips.length, 24 + clips.length);
  let call = 0;
  const both = await generateDailySituation({
    level: 'B1',
    day: '2099-01-15',
    recentPlaces: [],
    avoidMissions: [],
    attempts: 4,
    complete: async (prompt) => {
      call += 1;
      return prompt.includes('REPLACE') ? raw : sampleRaw();
    },
  });
  assert.equal(both.ok && both.format, 'both');
  assert.equal(call, 2);
  if (both.ok) {
    assert.equal(both.scenario?.situationId, 'daily');
    assert.equal(both.adventure?.situationId, both.placeId);
  }
  const assigned = assignDailyPlaces(DAY, { B1: [], B2: [], C1: [] });
  assert.ok(assigned);
  assert.equal(new Set(assigned ? [assigned.B1, assigned.B2, assigned.C1] : []).size, 3);
  assert.deepEqual(assignDailyPlaces(DAY, { B1: [], B2: [], C1: [] }), assigned);
  const first = dailyPlaceCards()[0];
  assert.equal(chooseDailyPlace(DAY, 'B1', [], [], () => 0)?.id, first.id);
  const other = chooseDailyPlace(DAY, 'B2', [], [first.id], () => 0);
  assert.notEqual(other?.id, first.id);
  const kept = pastDailyAdventures([
    { madrid_day: '2026-12-11', level: 'B1', payload: { format: 'linear', scenario: { title: 'Old' } } },
    { madrid_day: '2026-12-12', level: 'B1', payload: { format: 'adventure', placeId: 'pharmacy', adventure: parsed.adventure, clips: { a: 'https://example.test/a.mp3' } } },
    { madrid_day: DAY, level: 'C1', payload: { format: 'adventure', adventure: parsed.adventure } },
  ], '2026-12-13');
  assert.equal(kept.length, 2);
  assert.equal(kept[0]?.day, '2026-12-12');
  assert.equal(kept[1]?.day, '2026-12-11');
  assert.equal(pastAdventureLabel(kept[0]!), '12 Dec 2026 · At the Hotel · B1');
});
