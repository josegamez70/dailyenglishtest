import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, synthesizeNeuralMp3 } from '../azureSpeech.ts';
import { situationLineSsml } from '../dailySituation.ts';
import { adventureClips } from '../situations/adventure.ts';
import { ADVENTURES } from '../situations/adventures/index.ts';

const key = process.env.AZURE_SPEECH_KEY || '';
const region = process.env.AZURE_SPEECH_REGION || '';
const dir = new URL('../public/situations/audio/adv/', import.meta.url);

if (!key || !region) {
  console.error('missing speech settings');
  process.exit(1);
}

mkdirSync(dir, { recursive: true });
const clips = new Map<string, { text: string; voice: 'interlocutor' | 'learner' }>();
for (const adventure of ADVENTURES) {
  for (const clip of adventureClips(adventure)) clips.set(clip.key, clip);
}

let recorded = 0;
let skipped = 0;
let failed = 0;
let characters = 0;
for (const [id, clip] of clips) {
  const file = new URL(`${id}.mp3`, dir);
  if (existsSync(file)) {
    skipped += 1;
    continue;
  }
  const voice = clip.voice === 'interlocutor' ? AZURE_VOICE_FEMALE : AZURE_VOICE_MALE;
  const speech = situationLineSsml(clip.text, voice);
  const audio = await synthesizeNeuralMp3({
    key,
    region,
    ssml: speech.ssml,
    spokenCharacters: speech.spokenCharacters,
  });
  if (!audio.ok) {
    failed += 1;
    console.log(JSON.stringify({ key: id, ok: false, status: audio.status }));
    continue;
  }
  writeFileSync(file, audio.audio);
  recorded += 1;
  characters += speech.spokenCharacters;
  if (recorded % 20 === 0) console.log(JSON.stringify({ recorded, characters }));
}

console.log(JSON.stringify({ clips: clips.size, recorded, skipped, failed, characters }));
if (failed) process.exit(1);
