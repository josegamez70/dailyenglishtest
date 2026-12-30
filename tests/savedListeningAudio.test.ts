import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, DIALOGUE_VOICE_PAIRS, MONOLOGUE_VOICES, buildListeningSsml } from '../azureSpeech.ts';
import { bankListeningSpeech, savedListeningCachePath, savedListeningSpeech, storedSavedAudioPath } from '../savedListeningAudio.ts';

test('a saved dialogue keeps each speaker on the matching Azure voice', () => {
  const speech = savedListeningSpeech({
    mode: 'listening',
    format: 'dialogue',
    story: 'James: The train is late.\nAnna: We can wait inside.',
    dialogue: [
      { speaker: 'James', line: 'The train is late.', gender: 'female' },
      { speaker: 'Anna', line: 'We can wait inside.', gender: 'male' },
    ],
  });
  assert.ok(speech);
  if (!speech) return;
  assert.equal(speech.dialogue[0].gender, 'male');
  assert.equal(speech.dialogue[1].gender, 'female');
  const built = buildListeningSsml(speech);
  assert.match(built.ssml, new RegExp(`<voice name="${AZURE_VOICE_MALE}">The train is late\\.`));
  assert.match(built.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">We can wait inside\\.`));
  assert.equal(built.ssml.includes('>James.'), false);
  assert.equal(built.ssml.includes('>Anna.'), false);
  const path = savedListeningCachePath(speech);
  assert.match(path, /^listening\/[0-9a-f]{64}\.mp3$/);
  assert.equal(savedListeningCachePath(speech), path);
  assert.equal(storedSavedAudioPath({ audioPath: path }, speech), path);
  assert.equal(storedSavedAudioPath({ audioPath: 'listening/' + 'a'.repeat(64) + '.mp3' }, speech), null);
  const slowPath = savedListeningCachePath(speech, { slow: true });
  assert.notEqual(slowPath, path);
  assert.match(slowPath, /^listening\/[0-9a-f]{64}\.mp3$/);
  assert.equal(storedSavedAudioPath({ audioSlowPath: slowPath }, speech, { slow: true }), slowPath);
});

test('a stored dialogue pair is reused for the normal and slow saved files', () => {
  const lesson = {
    mode: 'listening',
    format: 'dialogue',
    story: 'James: The train is late.\nAnna: We can wait inside.',
    dialogue: [
      { speaker: 'James', line: 'The train is late.', gender: 'male' },
      { speaker: 'Anna', line: 'We can wait inside.', gender: 'female' },
    ],
    voicePair: 4,
  };
  const speech = savedListeningSpeech(lesson);
  assert.ok(speech);
  if (!speech) return;
  assert.equal(speech.voicePair, 4);
  const pair = DIALOGUE_VOICE_PAIRS[4];
  const normal = buildListeningSsml(speech);
  const slow = buildListeningSsml(speech, { slow: true });
  assert.match(normal.ssml, new RegExp(`<voice name="${pair.male}">The train is late\\.`));
  assert.match(normal.ssml, new RegExp(`<voice name="${pair.female}">We can wait inside\\.`));
  assert.equal(slow.ssml.includes(pair.male), true);
  assert.equal(slow.ssml.includes(pair.female), true);
  assert.notEqual(savedListeningCachePath(speech), savedListeningCachePath({ ...speech, voicePair: 0 }));
  assert.equal(savedListeningCachePath(speech, { slow: true }).startsWith('listening/'), true);
  const fromBank = bankListeningSpeech({
    format: 'dialogue',
    story: lesson.story,
    dialogue: lesson.dialogue,
  }, { voicePair: 4 });
  assert.equal(fromBank?.voicePair, 4);
  const legacy = bankListeningSpeech({
    format: 'dialogue',
    story: lesson.story,
    dialogue: lesson.dialogue,
  }, {});
  assert.equal(legacy?.voicePair, undefined);
  const legacySpeech = buildListeningSsml(legacy!);
  assert.match(legacySpeech.ssml, new RegExp(`<voice name="${AZURE_VOICE_MALE}">The train is late\\.`));
});

test('a saved text lesson is spoken as one story', () => {
  const speech = savedListeningSpeech({
    mode: 'listening',
    format: 'text',
    story: 'Anna walked to the market.',
    dialogue: [{ speaker: 'James', line: 'Ignored.', gender: 'male' }],
  });
  assert.deepEqual(speech, {
    format: 'text',
    story: 'Anna walked to the market.',
    dialogue: [],
  });
  const spoken = buildListeningSsml(speech!);
  assert.match(spoken.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">`));
});

test('a stored monologue voice is reused for the normal and slow saved files', () => {
  const lesson = {
    mode: 'listening',
    format: 'text',
    story: 'Anna walked to the market.',
    dialogue: [],
    voicePair: 7,
  };
  const speech = savedListeningSpeech(lesson);
  assert.ok(speech);
  if (!speech) return;
  assert.equal(speech.voicePair, 7);
  const voice = MONOLOGUE_VOICES[7].name;
  const normal = buildListeningSsml(speech);
  const slow = buildListeningSsml(speech, { slow: true });
  assert.match(normal.ssml, new RegExp(`<voice name="${voice}">Anna walked to the market\\.</voice>`));
  assert.equal(slow.ssml.includes(voice), true);
  assert.notEqual(savedListeningCachePath(speech), savedListeningCachePath({ ...speech, voicePair: 0 }));
  const fromBank = bankListeningSpeech({
    format: 'text',
    story: lesson.story,
    dialogue: [],
  }, { voicePair: 7 });
  assert.equal(fromBank?.voicePair, 7);
  const bankSlow = buildListeningSsml(fromBank!, { slow: true });
  assert.equal(bankSlow.ssml.includes(voice), true);
  const legacy = bankListeningSpeech({
    format: 'text',
    story: lesson.story,
    dialogue: [],
  }, {});
  assert.equal(legacy?.voicePair, undefined);
  const legacySpeech = buildListeningSsml(legacy!);
  assert.match(legacySpeech.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">`));
  const dialogueIndexOnStory = savedListeningSpeech({ ...lesson, voicePair: 4 });
  assert.equal(dialogueIndexOnStory?.voicePair, 4);
});

test('a bank-served dialogue keeps its stored pair on the client, the saved lesson, and slow regeneration', async () => {
  const { voicePairFromDimensions, listeningVoiceFromDimensions } = await import('../exerciseBankServer.ts');
  assert.equal(voicePairFromDimensions({ voicePair: 3 }), 3);
  assert.equal(voicePairFromDimensions({}), 0);
  assert.equal(voicePairFromDimensions(null), 0);
  assert.equal(listeningVoiceFromDimensions('text', { voicePair: 7 }), 7);
  assert.equal(listeningVoiceFromDimensions('text', {}), 0);
  assert.equal(listeningVoiceFromDimensions('text', null), 0);
  assert.equal(listeningVoiceFromDimensions('dialogue', { voicePair: 3 }), 3);
  const bankSpeech = bankListeningSpeech({
    format: 'dialogue',
    story: 'James: The train is late.\nAnna: We can wait inside.',
    dialogue: [
      { speaker: 'James', line: 'The train is late.', gender: 'male' },
      { speaker: 'Anna', line: 'We can wait inside.', gender: 'female' },
    ],
  }, { voicePair: 3 });
  assert.equal(bankSpeech?.voicePair, 3);
  const pair = DIALOGUE_VOICE_PAIRS[3];
  const slow = buildListeningSsml(bankSpeech!, { slow: true });
  assert.equal(slow.ssml.includes(pair.female), true);
  assert.equal(slow.ssml.includes(pair.male), true);
  assert.equal(slow.ssml.includes(AZURE_VOICE_FEMALE), false);
  assert.equal(slow.ssml.includes(AZURE_VOICE_MALE), false);

  const generate = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  const banked = generate.slice(generate.indexOf('banked: true'), generate.indexOf('listening_live'));
  assert.match(banked, /voicePair: claimed\.voicePair/);
  const tasks = readFileSync(new URL('../taskServer.ts', import.meta.url), 'utf8');
  assert.match(tasks, /voicePair: claimed\.voicePair/);
  const screen = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(screen, /typeof result\.voicePair === 'number' \? \{ voicePair: result\.voicePair \}/);
  assert.match(screen, /typeof lessonVoicePairRef\.current === 'number' \? \{ voicePair: lessonVoicePairRef\.current \}/);
  assert.match(screen, /typeof lesson\.bankId === 'string' \? lesson\.bankId : null/);
  const saved = readFileSync(new URL('../api/listening-saved-audio.ts', import.meta.url), 'utf8');
  assert.match(saved, /bankListeningSpeech/);
  const slowApi = readFileSync(new URL('../api/listening-slow-audio.ts', import.meta.url), 'utf8');
  assert.match(slowApi, /listening_slow_saved_bank/);
  assert.match(slowApi, /lesson\.bankId/);
});

test('opening a saved listening lesson asks for Azure audio', () => {
  const api = readFileSync(new URL('../api/listening-saved-audio.ts', import.meta.url), 'utf8');
  assert.match(api, /synthesizeNeuralMp3/);
  assert.match(api, /signListeningAudio/);
  assert.match(api, /userWasServedBankItem/);
  assert.match(api, /fallback: 'browser'/);
  assert.match(api, /audioPath/);
  const slow = readFileSync(new URL('../api/listening-slow-audio.ts', import.meta.url), 'utf8');
  assert.match(slow, /slow: true/);
  assert.match(slow, /audioSlowPath/);
  assert.match(slow, /fallback: 'browser'/);
  assert.match(slow, /bankListeningSpeech/);
  assert.match(slow, /voicePair: body.voicePair/);
  const generate = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  assert.match(generate, /pickListeningVoice/);
  const refill = readFileSync(new URL('../exerciseBankRefill.ts', import.meta.url), 'utf8');
  assert.match(refill, /pickListeningVoice/);
  assert.match(refill, /voicePair/);
  const challenge = readFileSync(new URL('../api/daily-challenge.ts', import.meta.url), 'utf8');
  assert.match(challenge, /listeningVoiceFromDimensions\(lesson\.format, row\.dimensions\)/);
  const taskAudio = readFileSync(new URL('../taskListeningAudio.ts', import.meta.url), 'utf8');
  assert.match(taskAudio, /pickMonologueVoiceIndex/);
  assert.match(taskAudio, /speech\.voicePair != null \? \{ voicePair: speech\.voicePair \}/);
  const screen = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(screen, /listeningSlowAudio/);
  assert.match(screen, /playbackRate = 1/);
  assert.match(screen, /savedListeningAudio/);
  assert.match(screen, /lessonSavedIdRef/);
});
