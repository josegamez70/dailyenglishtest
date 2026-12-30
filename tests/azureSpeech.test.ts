import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dialogueAudioNeedsRespeak, LISTENING_SPEECH_REVISION } from '../exerciseBank.ts';
import {
  AZURE_TTS_OUTPUT_FORMAT,
  AZURE_VOICE_FEMALE,
  AZURE_VOICE_FIRST,
  AZURE_VOICE_MALE,
  AZURE_VOICE_SECOND,
  DIALOGUE_VOICE_PAIRS,
  MONOLOGUE_VOICES,
  azureSpeechEndpoint,
  azureVoiceForTurn,
  buildListeningSsml,
  dialogueVoiceCast,
  dialogueVoicePair,
  monologueNarratorGender,
  monologueVoiceName,
  pickDialogueVoicePair,
  pickListeningVoice,
  pickMonologueVoiceIndex,
  spokenCharacterCount,
  storedDialogueVoicePair,
  storedMonologueVoiceIndex,
  synthesizeNeuralMp3,
} from '../azureSpeech.ts';

test('a story uses one American neural voice and escapes SSML', () => {
  const speech = buildListeningSsml({
    format: 'text',
    story: 'Tom & Jerry <meet> at "home".',
    dialogue: [],
  });
  assert.match(speech.ssml, new RegExp(`<voice name="${AZURE_VOICE_FIRST}">`));
  assert.equal(speech.ssml.includes(AZURE_VOICE_SECOND), false);
  assert.match(speech.ssml, /Tom &amp; Jerry &lt;meet&gt; at &quot;home&quot;\./);
  assert.equal(speech.spokenCharacters, 'Tom & Jerry <meet> at "home".'.length);
  assert.equal(spokenCharacterCount(speech.lines), speech.spokenCharacters);
  assert.equal(speech.spokenCharacters < speech.ssml.length, true);
});

test('a conversation gives each speaker a distinct voice', () => {
  const speech = buildListeningSsml({
    format: 'dialogue',
    story: '',
    dialogue: [
      { speaker: 'Anna', line: 'Hello James.', gender: 'female' },
      { speaker: 'James', line: 'Hi Anna.', gender: 'male' },
      { speaker: 'Anna', line: 'How are you?', gender: 'female' },
    ],
  });
  assert.match(speech.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">Hello James\\.<break time="350ms"/></voice>`));
  assert.match(speech.ssml, new RegExp(`<voice name="${AZURE_VOICE_MALE}">Hi Anna\\.<break time="350ms"/></voice>`));
  assert.equal(speech.ssml.includes('>Anna.'), false);
  assert.equal(speech.ssml.includes('>James.'), false);
  const ava = speech.ssml.split(AZURE_VOICE_FEMALE).length - 1;
  const andrew = speech.ssml.split(AZURE_VOICE_MALE).length - 1;
  assert.equal(ava, 2);
  assert.equal(andrew, 1);
  assert.equal(speech.spokenCharacters, 'Hello James.'.length + 'Hi Anna.'.length + 'How are you?'.length);
});

test('Azure voice follows gender, not who speaks first', () => {
  const dialogue = [
    { speaker: 'James', line: 'The train is late.', gender: 'female' as const },
    { speaker: 'Anna', line: 'We can wait inside.', gender: 'male' as const },
    { speaker: 'James', line: 'I will buy the tickets.', gender: 'female' as const },
    { speaker: 'Anna', line: 'Thank you.', gender: 'male' as const },
  ];
  assert.equal(azureVoiceForTurn(dialogue[0]), AZURE_VOICE_MALE);
  assert.equal(azureVoiceForTurn(dialogue[1]), AZURE_VOICE_FEMALE);
  assert.deepEqual(dialogueVoiceCast(dialogue), [
    { speaker: 'James', gender: 'male', voice: AZURE_VOICE_MALE },
    { speaker: 'Anna', gender: 'female', voice: AZURE_VOICE_FEMALE },
  ]);
  const speech = buildListeningSsml({ format: 'dialogue', story: '', dialogue });
  assert.match(speech.ssml, new RegExp(`<voice name="${AZURE_VOICE_MALE}">The train is late\\.`));
  assert.match(speech.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">We can wait inside\\.`));
  assert.equal(speech.ssml.includes('James.'), false);
  assert.equal(speech.ssml.includes('Anna.'), false);
  assert.equal(speech.ssml.indexOf(AZURE_VOICE_MALE) < speech.ssml.indexOf(AZURE_VOICE_FEMALE), true);
  assert.equal(AZURE_VOICE_FIRST, AZURE_VOICE_FEMALE);
  assert.equal(AZURE_VOICE_SECOND, AZURE_VOICE_MALE);
});

test('a conversation does not speak a leading speaker label', () => {
  const speech = buildListeningSsml({
    format: 'dialogue',
    story: 'Julia: The market closes soon.\nNoah: We should leave now.',
    dialogue: [
      { speaker: 'Julia', line: 'Julia: The market closes soon.', gender: 'female' },
      { speaker: 'Noah', line: 'Noah: We should leave now.', gender: 'male' },
    ],
  });
  assert.equal(speech.lines.join(' | '), 'The market closes soon. | We should leave now.');
  assert.equal(speech.ssml.includes('Julia:'), false);
  assert.equal(speech.ssml.includes('Noah:'), false);
  const fromStory = buildListeningSsml({
    format: 'dialogue',
    story: 'Julia: The market closes soon.\nNoah: We should leave now.',
    dialogue: [],
  });
  assert.equal(fromStory.lines.join(' | '), 'The market closes soon. | We should leave now.');
  const lateName = [
    { speaker: 'Julia', line: 'The market is busy.' },
    { speaker: 'Noah', line: 'We can go now.' },
    { speaker: 'Julia', line: 'Wait for me, Noah.' },
  ];
  assert.equal(dialogueAudioNeedsRespeak('dialogue', {}, lateName), true);
  assert.equal(dialogueAudioNeedsRespeak('dialogue', {}, [{ speaker: 'Julia', line: 'Noah, the market is busy.' }]), false);
  assert.equal(dialogueAudioNeedsRespeak('dialogue', { speechRevision: LISTENING_SPEECH_REVISION }, lateName), false);
  assert.equal(dialogueAudioNeedsRespeak('text', {}, lateName), false);
  const prompt = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  assert.match(prompt, /may address the other person by name/);
  assert.match(prompt, /Do not say \$\{firstName\} or \$\{secondName\} after the second line/);
});

test('slower Azure speech is a prosody rate, and the spoken text is unchanged', () => {
  const speech = {
    format: 'text' as const,
    story: 'Anna walked to the market.',
    dialogue: [],
  };
  const normal = buildListeningSsml(speech);
  const slow = buildListeningSsml(speech, { slow: true });
  assert.equal(normal.ssml.includes('<prosody'), false);
  assert.match(slow.ssml, /<prosody rate="-25%">Anna walked to the market\.<\/prosody>/);
  assert.equal(slow.spokenCharacters, normal.spokenCharacters);
  const fast = buildListeningSsml(speech, { profileSpeed: 1.25 });
  assert.match(fast.ssml, /<prosody rate="\+25%">/);
  const fastSlow = buildListeningSsml(speech, { profileSpeed: 1.25, slow: true });
  assert.match(fastSlow.ssml, /<prosody rate="-6%">/);
  assert.equal(fastSlow.spokenCharacters, normal.spokenCharacters);
});

test('the speech endpoint is the regional Azure TTS URL', () => {
  assert.equal(
    azureSpeechEndpoint('swedencentral'),
    'https://swedencentral.tts.speech.microsoft.com/cognitiveservices/v1',
  );
  assert.throws(() => azureSpeechEndpoint('https://evil.example'), /Azure speech failed/);
});

test('a 429 is retried with backoff and then the mp3 is returned', async () => {
  const waits: number[] = [];
  let calls = 0;
  const result = await synthesizeNeuralMp3({
    key: 'secret-key',
    region: 'swedencentral',
    ssml: '<speak>Hello</speak>',
    spokenCharacters: 5,
    sleep: async (ms) => { waits.push(ms); },
    fetchImpl: async (_url, init) => {
      calls += 1;
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('Ocp-Apim-Subscription-Key'), 'secret-key');
      assert.equal(headers.get('X-Microsoft-OutputFormat'), AZURE_TTS_OUTPUT_FORMAT);
      assert.equal(headers.get('Content-Type'), 'application/ssml+xml');
      if (calls < 3) {
        return new Response('busy', { status: 429, headers: calls === 1 ? { 'retry-after': '2' } : {} });
      }
      return new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64]), { status: 200 });
    },
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.attempts, 3);
  assert.equal(result.audio.byteLength, 64);
  assert.equal(result.spokenCharacters, 5);
  assert.deepEqual(waits, [2000, 2000]);
  assert.equal(calls, 3);
});

test('dialogue voice pairs keep Ava and Andrew first and cover the six approved casts', () => {
  assert.equal(DIALOGUE_VOICE_PAIRS.length, 6);
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[0], { female: AZURE_VOICE_FEMALE, male: AZURE_VOICE_MALE });
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[1], {
    female: 'en-US-EmmaMultilingualNeural',
    male: 'en-US-BrandonMultilingualNeural',
  });
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[2], {
    female: 'en-GB-AdaMultilingualNeural',
    male: 'en-GB-OllieMultilingualNeural',
  });
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[3], {
    female: 'en-AU-Cyanspark:DragonHDOmniLatestNeural',
    male: 'en-AU-WilliamMultilingualNeural',
  });
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[4], {
    female: 'en-GB-Sonia:DragonHDLatestNeural',
    male: 'en-US-AdamMultilingualNeural',
  });
  assert.deepEqual(DIALOGUE_VOICE_PAIRS[5], {
    female: 'en-US-PhoebeMultilingualNeural',
    male: 'en-GB-Ryan:DragonHDLatestNeural',
  });
  assert.equal(storedDialogueVoicePair(undefined), null);
  assert.equal(storedDialogueVoicePair(9), null);
  assert.equal(dialogueVoicePair(undefined).female, AZURE_VOICE_FEMALE);
  assert.equal(pickDialogueVoicePair(() => 0), 0);
  assert.equal(pickDialogueVoicePair(() => 0.2), 1);
  assert.equal(pickDialogueVoicePair(() => 0.99), 5);
  const seen = new Set<number>();
  for (let step = 0; step < 6; step += 1) seen.add(pickDialogueVoicePair(() => (step + 0.1) / 6));
  assert.equal(seen.size, 6);
});

test('each dialogue pair maps woman lines and man lines, and slow speech keeps that pair', () => {
  const dialogue = [
    { speaker: 'James', line: 'The train is late.', gender: 'female' as const },
    { speaker: 'Anna', line: 'We can wait inside.', gender: 'male' as const },
    { speaker: 'James', line: 'I will buy the tickets.', gender: 'female' as const },
  ];
  for (let index = 0; index < DIALOGUE_VOICE_PAIRS.length; index += 1) {
    const pair = DIALOGUE_VOICE_PAIRS[index];
    assert.equal(azureVoiceForTurn(dialogue[0], index), pair.male);
    assert.equal(azureVoiceForTurn(dialogue[1], index), pair.female);
    assert.deepEqual(dialogueVoiceCast(dialogue, index), [
      { speaker: 'James', gender: 'male', voice: pair.male },
      { speaker: 'Anna', gender: 'female', voice: pair.female },
    ]);
    const speech = { format: 'dialogue' as const, story: '', dialogue, voicePair: index };
    const normal = buildListeningSsml(speech);
    const slow = buildListeningSsml(speech, { slow: true });
    assert.match(normal.ssml, new RegExp(`<voice name="${pair.male}">The train is late\\.`));
    assert.match(normal.ssml, new RegExp(`<voice name="${pair.female}">We can wait inside\\.`));
    assert.equal(normal.ssml.split(pair.male).length - 1, 2);
    assert.equal(normal.ssml.split(pair.female).length - 1, 1);
    assert.equal(slow.ssml.includes(pair.male), true);
    assert.equal(slow.ssml.includes(pair.female), true);
    assert.equal(slow.ssml.includes('<prosody rate="-25%">'), true);
    if (index !== 0) {
      assert.equal(normal.ssml.includes(AZURE_VOICE_FEMALE), false);
      assert.equal(normal.ssml.includes(AZURE_VOICE_MALE), false);
    }
  }
  const monologue = buildListeningSsml({
    format: 'text',
    story: 'Anna walked to the market.',
    dialogue: [],
  });
  assert.match(monologue.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">`));
  assert.equal(monologue.ssml.includes(DIALOGUE_VOICE_PAIRS[5].female), false);
});

test('monologue voices are the twelve dialogue names, and a missing index stays on Ava', () => {
  assert.equal(MONOLOGUE_VOICES.length, 12);
  assert.deepEqual(MONOLOGUE_VOICES.map((voice) => voice.name), DIALOGUE_VOICE_PAIRS.flatMap((pair) => [pair.female, pair.male]));
  assert.equal(MONOLOGUE_VOICES[0].name, AZURE_VOICE_FEMALE);
  assert.equal(MONOLOGUE_VOICES[0].gender, 'female');
  assert.equal(MONOLOGUE_VOICES[1].name, AZURE_VOICE_MALE);
  assert.equal(MONOLOGUE_VOICES[1].gender, 'male');
  assert.equal(storedMonologueVoiceIndex(undefined), null);
  assert.equal(storedMonologueVoiceIndex(12), null);
  assert.equal(storedMonologueVoiceIndex(5), 5);
  assert.equal(monologueVoiceName(undefined), AZURE_VOICE_FEMALE);
  assert.equal(monologueVoiceName(11), DIALOGUE_VOICE_PAIRS[5].male);
  assert.equal(pickMonologueVoiceIndex(() => 0), 0);
  assert.equal(pickMonologueVoiceIndex(() => 0.99), 11);
  const seen = new Set<number>();
  for (let step = 0; step < 12; step += 1) seen.add(pickMonologueVoiceIndex(() => (step + 0.1) / 12));
  assert.equal(seen.size, 12);
  assert.equal(pickListeningVoice('dialogue', '', null, () => 0.2), 1);
});

test('a gendered first-person narrator picks from that gender, otherwise any monologue voice', () => {
  assert.equal(monologueNarratorGender('Anna walked to the market.'), null);
  assert.equal(monologueNarratorGender('I walked to the market and bought bread.'), null);
  assert.equal(monologueNarratorGender('I am a woman and I live near the station.'), 'female');
  assert.equal(monologueNarratorGender("I'm a man. I work at the bakery."), 'male');
  assert.equal(monologueNarratorGender('My name is James. I missed the early train.'), 'male');
  assert.equal(monologueNarratorGender('My name is Anna. I take the bus to school.'), 'female');
  assert.equal(monologueNarratorGender('The guide is a woman.', { narratorGender: 'male' }), 'male');
  const female = new Set<number>();
  const male = new Set<number>();
  for (let step = 0; step < 6; step += 1) {
    female.add(pickMonologueVoiceIndex(() => (step + 0.1) / 6, 'female'));
    male.add(pickMonologueVoiceIndex(() => (step + 0.1) / 6, 'male'));
  }
  assert.deepEqual([...female].sort((a, b) => a - b), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual([...male].sort((a, b) => a - b), [1, 3, 5, 7, 9, 11]);
  assert.equal(MONOLOGUE_VOICES[pickListeningVoice('text', 'I am a woman. I like the quiet library.', null, () => 0.99)].gender, 'female');
  assert.equal(MONOLOGUE_VOICES[pickListeningVoice('text', 'The market opens at eight.', null, () => 0.99)].name, MONOLOGUE_VOICES[11].name);
});

test('each stored monologue voice is used for normal and slow story speech', () => {
  for (let index = 0; index < MONOLOGUE_VOICES.length; index += 1) {
    const voice = MONOLOGUE_VOICES[index].name;
    const speech = { format: 'text' as const, story: 'Anna walked to the market.', dialogue: [], voicePair: index };
    const normal = buildListeningSsml(speech);
    const slow = buildListeningSsml(speech, { slow: true });
    assert.match(normal.ssml, new RegExp(`<voice name="${voice}">Anna walked to the market\\.</voice>`));
    assert.equal(slow.ssml.includes(voice), true);
    assert.equal(slow.ssml.includes('<prosody rate="-25%">'), true);
    if (index !== 0) assert.equal(normal.ssml.includes(AZURE_VOICE_FEMALE), false);
  }
  const unknown = buildListeningSsml({
    format: 'text',
    story: 'Anna walked to the market.',
    dialogue: [],
    voicePair: 99,
  });
  assert.match(unknown.ssml, new RegExp(`<voice name="${AZURE_VOICE_FEMALE}">`));
});

test('repeated 429s stop instead of calling Azure forever', async () => {
  let calls = 0;
  const result = await synthesizeNeuralMp3({
    key: 'secret-key',
    region: 'swedencentral',
    ssml: '<speak>Hello</speak>',
    maxAttempts: 3,
    sleep: async () => undefined,
    fetchImpl: async () => {
      calls += 1;
      return new Response('busy', { status: 429 });
    },
  });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.status, 429);
  assert.equal(result.retryable, true);
  assert.equal(result.attempts, 3);
  assert.equal(calls, 3);
});
