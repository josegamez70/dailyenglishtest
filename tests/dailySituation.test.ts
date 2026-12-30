import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AZURE_TTS_OUTPUT_FORMAT, AZURE_VOICE_FEMALE, AZURE_VOICE_MALE } from '../azureSpeech.ts';
import {
  AZURE_NEURAL_FREE_PER_MINUTE,
  DAILY_SITUATION_ATTEMPT_CAP,
  DAILY_SITUATION_AUDIO_CHUNK,
  DAILY_SITUATION_AUDIO_GAP_MS,
  DAILY_SITUATION_GENERATE_DEADLINE_MS,
  DAILY_SITUATION_PENDING_MS,
  archiveExampleLabel,
  archivedDailyExample,
  chooseDailyPlace,
  dailyPlaceCards,
  dailySituationAttemptsLeft,
  dailySituationCorrections,
  dailySituationEnsureAction,
  dailySituationKeptProblems,
  dailySituationDeployContext,
  dailySituationMayWrite,
  claimDailySituationAudioLock,
  dailySituationAudioLockFresh,
  dailySituationProblems,
  dailySituationPrompt,
  dailySituationRetryDue,
  generateDailySituation,
  monthlyAzureEstimate,
  inferSituationGender,
  isArchivedDailyDay,
  parseDailySituation,
  playableStoredScenario,
  situationClips,
  situationGender,
  sortArchivedDailyExamples,
  withPlacePhotos,
  situationLineSsml,
  situationVoices,
  spokenCharacters,
  vocabularyWordAppears,
  dailySituationScheduleShouldRun,
  madridSituationRetryHour,
} from '../dailySituation.ts';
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
      option(`${id}-clear`, `Yes, I can do that for ${id}.`, 'correct', nextCorrect),
      option(`${id}-possible`, `Maybe later for ${id}.`, 'partial', 'stopped'),
      option(`${id}-problem`, `That is your problem on ${id}.`, 'wrong', 'stopped'),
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
    assert.equal(scenarioFor(id, 'B1'), null);
  }
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.match(page, /SITUATION_CARDS/);
  assert.match(page, /categoryCards/);
  assert.equal(page.includes('Coming soon'), false);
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
  const store = readFileSync(new URL('../dailySituationStore.ts', import.meta.url), 'utf8');
  assert.match(schedule, /5 4,5,22,23 \* \* \*/);
  assert.match(schedule, /dailySituationScheduleShouldRun/);
  assert.match(schedule, /madridSituationRetryHour|06:05 in Madrid/);
  assert.match(schedule, /readEnvValue\(env, 'URL'\)[\s\S]*DEPLOY_PRIME_URL[\s\S]*DEPLOY_URL/);
  assert.match(background, /attempts: 3/);
  assert.match(background, /dailySituationMayWrite/);
  assert.match(background, /context\.deploy\?\.context/);
  assert.match(background, /x-forwarded-host/);
  assert.match(background, /claimAudioLock/);
  assert.match(background, /export default async \(req: Request, context/);
  assert.match(background, /generateLessonJson|ensureDailySituation/);
  assert.match(background, /recordDailySituationAudio/);
  assert.match(background, /DAILY_SITUATION_AUDIO_CHUNK/);
  assert.match(background, /startDailySituationJob/);
  assert.equal(schedule.includes('synthesizeNeuralMp3'), false);
  assert.equal(api.includes('synthesizeNeuralMp3'), false);
  assert.equal(api.includes('recordDailySituationAudio'), false);
  assert.match(api, /await startDailySituationJob\(env, req\.url, level, deployContext\)/);
  assert.ok(DAILY_SITUATION_AUDIO_CHUNK * DAILY_SITUATION_AUDIO_GAP_MS < 15 * 60 * 1000);
  assert.ok(DAILY_SITUATION_AUDIO_CHUNK * 3 * DAILY_SITUATION_AUDIO_GAP_MS < 15 * 60 * 1000);
  assert.match(audio, /synthesizeNeuralMp3/);
  assert.match(audio, /DAILY_SITUATION_AUDIO_GAP_MS/);
  assert.equal(audio.includes('AIza'), false);
  assert.equal(client.includes('AZURE_SPEECH_KEY'), false);
  assert.match(api, /ensureDailySituation/);
  assert.match(api, /dailySituationMayWrite/);
  assert.match(api, /context\.deploy\?\.context/);
  assert.match(api, /readDailySituation/);
  assert.match(schedule, /context\.deploy\?\.context/);
  assert.match(schedule, /https:\/\/dailyenglishtest\.es/);
  assert.match(store, /dailySituationEnsureAction/);
  assert.match(store, /eq\('source', 'skipped'\)/);
  assert.match(store, /payload->>runId/);
  assert.match(store, /dailySituationRetryDue/);
  assert.ok(DAILY_SITUATION_PENDING_MS > DAILY_SITUATION_GENERATE_DEADLINE_MS);
  assert.match(page, /Today's situation/);
  assert.match(page, /Examples/);
  assert.match(page, /TRAINING/);
  const player = readFileSync(new URL('../components/SituationAdventure.tsx', import.meta.url), 'utf8');
  assert.match(player, /<BackButton /);
  assert.match(sql, /create table if not exists public\.daily_situations/);
  assert.match(sql, /create table if not exists public\.daily_situation_attempts/);
  assert.match(sql, /daily-situations/);
  assert.match(sql, /for select to anon, authenticated/);
  assert.equal(/insert into public\.daily_situations/i.test(sql), false);
  assert.equal(sql.toLowerCase().includes('alter table public.test_results'), false);
  assert.match(toml, /\[functions\."daily-situation-generate-background"\]\n  timeout = 900/);
});

test('past generated daily situations become labelled examples, and skipped or today stay out', () => {
  assert.equal(isArchivedDailyDay('2026-12-23', '2026-12-24'), true);
  assert.equal(isArchivedDailyDay('2026-12-24', '2026-12-24'), false);
  assert.equal(isArchivedDailyDay('2026-12-25', '2026-12-24'), false);
  assert.equal(archiveExampleLabel("At the Doctor's", 'B1', '2026-12-11'), "At the Doctor's · B1 · 11 Dec 2026");
  const parsed = parseDailySituation(sampleRaw(), { day: DAY, level: 'B1', placeId: 'hotel', avoidMissions: [] });
  assert.ok(parsed.scenario);
  const payload = {
    placeId: 'hotel',
    scenario: parsed.scenario,
    clips: { n1: 'https://example.test/n1.mp3' },
  };
  const archived = archivedDailyExample({
    day: DAY,
    level: 'B1',
    source: 'generated',
    payload,
    today: '2026-12-24',
  });
  assert.ok(archived);
  assert.equal(archived?.label, 'At the Hotel · B1 · 11 Dec 2026');
  assert.equal(archived?.dateLabel, '11 Dec 2026');
  assert.equal(archived?.scenario.situationId, 'archive');
  assert.equal(archived?.scenario.clips?.n1, 'https://example.test/n1.mp3');
  assert.equal(archivedDailyExample({ day: DAY, level: 'B1', source: 'skipped', payload, today: '2026-12-24' }), null);
  assert.equal(archivedDailyExample({ day: '2026-12-24', level: 'B1', source: 'generated', payload, today: '2026-12-24' }), null);
  const ordered = sortArchivedDailyExamples([
    { day: '2026-12-11', level: 'C1' as const },
    { day: '2026-12-12', level: 'B2' as const },
    { day: '2026-12-12', level: 'B1' as const },
  ]);
  assert.deepEqual(ordered.map((item) => `${item.day}-${item.level}`), ['2026-12-12-B1', '2026-12-12-B2', '2026-12-11-C1']);
});

test('an older stored daily situation without audio keys or gender is still playable', () => {
  const older = playableStoredScenario({
    title: "At the Doctor's",
    mission: 'Explain a symptom.',
    character: { name: 'Dr. Sarah Miller', role: 'General Practitioner', portrait: '/situations/claire-bennett.jpg' },
    scene: { image: '/situations/doctor.svg', alt: 'A doctor’s desk.' },
    start: 'n1',
    nodes: [
      {
        id: 'n1',
        text: 'Good morning. What seems to be the problem?',
        options: [
          { id: 'a', text: 'I have a headache.', quality: 'correct', next: 'done' },
          { id: 'b', text: 'I am fine.', quality: 'partial', explanation: 'Say the symptom.', next: 'stopped' },
          { id: 'c', text: 'That is your job.', quality: 'wrong', explanation: 'Stay polite.', next: 'stopped' },
        ],
      },
    ],
    endings: [
      { id: 'done', title: 'Helped', missionAchieved: true, summary: 'The doctor has the symptom.' },
      { id: 'stopped', title: 'Stopped', missionAchieved: false, summary: 'The visit stopped.' },
    ],
  }, { day: DAY, level: 'B1', placeId: 'doctor' });
  assert.ok(older);
  assert.equal(older?.situationId, 'archive');
  assert.equal(older?.nodes[0]?.audioKey, 'n1');
  assert.equal(older?.character.gender, 'female');
  assert.equal(older?.scene.image, '/situations/doctor.jpg');
  assert.equal(older?.character.portrait, '/situations/doctor-female.jpg');
});

test('a retry prompt names the validation errors to fix, and keeps past missions separate', async () => {
  assert.deepEqual(dailySituationCorrections(['word Prerequisite', 'word booking', 'questions']), [
    'Include these exact words literally in the dialogue lines: Prerequisite, booking.',
    'Make at least three character lines questions.',
  ]);
  assert.match(dailySituationCorrections(['nodes'])[0] ?? '', /exactly 6 nodes/);
  assert.match(dailySituationCorrections(['n2 qualities'])[0] ?? '', /n2/);
  const retryPrompt = dailySituationPrompt({
    level: 'C1',
    placeTitle: 'At the University',
    placeMission: 'Ask about a course.',
    avoidMissions: ['Ask about a class.'],
    corrections: dailySituationCorrections(['word Prerequisite']),
  });
  assert.match(retryPrompt, /Your previous script failed validation/);
  assert.match(retryPrompt, /Include these exact words literally in the dialogue lines: Prerequisite/);
  assert.match(retryPrompt, /Do not repeat these missions:\n- Ask about a class/);
  assert.equal(retryPrompt.includes('- word Prerequisite'), false);
  const firstPrompt = dailySituationPrompt({
    level: 'C1',
    placeTitle: 'At the University',
    placeMission: 'Ask about a course.',
    avoidMissions: ['Ask about a class.'],
  });
  assert.equal(firstPrompt.includes('failed validation'), false);

  const missing = JSON.parse(sampleRaw()) as {
    vocabulary: { word: string; meaning: string; example: string }[];
  };
  missing.vocabulary[0] = { word: 'Prerequisite', meaning: 'something needed first', example: 'Check the prerequisite.' };
  const prompts: string[] = [];
  let calls = 0;
  const generated = await generateDailySituation({
    level: 'C1',
    day: DAY,
    recentPlaces: [],
    avoidMissions: ['Ask about a class.'],
    attempts: 2,
    complete: async (prompt) => {
      prompts.push(prompt);
      calls += 1;
      return calls === 1 ? JSON.stringify(missing) : sampleRaw();
    },
  });
  assert.equal(generated.ok, true);
  assert.equal(prompts.length, 2);
  assert.equal(prompts[0]?.includes('failed validation'), false);
  assert.match(prompts[1] ?? '', /Your previous script failed validation/);
  assert.match(prompts[1] ?? '', /Include these exact words literally in the dialogue lines: Prerequisite/);
  assert.match(prompts[1] ?? '', /Do not repeat these missions:\n- Ask about a class/);
  assert.equal((prompts[1] ?? '').includes('- word Prerequisite'), false);
  assert.equal((prompts[1] ?? '').includes('- Prerequisite'), false);
});

test('vocabulary checks accept case and a simple plural, and still require the word', () => {
  assert.equal(vocabularyWordAppears('Please list the prerequisites.', 'Prerequisite'), true);
  assert.equal(vocabularyWordAppears('The PREREQUISITE is a form.', 'prerequisite'), true);
  assert.equal(vocabularyWordAppears('Bring the booking.', 'booking'), true);
  assert.equal(vocabularyWordAppears('Bring the receipt.', 'Prerequisite'), false);
  assert.equal(vocabularyWordAppears('This is new.', 'news'), false);
  assert.equal(vocabularyWordAppears('The news is late.', 'news'), true);
  assert.equal(vocabularyWordAppears('They booked the room.', 'book'), true);
  assert.deepEqual(dailySituationKeptProblems([
    'nodes', 'endings', 'questions', 'path', 'quiz', 'start', 'meanings', 'unreachable',
    'word Prerequisite', 'word booking',
  ]).filter((item) => item.startsWith('word ')), ['word Prerequisite', 'word booking']);
  assert.match(dailySituationCorrections([
    'nodes', 'endings', 'questions', 'path', 'quiz', 'start', 'meanings', 'unreachable',
    'word Prerequisite', 'word booking',
  ])[0] ?? '', /Prerequisite, booking/);
  const parsed = parseDailySituation(sampleRaw(), { day: DAY, level: 'B1', placeId: 'hotel', avoidMissions: [] });
  assert.ok(parsed.scenario);
  const plural = {
    ...parsed.scenario!,
    vocabulary: parsed.scenario!.vocabulary.map((item, index) => index === 0 ? { ...item, word: 'booking' } : item),
    nodes: parsed.scenario!.nodes.map((node, index) => index === 0 ? { ...node, text: 'Good morning. Do you have any bookings?' } : node),
  };
  assert.equal(dailySituationProblems(plural, { placeId: 'hotel', avoidMissions: [] }).includes('word booking'), false);
});

test('a same-day retry keeps a generated visit and only retries a skipped one', () => {
  const now = Date.parse('2026-12-30T10:00:00Z');
  assert.equal(dailySituationEnsureAction({ source: 'generated', retryAt: '2026-12-30T00:10:00Z', now }), 'keep');
  assert.equal(dailySituationEnsureAction({
    source: 'generated',
    retryAt: '2026-12-30T00:10:00Z',
    now,
  }), 'keep');
  assert.equal(dailySituationEnsureAction({
    source: 'skipped',
    retryAt: '2026-12-30T09:50:00Z',
    now,
  }), 'keep');
  assert.equal(dailySituationEnsureAction({
    source: 'skipped',
    retryAt: '2026-12-30T09:20:00Z',
    now,
  }), 'retry-skipped');
  assert.equal(dailySituationEnsureAction({
    source: 'skipped',
    retryAt: '2026-12-30T09:58:00Z',
    now,
  }), 'keep');
  assert.equal(dailySituationEnsureAction({
    source: 'skipped',
    retryAt: '2026-12-30T09:20:00Z',
    attemptCount: DAILY_SITUATION_ATTEMPT_CAP,
    now,
  }), 'keep');
  assert.equal(dailySituationAttemptsLeft(7, 3), 2);
  assert.equal(dailySituationAttemptsLeft(9, 3), 0);
  assert.equal(dailySituationEnsureAction({ source: null, now }), 'generate');
  assert.equal(dailySituationEnsureAction({ source: 'pending', now }), 'generate');
  assert.equal(dailySituationRetryDue('2026-12-30T09:50:00Z', now), false);
  assert.equal(dailySituationRetryDue('2026-12-30T09:20:00Z', now), true);
  assert.equal(madridSituationRetryHour(new Date('2026-12-30T05:05:00Z')), true);
  assert.equal(madridSituationRetryHour(new Date('2026-07-30T04:05:00Z')), true);
  assert.equal(dailySituationScheduleShouldRun(new Date('2026-12-30T23:05:00Z')), true);
  assert.equal(dailySituationScheduleShouldRun(new Date('2026-12-30T05:05:00Z')), true);
  assert.equal(dailySituationScheduleShouldRun(new Date('2026-12-30T12:05:00Z')), false);
  const store = readFileSync(new URL('../dailySituationStore.ts', import.meta.url), 'utf8');
  const schedule = readFileSync(new URL('../api/daily-situation-schedule.ts', import.meta.url), 'utf8');
  assert.match(store, /if \(action === 'keep' && saved\) return/);
  assert.match(store, /\.eq\('source', 'skipped'\)/);
  assert.match(store, /saveOwned/);
  assert.match(store, /priorProblems: claimed.priorProblems/);
  assert.match(store, /claimAudioLock/);
  assert.equal(store.includes('retrySkipped'), false);
  assert.match(schedule, /Netlify scheduled functions/);
  assert.equal(dailySituationDeployContext({ handlerContext: 'production' }), 'production');
  assert.equal(dailySituationDeployContext({ bakedContext: 'production' }), 'production');
  assert.equal(dailySituationDeployContext({ handlerContext: 'deploy-preview', bakedContext: 'production' }), 'deploy-preview');
  assert.equal(dailySituationDeployContext({}), '');
  const runtimeEnv = { URL: 'https://dailyenglishtest.es' };
  assert.equal('CONTEXT' in runtimeEnv, false);
  assert.equal(dailySituationMayWrite({
    deployContext: dailySituationDeployContext({ handlerContext: 'production' }),
    URL: runtimeEnv.URL,
  }), true);
  assert.equal(dailySituationMayWrite({
    deployContext: dailySituationDeployContext({ bakedContext: 'production' }),
    URL: runtimeEnv.URL,
  }, 'https://dailyenglishtest.es/api/daily-situation'), true);
  assert.equal(dailySituationMayWrite({
    deployContext: 'production',
    URL: runtimeEnv.URL,
  }, 'https://www.dailyenglishtest.es/situations'), true);
  assert.equal(dailySituationMayWrite({
    deployContext: 'production',
    URL: runtimeEnv.URL,
  }, 'https://6b34c54c83969cddd5d4a8f8--dailyenglishtest.netlify.app/.netlify/functions/daily-situation'), false);
  assert.equal(dailySituationMayWrite({
    deployContext: 'production',
    URL: runtimeEnv.URL,
  }, 'https://cursor-daily-situation-retry-af54--dailyenglishtest.netlify.app/'), false);
  assert.equal(dailySituationMayWrite({
    deployContext: 'production',
    URL: runtimeEnv.URL,
  }, 'https://dailyenglishtest.netlify.app/'), false);
  assert.equal(dailySituationMayWrite({ deployContext: 'deploy-preview', URL: runtimeEnv.URL }), false);
  assert.equal(dailySituationMayWrite({ deployContext: 'branch-deploy', URL: runtimeEnv.URL }), false);
  assert.equal(dailySituationMayWrite({ URL: runtimeEnv.URL }, 'https://dailyenglishtest.es/'), false);
  assert.equal(dailySituationMayWrite({}), false);
  assert.match(store, /payload->>audioRunId/);
  assert.match(store, /payload->>audioStartedAt\.is\.null/);
  assert.match(store, /\.select\('madrid_day'\)/);
});

test('only one concurrent audio lock claim succeeds', async () => {
  const now = Date.parse('2026-12-30T10:00:00Z');
  const state = { audioStartedAt: null as string | null };
  let queue = Promise.resolve();
  const claim = () => {
    const run = queue.then(() => claimDailySituationAudioLock(state, now));
    queue = run.then(() => undefined, () => undefined);
    return run;
  };
  const results = await Promise.all([claim(), claim(), claim()]);
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(dailySituationAudioLockFresh(state.audioStartedAt, now), true);
  const store = readFileSync(new URL('../dailySituationStore.ts', import.meta.url), 'utf8');
  assert.match(store, /\.or\(`payload->>audioStartedAt\.is\.null,payload->>audioStartedAt\.lt\.\$\{audioLockExpiredBefore\(now\)\}`\)/);
  assert.match(store, /\.select\('madrid_day'\)/);
  assert.match(store, /payload.audioRunId !== situation.audioRunId/);
});

test('a later run starts with the previous validation corrections', async () => {
  const prompts: string[] = [];
  const generated = await generateDailySituation({
    level: 'C1',
    day: DAY,
    recentPlaces: [],
    avoidMissions: ['Ask about a class.'],
    attempts: 1,
    priorProblems: ['word Prerequisite', 'questions'],
    complete: async (prompt) => {
      prompts.push(prompt);
      return sampleRaw();
    },
  });
  assert.equal(generated.ok, true);
  assert.match(prompts[0] ?? '', /Your previous script failed validation/);
  assert.match(prompts[0] ?? '', /Include these exact words literally in the dialogue lines: Prerequisite/);
  assert.match(prompts[0] ?? '', /Make at least three character lines questions/);
});

test('archive loading still ignores skipped and today rows after the retry change', () => {
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/daily-situation.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../dailySituationStore.ts', import.meta.url), 'utf8');
  const client = readFileSync(new URL('../dailySituationClient.ts', import.meta.url), 'utf8');
  assert.match(page, /loadArchivedDailyExamples/);
  assert.match(page, /mergeSituationBank/);
  assert.match(page, /session.source === 'daily'/);
  assert.equal(page.includes('situation-option-group'), false);
  assert.match(page, /Past daily situations join/);
  assert.equal(page.includes("scenario.situationId === 'daily' && turns.length > 0"), false);
  assert.match(api, /action === 'archive'/);
  assert.match(api, /listArchivedDailySituations/);
  assert.match(api, /readArchivedDailySituation/);
  assert.equal(api.slice(api.indexOf('async function archiveResponse'), api.indexOf('export default')).includes('daily_situation_attempts'), false);
  assert.match(store, /eq\('source', 'generated'\)/);
  assert.equal(store.includes('daily_situation_attempts'), false);
  assert.match(client, /action: 'archive'/);
  assert.equal(client.includes('daily_situation_attempts'), false);
});
