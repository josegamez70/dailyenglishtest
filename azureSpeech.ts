import { audioSpokenLine, parseDialogue, speakerFromName, type DialogueTurn, type SpeakerGender } from './dialogue.ts';

/** Neural mp3 the bank stores and the player streams. */
export const AZURE_TTS_OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

/** American English neural voices. A woman is Ava. A man is Andrew. A story without a stored voice uses Ava. */
export const AZURE_VOICE_FEMALE = 'en-US-AvaMultilingualNeural';
export const AZURE_VOICE_MALE = 'en-US-AndrewMultilingualNeural';

/** Woman + man Azure voices for one 2-person dialogue. Pair 0 is the original Ava and Andrew. */
export type DialogueVoicePair = {
  female: string;
  male: string;
};

/**
 * Approved dialogue casts. A new conversation picks one pair at random and keeps
 * it for every turn and for the slower file of that same lesson.
 */
export const DIALOGUE_VOICE_PAIRS: readonly DialogueVoicePair[] = [
  { female: AZURE_VOICE_FEMALE, male: AZURE_VOICE_MALE },
  { female: 'en-US-EmmaMultilingualNeural', male: 'en-US-BrandonMultilingualNeural' },
  { female: 'en-GB-AdaMultilingualNeural', male: 'en-GB-OllieMultilingualNeural' },
  { female: 'en-AU-Cyanspark:DragonHDOmniLatestNeural', male: 'en-AU-WilliamMultilingualNeural' },
  { female: 'en-GB-Sonia:DragonHDLatestNeural', male: 'en-US-AdamMultilingualNeural' },
  { female: 'en-US-PhoebeMultilingualNeural', male: 'en-GB-Ryan:DragonHDLatestNeural' },
];

/** Missing or unknown stored indexes stay on Ava and Andrew, matching already-recorded audio. */
export const DEFAULT_DIALOGUE_VOICE_PAIR = 0;

/** One Azure voice a text listening can use. The twelve names are the six dialogue pairs, woman then man. */
export type MonologueVoice = {
  name: string;
  gender: SpeakerGender;
};

/**
 * Approved monologue voices, in pair order. A new story picks one at random and
 * keeps it for the slower file of that same lesson. Index 0 is Ava.
 */
export const MONOLOGUE_VOICES: readonly MonologueVoice[] = DIALOGUE_VOICE_PAIRS.flatMap((pair) => [
  { name: pair.female, gender: 'female' as const },
  { name: pair.male, gender: 'male' as const },
]);

/** Missing or unknown stored indexes stay on Ava, matching already-recorded story audio. */
export const DEFAULT_MONOLOGUE_VOICE = 0;

/** Slower Azure audio is spoken at 75% of the normal pace. The player does not stretch the file. */
export const AZURE_SLOW_OF_NORMAL = 0.75;
export const AZURE_VOICE_FIRST = AZURE_VOICE_FEMALE;
export const AZURE_VOICE_SECOND = AZURE_VOICE_MALE;

const REGION_RE = /^[a-z0-9-]{1,40}$/i;
const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000];

export type ListeningSpeech = {
  format: 'text' | 'dialogue';
  story: string;
  dialogue: DialogueTurn[];
  /**
   * Dialogues: index into DIALOGUE_VOICE_PAIRS. Stories: index into MONOLOGUE_VOICES.
   * Missing keeps Ava and Andrew for a conversation, and Ava for a story.
   */
  voicePair?: number;
};

export type AzureSpeechSuccess = {
  ok: true;
  audio: Uint8Array;
  attempts: number;
  spokenCharacters: number;
};

export type AzureSpeechFailure = {
  ok: false;
  status: number;
  attempts: number;
  retryable: boolean;
  detail: string;
};

export class AzureSpeechError extends Error {
  status: number;
  attempts: number;

  constructor(status: number, attempts: number) {
    super(`Azure speech failed (${status})`);
    this.name = 'AzureSpeechError';
    this.status = status;
    this.attempts = attempts;
  }
}

export function escapeSsml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function spokenLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Characters Azure bills for neural voices: the spoken text, not the SSML tags. */
export function spokenCharacterCount(lines: readonly string[]): number {
  return lines.reduce((total, line) => total + line.length, 0);
}

/** A stored pair index, or null when the lesson never recorded one. */
export function storedDialogueVoicePair(value: unknown): number | null {
  const index = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isInteger(index) || index < 0 || index >= DIALOGUE_VOICE_PAIRS.length) return null;
  return index;
}

/** Pair for this index. Unknown values use Ava and Andrew. */
export function dialogueVoicePair(index: unknown = DEFAULT_DIALOGUE_VOICE_PAIR): DialogueVoicePair {
  return DIALOGUE_VOICE_PAIRS[storedDialogueVoicePair(index) ?? DEFAULT_DIALOGUE_VOICE_PAIR];
}

/** One of the six approved pairs, chosen at random for a newly spoken dialogue. */
export function pickDialogueVoicePair(random: () => number = Math.random): number {
  const roll = random();
  if (!Number.isFinite(roll) || roll <= 0) return 0;
  return Math.min(DIALOGUE_VOICE_PAIRS.length - 1, Math.floor(roll * DIALOGUE_VOICE_PAIRS.length));
}

/** A stored monologue voice index, or null when the lesson never recorded one. */
export function storedMonologueVoiceIndex(value: unknown): number | null {
  const index = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isInteger(index) || index < 0 || index >= MONOLOGUE_VOICES.length) return null;
  return index;
}

/** Stored voice index for this format, or null when the lesson never recorded one. */
export function storedListeningVoice(format: 'text' | 'dialogue', value: unknown): number | null {
  return format === 'dialogue' ? storedDialogueVoicePair(value) : storedMonologueVoiceIndex(value);
}

/** Voice name for this monologue index. Unknown values use Ava. */
export function monologueVoiceName(index: unknown = DEFAULT_MONOLOGUE_VOICE): string {
  return MONOLOGUE_VOICES[storedMonologueVoiceIndex(index) ?? DEFAULT_MONOLOGUE_VOICE].name;
}

/**
 * A clearly gendered first-person narrator, when metadata or the story exposes it.
 * Third-person stories, mixed cues, and unclear first person return null.
 */
export function monologueNarratorGender(
  story: string,
  metadata?: { gender?: unknown; narratorGender?: unknown } | null,
): SpeakerGender | null {
  const exposed = metadata?.narratorGender ?? metadata?.gender;
  if (exposed === 'female' || exposed === 'male') return exposed;
  const text = String(story ?? '');
  if (!/\b(?:I|I'm|I've|I'd|I'll|my|me|myself)\b/i.test(text)) return null;
  const femaleSelf = /\b(?:I am|I'm)\s+(?:a |an )?(?:woman|girl|mother|wife|lady|actress|waitress|businesswoman|daughter|sister|aunt|niece|grandmother|grandma)\b/i.test(text)
    || /\bas a (?:woman|girl|mother|wife|lady)\b/i.test(text);
  const maleSelf = /\b(?:I am|I'm)\s+(?:a |an )?(?:man|boy|father|husband|gentleman|actor|waiter|businessman|son|brother|uncle|nephew|grandfather|grandpa)\b/i.test(text)
    || /\bas a (?:man|boy|father|husband|gentleman)\b/i.test(text);
  const named = text.match(/\b(?:[Mm]y name is|I am|I'm)\s+([A-Z][a-z]+)\b/);
  const listed = named ? speakerFromName(named[1]) : null;
  const female = femaleSelf || listed?.gender === 'female';
  const male = maleSelf || listed?.gender === 'male';
  if (female && !male) return 'female';
  if (male && !female) return 'male';
  return null;
}

/** One of the twelve approved monologue voices. A known narrator gender limits the pool. */
export function pickMonologueVoiceIndex(
  random: () => number = Math.random,
  gender?: SpeakerGender | null,
): number {
  const pool = MONOLOGUE_VOICES.flatMap((voice, index) => (
    !gender || voice.gender === gender ? [index] : []
  ));
  const indexes = pool.length ? pool : MONOLOGUE_VOICES.map((_, index) => index);
  const roll = random();
  if (!Number.isFinite(roll) || roll <= 0) return indexes[0];
  return indexes[Math.min(indexes.length - 1, Math.floor(roll * indexes.length))];
}

/** Voice index for a newly spoken listening lesson. */
export function pickListeningVoice(
  format: 'text' | 'dialogue',
  story = '',
  metadata?: { gender?: unknown; narratorGender?: unknown } | null,
  random: () => number = Math.random,
): number {
  if (format === 'dialogue') return pickDialogueVoicePair(random);
  return pickMonologueVoiceIndex(random, monologueNarratorGender(story, metadata));
}

/** Attach a stored voice index. Dialogues keep a pair. Stories keep one monologue voice. */
export function listeningSpeechWithVoicePair(speech: ListeningSpeech, voicePair: unknown): ListeningSpeech {
  const stored = storedListeningVoice(speech.format, voicePair);
  if (stored == null) return speech;
  return { ...speech, voicePair: stored };
}

/** The pair's woman voice, or its man voice. A known name wins over a mismatched gender field. */
export function azureVoiceForTurn(
  turn: { speaker: string; gender?: SpeakerGender | null },
  voicePair?: unknown,
): string {
  const listed = speakerFromName(turn.speaker);
  const gender = listed?.gender ?? (turn.gender === 'male' ? 'male' : 'female');
  const pair = dialogueVoicePair(voicePair);
  return gender === 'male' ? pair.male : pair.female;
}

/** Distinct speakers in speaking order, with the Azure voice that matches each name. */
export function dialogueVoiceCast(
  dialogue: readonly { speaker: string; gender?: SpeakerGender | null }[],
  voicePair?: unknown,
): { speaker: string; gender: SpeakerGender; voice: string }[] {
  const cast: { speaker: string; gender: SpeakerGender; voice: string }[] = [];
  for (const turn of dialogue) {
    const name = spokenLine(turn.speaker);
    if (!name || cast.some((speaker) => speaker.speaker.toLowerCase() === name.toLowerCase())) continue;
    const listed = speakerFromName(name);
    const gender: SpeakerGender = listed?.gender ?? (turn.gender === 'male' ? 'male' : 'female');
    const voice = azureVoiceForTurn({ speaker: name, gender: turn.gender }, voicePair);
    cast.push({ speaker: name, gender, voice });
  }
  return cast;
}

/** Profile speeds the app offers. Anything else is the normal pace. */
export function listeningProfileSpeed(value: unknown): number {
  const speed = Number(value);
  if (speed === 0.75 || speed === 1.25) return speed;
  return 1;
}

/**
 * Relative Azure prosody percent. 0 is the default pace and needs no tag.
 * Slow is 75% of the profile speed. +25% is a 1.25 profile. -25% is either a
 * 0.75 profile or the standard slower file.
 */
export function azureProsodyPercent(profileSpeed: number, slow = false): number {
  const factor = listeningProfileSpeed(profileSpeed) * (slow ? AZURE_SLOW_OF_NORMAL : 1);
  return Math.round((factor - 1) * 100);
}

export function azureProsodyRate(percent: number): string | null {
  if (!percent) return null;
  return `${percent > 0 ? '+' : ''}${percent}%`;
}

/**
 * One SSML document. A story uses its stored monologue voice, or Ava when none
 * was stored. A conversation uses the lesson's voice pair from the speaker's
 * gender, so a woman who speaks second still gets the woman voice.
 * A slower file wraps the words in prosody so Azure speaks more slowly.
 */
export function buildListeningSsml(
  speech: ListeningSpeech,
  pace?: { profileSpeed?: number; slow?: boolean },
): { ssml: string; spokenCharacters: number; lines: string[] } {
  const prosody = azureProsodyRate(azureProsodyPercent(pace?.profileSpeed ?? 1, pace?.slow === true));
  const voiced = (inner: string) => prosody ? `<prosody rate="${prosody}">${inner}</prosody>` : inner;
  const turns = speech.format === 'dialogue'
    ? (speech.dialogue.length > 0 ? speech.dialogue : parseDialogue(speech.story))
    : [];
  if (speech.format === 'dialogue' && turns.length > 0) {
    const lines: string[] = [];
    const parts: string[] = [];
    turns.forEach((turn, index) => {
      const name = spokenLine(turn.speaker);
      const said = audioSpokenLine(name, turn.line, index);
      if (!said || !name) return;
      lines.push(said);
      const pause = index < turns.length - 1 ? '<break time="350ms"/>' : '';
      parts.push(`<voice name="${azureVoiceForTurn(turn, speech.voicePair)}">${voiced(`${escapeSsml(said)}${pause}`)}</voice>`);
    });
    return {
      ssml: wrapSsml(parts.join('')),
      spokenCharacters: spokenCharacterCount(lines),
      lines,
    };
  }
  const line = spokenLine(speech.story);
  return {
    ssml: wrapSsml(`<voice name="${monologueVoiceName(speech.voicePair)}">${voiced(escapeSsml(line))}</voice>`),
    spokenCharacters: line.length,
    lines: line ? [line] : [],
  };
}

function wrapSsml(inner: string): string {
  return `<speak version="1.0" xml:lang="en-US" xmlns="http://www.w3.org/2001/10/synthesis">${inner}</speak>`;
}

export function azureSpeechEndpoint(region: string): string {
  const clean = region.trim();
  if (!REGION_RE.test(clean)) throw new AzureSpeechError(0, 0);
  return `https://${clean}.tts.speech.microsoft.com/cognitiveservices/v1`;
}

function retryDelayMs(response: Response, attemptIndex: number): number {
  const header = response.headers.get('retry-after');
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(20_000, Math.round(seconds * 1000));
  return RETRY_DELAYS_MS[Math.min(attemptIndex, RETRY_DELAYS_MS.length - 1)];
}

/**
 * One neural mp3. A 429 or 503 waits and tries again. Callers synthesize one
 * lesson at a time: the free tier allows very little concurrency.
 */
export async function synthesizeNeuralMp3(input: {
  key: string;
  region: string;
  ssml: string;
  spokenCharacters?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxAttempts?: number;
}): Promise<AzureSpeechSuccess | AzureSpeechFailure> {
  const key = input.key.trim();
  const fetchImpl = input.fetchImpl ?? fetch;
  const sleep = input.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const maxAttempts = input.maxAttempts ?? RETRY_DELAYS_MS.length + 1;
  if (!key || !input.ssml.trim()) return { ok: false, status: 0, attempts: 0, retryable: false, detail: 'missing speech settings' };
  let endpoint = '';
  try {
    endpoint = azureSpeechEndpoint(input.region);
  } catch {
    return { ok: false, status: 0, attempts: 0, retryable: false, detail: 'bad speech region' };
  }
  let attempts = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    attempts += 1;
    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': AZURE_TTS_OUTPUT_FORMAT,
          'User-Agent': 'dailyenglishtest',
        },
        body: input.ssml,
      });
    } catch (error) {
      return {
        ok: false,
        status: 0,
        attempts,
        retryable: true,
        detail: error instanceof Error ? error.message.slice(0, 180) : 'speech request failed',
      };
    }
    if (response.ok) {
      const audio = new Uint8Array(await response.arrayBuffer());
      if (audio.byteLength < 64) return { ok: false, status: 502, attempts, retryable: false, detail: 'empty audio' };
      return {
        ok: true,
        audio,
        attempts,
        spokenCharacters: input.spokenCharacters ?? 0,
      };
    }
    const detail = (await response.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 180);
    const retryable = response.status === 429 || response.status === 503;
    if (!retryable || attempt + 1 >= maxAttempts) {
      return { ok: false, status: response.status, attempts, retryable, detail };
    }
    await sleep(retryDelayMs(response, attempt));
  }
  return { ok: false, status: 429, attempts, retryable: true, detail: 'speech throttled' };
}
