import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, escapeSsml, spokenCharacterCount } from './azureSpeech.ts';
import { freshKey, freshWindow } from './challengeFresh.ts';
import { replyAudioKey, situationQuiz, type SituationTurn } from './situations/engine.ts';
import { SITUATION_CARDS } from './situations/catalog.ts';
import type { ReplyQuality, SituationLevel, SituationScenario, SituationVocab } from './situations/types.ts';

/** Neural free tier: half a million characters a month, and few requests at once. */
export const AZURE_NEURAL_FREE_CHARACTERS = 500_000;
export const AZURE_NEURAL_FREE_PER_MINUTE = 20;
/** One request at a time, spaced under the free-tier minute cap. */
export const DAILY_SITUATION_AUDIO_GAP_MS = 3_500;
/**
 * Clips recorded in one background run: one visit.
 * 24 clips at this gap are about 84 seconds. Three visits are about 4 minutes
 * of pacing, which fits a 15-minute background function and does not fit a
 * 26-second page request or a 30-second schedule.
 */
export const DAILY_SITUATION_AUDIO_CHUNK = 24;
export const DAILY_SITUATION_ATTEMPTS = 3;
export const DAILY_SITUATION_BUCKET = 'daily-situations';
/** A skipped visit waits this long before any caller may try again. */
export const DAILY_SITUATION_RETRY_MS = 30 * 60 * 1000;
/** Pending takeover must outlast the 50 s generator deadline, with margin. */
export const DAILY_SITUATION_PENDING_MS = 120_000;
/** Stop generating a day+level after this many model attempts. */
export const DAILY_SITUATION_ATTEMPT_CAP = 9;
export const DAILY_SITUATION_AUDIO_LOCK_MS = 15 * 60_000;
/** Background generation deadline. The pending window stays longer than this. */
export const DAILY_SITUATION_GENERATE_DEADLINE_MS = 50_000;

const EXAMPLE_PLACES = new Set(['bank', 'restaurant', 'airport']);
const QUALITIES: ReplyQuality[] = ['correct', 'partial', 'wrong'];

export type DailyAttempt = {
  attempt: number;
  ok: boolean;
  problems: string[];
};

/** Places a daily visit may use. Bank, Restaurant, and Airport stay the examples. */
export function dailyPlaceCards() {
  return SITUATION_CARDS.filter((card) => !EXAMPLE_PLACES.has(card.id));
}

export function dailyAvoidWindow(day: string): string[] {
  return freshWindow(day);
}

function mix(value: string): number {
  let hash = 0;
  for (const char of value) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return hash;
}

/**
 * A place that is not an example, and not already used by another level today.
 * This level's own places from the last 60 days are skipped while another
 * place is free. Nine places cannot cover sixty days, so a full window falls
 * back to any place that is still free today.
 */
export function chooseDailyPlace(
  day: string,
  level: string,
  recentPlaces: readonly string[],
  takenToday: readonly string[] = [],
) {
  const cards = dailyPlaceCards();
  const today = new Set(takenToday.map(freshKey));
  const freeToday = cards.filter((card) => !today.has(freshKey(card.id)) && !today.has(freshKey(card.title)));
  const pool = freeToday.length ? freeToday : [];
  if (!pool.length) return null;
  const used = new Set(recentPlaces.map(freshKey));
  const open = pool.filter((card) => !used.has(freshKey(card.id)) && !used.has(freshKey(card.title)));
  const choices = open.length ? open : pool;
  return choices[mix(`${day}|${level}|place`) % choices.length] ?? null;
}

export function situationVoices(gender: 'female' | 'male'): { interlocutor: string; learner: string } {
  if (gender === 'male') return { interlocutor: AZURE_VOICE_MALE, learner: AZURE_VOICE_FEMALE };
  return { interlocutor: AZURE_VOICE_FEMALE, learner: AZURE_VOICE_MALE };
}

export function situationLineSsml(text: string, voice: string): { ssml: string; spokenCharacters: number } {
  const line = text.replace(/\s+/g, ' ').trim();
  return {
    ssml: `<speak version="1.0" xml:lang="en-US" xmlns="http://www.w3.org/2001/10/synthesis"><voice name="${voice}">${escapeSsml(line)}</voice></speak>`,
    spokenCharacters: line.length,
  };
}

export function situationClips(scenario: SituationScenario): { key: string; text: string; voice: string }[] {
  const voices = situationVoices(scenario.character.gender);
  const clips: { key: string; text: string; voice: string }[] = [];
  for (const node of scenario.nodes) {
    clips.push({ key: node.audioKey, text: node.text, voice: voices.interlocutor });
    node.options.forEach((option, index) => {
      clips.push({ key: replyAudioKey(node.audioKey, index), text: option.text, voice: voices.learner });
    });
  }
  return clips;
}

export function spokenCharacters(scenario: SituationScenario): number {
  return spokenCharacterCount(situationClips(scenario).map((clip) => clip.text));
}

/** Three levels, one visit a day. Requests are the clips Azure is asked to record. */
export function monthlyAzureEstimate(charsPerSituation: number, clipsPerSituation = 24, days = 31) {
  const situations = days * 3;
  return {
    situations,
    characters: charsPerSituation * situations,
    requests: clipsPerSituation * situations,
    freeCharacters: AZURE_NEURAL_FREE_CHARACTERS,
    freePerMinute: AZURE_NEURAL_FREE_PER_MINUTE,
    gapMs: DAILY_SITUATION_AUDIO_GAP_MS,
  };
}

export function dailyAudioPath(day: string, level: string, key: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (level !== 'B1' && level !== 'B2' && level !== 'C1') return null;
  if (!/^[a-z0-9-]{1,80}$/.test(key)) return null;
  return `${day}/${level}/${key}.mp3`;
}

export function dailySituationPublicUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${DAILY_SITUATION_BUCKET}/${path}`;
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function slug(value: string, fallback: string): string {
  const clean = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return clean || fallback;
}

function quality(value: unknown): ReplyQuality | null {
  return value === 'correct' || value === 'partial' || value === 'wrong' ? value : null;
}

const MALE_WORDS = new Set(['mr', 'sir', 'gentleman', 'waiter', 'james', 'john', 'robert', 'michael', 'david', 'william', 'daniel', 'andrew', 'paul', 'peter', 'henry', 'samuel', 'oliver', 'jack', 'harry', 'lucas', 'noah', 'liam']);
const FEMALE_WORDS = new Set(['mrs', 'ms', 'miss', 'madam', 'lady', 'waitress', 'sarah', 'mary', 'elizabeth', 'susan', 'emily', 'emma', 'olivia', 'sophia', 'anna', 'maria', 'sofia', 'elena', 'laura', 'helen', 'nina', 'claire', 'ruth', 'marta', 'priya', 'lena']);

/** A stored visit may omit gender. A title or given name decides, otherwise she is a woman. */
export function inferSituationGender(name: string, title = ''): 'female' | 'male' {
  const words = `${title} ${name}`.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const word of words) {
    if (MALE_WORDS.has(word)) return 'male';
    if (FEMALE_WORDS.has(word)) return 'female';
  }
  return 'female';
}

export function situationGender(character: { gender?: unknown; name?: string; role?: string }): 'female' | 'male' {
  if (character.gender === 'male' || character.gender === 'female') return character.gender;
  return inferSituationGender(character.name ?? '', character.role ?? '');
}

export function placeScene(placeId: string): string {
  return `/situations/${placeId}.jpg`;
}

export function placePortrait(placeId: string, person: 'female' | 'male'): string {
  return `/situations/${placeId}-${person}.jpg`;
}

/** Show the place photo and the matching portrait without rewriting the stored row. */
export function withPlacePhotos<T extends SituationScenario>(scenario: T, placeId: string): T {
  if (!dailyPlaceCards().some((card) => card.id === placeId)) return scenario;
  const person = situationGender(scenario.character);
  const name = scenario.character.name || 'The guide';
  const who = person === 'male' ? 'He' : 'She';
  return {
    ...scenario,
    character: {
      ...scenario.character,
      gender: person,
      portrait: placePortrait(placeId, person),
      portraitCredit: `Portrait of ${name} generated for this prototype. ${who} is a fictional character, not a real person.`,
    },
    scene: {
      ...scenario.scene,
      image: placeScene(placeId),
      alt: scenario.scene.alt || SITUATION_CARDS.find((card) => card.id === placeId)?.imageAlt || 'A service counter.',
      credit: 'Original scene generated for this prototype. It is not a stock photo.',
    },
  };
}

function pictures(placeId: string, name: string, person: 'female' | 'male') {
  const card = SITUATION_CARDS.find((item) => item.id === placeId) ?? dailyPlaceCards()[0];
  const who = person === 'male' ? 'He' : 'She';
  return {
    scene: {
      image: placeScene(placeId),
      alt: card?.imageAlt ?? 'A service counter.',
      credit: 'Original scene generated for this prototype. It is not a stock photo.',
    },
    portrait: placePortrait(placeId, person),
    portraitCredit: `Portrait of ${name} generated for this prototype. ${who} is a fictional character, not a real person.`,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Exact word plus regular inflections only.
 * The required word is never shortened, so `news` is not satisfied by `new`.
 */
export function vocabularyWordForms(word: string): string[] {
  const clean = word.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const forms = new Set<string>([clean]);
  if (/[^aeiou]y$/i.test(clean)) {
    forms.add(`${clean.slice(0, -1)}ies`);
    forms.add(`${clean.slice(0, -1)}ied`);
  } else {
    forms.add(`${clean}s`);
    if (/(?:s|x|z|ch|sh)$/i.test(clean)) forms.add(`${clean}es`);
  }
  forms.add(`${clean}ed`);
  forms.add(`${clean}ing`);
  return [...forms];
}

export function vocabularyWordAppears(heard: string, word: string): boolean {
  return vocabularyWordForms(word).some((form) => new RegExp(`\\b${escapeRegExp(form)}\\b`, 'i').test(heard));
}

function correctionForProblem(problem: string): string {
  if (problem === 'json') return 'Return valid JSON only, with the required shape.';
  if (problem === 'place' || problem === 'example place') return 'Keep the visit in the requested place, and do not set it in a bank, a restaurant, or an airport.';
  if (problem === 'repeat mission') return 'Write a different mission from the recent missions listed above.';
  if (problem === 'nodes') return 'Use exactly 6 nodes, ids n1 to n6.';
  if (problem === 'endings') return 'Use exactly two endings.';
  if (problem === 'success ending') return 'Exactly one ending must have missionAchieved true.';
  if (problem === 'repeated node') return 'Give every node a unique id.';
  if (problem === 'start') return 'Set start to an existing node id.';
  if (problem === 'vocabulary') return 'Include 4 vocabulary words, each with a meaning and an example.';
  if (problem === 'meanings') return 'Give each vocabulary word a different meaning.';
  if (problem === 'questions') return 'Make at least three character lines questions.';
  if (problem === 'unreachable') return 'Make every node reachable from start.';
  if (problem === 'path') return 'Make the correct replies form a path of 6 turns from start to an ending.';
  if (problem === 'correct replies') return 'Give every node a correct reply.';
  if (problem === 'quiz') return 'Keep enough distinct lines for a five-question quiz.';
  if (problem === 'model') return 'The previous model call failed. Write the full JSON script again.';
  const options = problem.match(/^(\S+) options$/);
  if (options) return `Give node ${options[1]} exactly 3 replies.`;
  const qualities = problem.match(/^(\S+) qualities$/);
  if (qualities) return `Give node ${qualities[1]} one correct, one partial, and one wrong reply.`;
  const next = problem.match(/^(\S+) next$/);
  if (next) return `Point every reply on ${next[1]} to an existing node or ending.`;
  return `Correct this problem: ${problem}.`;
}

/** Turn validator codes into instructions the next attempt can follow. */
export function dailySituationCorrections(problems: readonly string[]): string[] {
  const words = problems
    .filter((item) => item.startsWith('word '))
    .map((item) => item.slice(5).trim())
    .filter(Boolean);
  const corrections: string[] = [];
  if (words.length) {
    corrections.push(`Include these exact words literally in the dialogue lines: ${words.join(', ')}.`);
  }
  for (const problem of problems) {
    if (!problem || problem.startsWith('word ')) continue;
    corrections.push(correctionForProblem(problem));
  }
  return corrections;
}

export function dailySituationRetryDue(retryAt: string | undefined, now = Date.now(), waitMs = DAILY_SITUATION_RETRY_MS): boolean {
  if (!retryAt) return true;
  const then = Date.parse(retryAt);
  return !Number.isFinite(then) || now - then >= waitMs;
}

export function dailySituationAttemptCount(value: unknown): number {
  const count = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

export function dailySituationAttemptsLeft(attemptCount: number, requested = DAILY_SITUATION_ATTEMPTS): number {
  return Math.max(0, Math.min(requested, DAILY_SITUATION_ATTEMPT_CAP - dailySituationAttemptCount(attemptCount)));
}

/** Keep every missing vocabulary word. Other problems may follow. */
export function dailySituationKeptProblems(problems: readonly string[]): string[] {
  const words = problems.filter((item) => item.startsWith('word '));
  const rest = problems.filter((item) => item && !item.startsWith('word '));
  return [...words, ...rest];
}

function requestHost(value: string): string {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function blockedWriteHost(host: string): boolean {
  return !host || host === 'netlify.app' || host.endsWith('.netlify.app') || host.includes('--');
}

function allowedProductionHost(host: string, productionUrl: string): boolean {
  if (blockedWriteHost(host)) return false;
  if (host === 'dailyenglishtest.es' || host === 'www.dailyenglishtest.es') return true;
  const productionHost = requestHost(productionUrl);
  return Boolean(productionHost) && host === productionHost && !blockedWriteHost(productionHost);
}

export function dailySituationAudioLockFresh(startedAt: string | null, now = Date.now()): boolean {
  if (!startedAt) return false;
  const at = Date.parse(startedAt);
  return Number.isFinite(at) && now - at < DAILY_SITUATION_AUDIO_LOCK_MS;
}

/** Claim the in-memory lock only when it is missing or expired. */
export function claimDailySituationAudioLock(state: { audioStartedAt: string | null }, now = Date.now()): boolean {
  if (dailySituationAudioLockFresh(state.audioStartedAt, now)) return false;
  state.audioStartedAt = new Date(now).toISOString();
  return true;
}

export type DailySituationDeployInfo = {
  deployContext?: string;
  URL?: string;
};

/** Handler context wins. A baked build-time value is the fallback. Unknown stays empty. */
export function dailySituationDeployContext(input: {
  handlerContext?: string;
  bakedContext?: string;
}): string {
  const handler = (input.handlerContext ?? '').trim();
  if (handler) return handler;
  return (input.bakedContext ?? '').trim();
}

export function dailySituationRequestHost(requestUrl = ''): string {
  return requestHost(requestUrl);
}

/**
 * Writes are allowlisted. Unknown or non-production deploy context,
 * any *.netlify.app host, and any `--` deploy host stay read-only.
 * A call with no request host needs deploy context production.
 * Do not read process.env.CONTEXT: that build-time value is not available to functions at runtime.
 */
export function dailySituationMayWrite(info: DailySituationDeployInfo, requestUrl = ''): boolean {
  if ((info.deployContext ?? '').trim() !== 'production') return false;
  if (!requestUrl.trim()) return true;
  return allowedProductionHost(requestHost(requestUrl), info.URL ?? '');
}

export function logDailySituationWriteBlocked(input: {
  deployContext?: string;
  requestUrl?: string;
  source: string;
}): void {
  console.log(JSON.stringify({
    dailySituation: 'write_blocked',
    source: input.source,
    deployContext: (input.deployContext ?? '').trim() || 'unknown',
    host: dailySituationRequestHost(input.requestUrl ?? '') || '',
  }));
}

function madridHour(now: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now);
}

/** 06:05 in Madrid, a few hours after the midnight run, retries any level still missing today. */
export function madridSituationRetryHour(now = new Date()): boolean {
  const hour = madridHour(now);
  return hour === '6' || hour === '06';
}

export function dailySituationScheduleShouldRun(now = new Date()): boolean {
  const hour = madridHour(now);
  return hour === '0' || hour === '00' || madridSituationRetryHour(now);
}

/**
 * A generated visit stays. A skipped visit may be tried again the same day.
 * Pending and missing rows go through the claim path.
 */
export function dailySituationEnsureAction(input: {
  source: string | null | undefined;
  retryAt?: string;
  attemptCount?: number;
  now?: number;
}): 'keep' | 'retry-skipped' | 'generate' {
  if (input.source === 'generated') return 'keep';
  if (input.source === 'skipped') {
    if (dailySituationAttemptsLeft(input.attemptCount ?? 0) < 1) return 'keep';
    return dailySituationRetryDue(input.retryAt, input.now ?? Date.now()) ? 'retry-skipped' : 'keep';
  }
  return 'generate';
}

export function dailySituationPrompt(input: {
  level: SituationLevel;
  placeTitle: string;
  placeMission: string;
  avoidMissions: readonly string[];
  corrections?: readonly string[];
}): string {
  const tone = input.level === 'C1'
    ? 'Formal, precise English. One written detail belongs in the mission.'
    : input.level === 'B2'
      ? 'Polite, natural English with one problem to solve.'
      : 'Short, clear B1 sentences.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 12).map((item) => `- ${item}`).join('\n');
  const corrections = (input.corrections ?? []).filter(Boolean);
  const retry = corrections.length
    ? `Your previous script failed validation. ${corrections.join(' ')}`
    : '';
  return `Write one English role-play for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The visit is about: ${input.placeMission}
Do not set it in a bank, a restaurant, or an airport.
The character works there. Use a fictional full name and set character.gender to male or female.
Return JSON only, with this shape:
{"mission":"","character":{"name":"","role":"","gender":"female"},"vocabulary":[{"word":"","meaning":"","example":""}],"expressions":["",""],"endings":[{"id":"done","title":"","missionAchieved":true,"summary":""},{"id":"stopped","title":"","missionAchieved":false,"summary":""}],"start":"n1","nodes":[{"id":"n1","text":"","options":[{"id":"n1-clear","text":"","quality":"correct","explanation":"","next":"n2"},{"id":"n1-possible","text":"","quality":"partial","explanation":"","next":"stopped"},{"id":"n1-problem","text":"","quality":"wrong","explanation":"","next":"stopped"}]}]}
Use exactly 6 nodes, ids n1 to n6. The correct reply on n1 through n5 leads to the next node. n6 leads to an ending. Each node has exactly 3 replies: correct, partial, and wrong. At least three character lines are questions. Include 4 vocabulary words that appear in the lines. Two endings only: one success, one stop. Keep each character line under 140 characters and each reply under 90 characters.
${avoided ? `Do not repeat these missions:\n${avoided}\n` : ''}${retry}`;
}

/** Turn model JSON into a playable visit. Pictures come from the place already on the site. */
export function parseDailySituation(raw: string, input: {
  day: string;
  level: SituationLevel;
  placeId: string;
  avoidMissions?: readonly string[];
}): { scenario: SituationScenario } | { scenario: null; problems: string[] } {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return { scenario: null, problems: ['json'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { scenario: null, problems: ['json'] };
  }
  if (!parsed || typeof parsed !== 'object') return { scenario: null, problems: ['json'] };
  const record = parsed as Record<string, unknown>;
  const place = SITUATION_CARDS.find((card) => card.id === input.placeId);
  if (!place || EXAMPLE_PLACES.has(place.id)) return { scenario: null, problems: ['place'] };
  const character = record.character && typeof record.character === 'object' ? record.character as Record<string, unknown> : {};
  const name = clip(character.name, 60);
  const role = clip(character.role, 60);
  const person = situationGender({ gender: character.gender, name, role });
  const mission = clip(record.mission, 220) || place.mission;
  const nodesRaw = Array.isArray(record.nodes) ? record.nodes : [];
  const endingsRaw = Array.isArray(record.endings) ? record.endings : [];
  const vocabulary: SituationVocab[] = [];
  if (Array.isArray(record.vocabulary)) {
    for (const item of record.vocabulary) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const word = clip(row.word, 40);
      const meaning = clip(row.meaning, 120);
      const example = clip(row.example, 140);
      if (word && meaning && example) vocabulary.push({ word, meaning, example });
    }
  }
  const expressions = Array.isArray(record.expressions)
    ? record.expressions.map((item) => clip(item, 140)).filter(Boolean).slice(0, 6)
    : [];
  const art = pictures(place.id, name || 'The guide', person);
  const nodes = nodesRaw.slice(0, 8).flatMap((item, nodeIndex) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const id = slug(clip(row.id, 40), `n${nodeIndex + 1}`);
    const text = clip(row.text, 160);
    const optionsRaw = Array.isArray(row.options) ? row.options : [];
    const options = optionsRaw.slice(0, 3).flatMap((option, optionIndex) => {
      if (!option || typeof option !== 'object') return [];
      const choice = option as Record<string, unknown>;
      const replyQuality = quality(choice.quality);
      const reply = clip(choice.text, 100);
      const explanation = clip(choice.explanation, 240);
      const next = slug(clip(choice.next, 40), '');
      if (!replyQuality || !reply || !explanation || !next) return [];
      return [{
        id: slug(clip(choice.id, 40), `${id}-${optionIndex + 1}`),
        text: reply,
        quality: replyQuality,
        explanation,
        next,
      }];
    });
    if (!text || options.length !== 3) return [];
    return [{
      id,
      speaker: 'character' as const,
      text,
      audioKey: id,
      options: options as SituationScenario['nodes'][number]['options'],
    }];
  });
  const endings = endingsRaw.slice(0, 3).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const id = slug(clip(row.id, 40), '');
    const title = clip(row.title, 80);
    const summary = clip(row.summary, 280);
    if (!id || !title || !summary || typeof row.missionAchieved !== 'boolean') return [];
    return [{ id, title, missionAchieved: row.missionAchieved, summary }];
  });
  const startId = slug(clip(record.start, 40), nodes[0]?.id ?? '');
  const scenario: SituationScenario = {
    id: `daily-${input.day}-${input.level.toLowerCase()}`,
    situationId: 'daily',
    title: place.title,
    level: input.level,
    mission,
    character: {
      name: name || 'The guide',
      role: role || 'Staff',
      gender: person,
      portrait: art.portrait,
      portraitCredit: art.portraitCredit,
    },
    scene: art.scene,
    modes: { guided: true, writing: false, speaking: false },
    start: startId,
    nodes,
    endings,
    vocabulary: vocabulary.slice(0, 6),
    expressions,
  };
  const problems = dailySituationProblems(scenario, {
    placeId: place.id,
    avoidMissions: input.avoidMissions ?? [],
  });
  if (problems.length) return { scenario: null, problems };
  return { scenario };
}

export function dailySituationProblems(scenario: SituationScenario, input: {
  placeId: string;
  avoidMissions: readonly string[];
}): string[] {
  const problems: string[] = [];
  if (EXAMPLE_PLACES.has(input.placeId)) problems.push('example place');
  if (input.avoidMissions.some((item) => freshKey(item) === freshKey(scenario.mission))) problems.push('repeat mission');
  if (scenario.nodes.length !== 6) problems.push('nodes');
  if (scenario.endings.length !== 2) problems.push('endings');
  if (scenario.endings.filter((ending) => ending.missionAchieved).length !== 1) problems.push('success ending');
  const nodeIds = new Set(scenario.nodes.map((node) => node.id));
  const endingIds = new Set(scenario.endings.map((ending) => ending.id));
  if (nodeIds.size !== scenario.nodes.length) problems.push('repeated node');
  if (!nodeIds.has(scenario.start)) problems.push('start');
  if (scenario.vocabulary.length < 4) problems.push('vocabulary');
  if (new Set(scenario.vocabulary.map((item) => freshKey(item.meaning))).size !== scenario.vocabulary.length) problems.push('meanings');
  const heard = scenario.nodes.flatMap((node) => [node.text, ...node.options.map((option) => option.text)]).join('\n');
  for (const item of scenario.vocabulary) {
    if (!vocabularyWordAppears(heard, item.word)) problems.push(`word ${item.word}`);
  }
  if (scenario.nodes.filter((node) => node.text.includes('?')).length < 3) problems.push('questions');
  let correctSteps = 0;
  for (const node of scenario.nodes) {
    if (node.options.length !== 3) problems.push(`${node.id} options`);
    const qualities = node.options.map((option) => option.quality);
    if (QUALITIES.some((item) => !qualities.includes(item))) problems.push(`${node.id} qualities`);
    for (const option of node.options) {
      if (!nodeIds.has(option.next) && !endingIds.has(option.next)) problems.push(`${node.id} next`);
    }
    if (node.options.some((option) => option.quality === 'correct')) correctSteps += 1;
  }
  const reachable = new Set<string>();
  const queue = [scenario.start];
  while (queue.length) {
    const id = queue.shift();
    if (!id || reachable.has(id) || !nodeIds.has(id)) continue;
    reachable.add(id);
    scenario.nodes.find((node) => node.id === id)?.options.forEach((option) => queue.push(option.next));
  }
  if (scenario.nodes.some((node) => !reachable.has(node.id))) problems.push('unreachable');
  const correctPath: SituationTurn[] = [];
  let cursor = scenario.start;
  const trail = new Set<string>();
  while (nodeIds.has(cursor) && !trail.has(cursor) && correctPath.length < 8) {
    trail.add(cursor);
    const node = scenario.nodes.find((item) => item.id === cursor);
    const choice = node?.options.find((option) => option.quality === 'correct');
    if (!node || !choice) break;
    correctPath.push({
      nodeId: node.id,
      optionId: choice.id,
      text: choice.text,
      quality: choice.quality,
      explanation: choice.explanation,
    });
    cursor = choice.next;
  }
  if (correctPath.length < 6) problems.push('path');
  if (correctSteps < 6) problems.push('correct replies');
  if (situationQuiz(scenario, correctPath).length < 5) problems.push('quiz');
  return problems;
}

export async function generateDailySituation(input: {
  level: SituationLevel;
  day: string;
  recentPlaces: readonly string[];
  takenToday?: readonly string[];
  avoidMissions: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
  priorProblems?: readonly string[];
}): Promise<{ ok: true; scenario: SituationScenario; placeId: string; attempts: DailyAttempt[] } | { ok: false; problems: string[]; attempts: DailyAttempt[] }> {
  const place = chooseDailyPlace(input.day, input.level, input.recentPlaces, input.takenToday ?? []);
  if (!place) return { ok: false, problems: ['place'], attempts: [] };
  const attempts = input.attempts ?? DAILY_SITUATION_ATTEMPTS;
  const tried: DailyAttempt[] = [];
  let problems: string[] = dailySituationKeptProblems(input.priorProblems ?? []);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let raw = '';
    try {
      raw = await input.complete(dailySituationPrompt({
        level: input.level,
        placeTitle: place.title,
        placeMission: place.mission,
        avoidMissions: input.avoidMissions,
        corrections: dailySituationCorrections(problems),
      }));
    } catch {
      problems = ['model'];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    const parsed = parseDailySituation(raw, {
      day: input.day,
      level: input.level,
      placeId: place.id,
      avoidMissions: input.avoidMissions,
    });
    if (!parsed.scenario) {
      problems = dailySituationKeptProblems(parsed.problems);
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    tried.push({ attempt: attempt + 1, ok: true, problems: [] });
    return { ok: true, scenario: parsed.scenario, placeId: place.id, attempts: tried };
  }
  return { ok: false, problems, attempts: tried };
}

const ARCHIVE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LEVEL_ORDER: Record<SituationLevel, number> = { B1: 0, B2: 1, C1: 2 };

export type ArchivedDailyExample = {
  id: string;
  day: string;
  level: SituationLevel;
  title: string;
  mission: string;
  placeId: string;
  image: string;
  imageAlt: string;
  label: string;
  dateLabel: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asText(value: unknown, max = 280): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

export function isMadridDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** A generated visit becomes an example on the next Madrid day. */
export function isArchivedDailyDay(day: string, today: string): boolean {
  return isMadridDay(day) && isMadridDay(today) && day < today;
}

export function archiveExampleId(day: string, level: string): string {
  return `archive:${day}:${level}`;
}

export function archiveDayLabel(day: string): string {
  const match = day.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return day;
  const month = ARCHIVE_MONTHS[Number(match[2]) - 1] ?? match[2];
  return `${Number(match[3])} ${month} ${match[1]}`;
}

export function archiveExampleLabel(title: string, level: string, day: string): string {
  return `${title} · ${level} · ${archiveDayLabel(day)}`;
}

export function dailyPlaceIdFromTitle(title: string): string {
  return dailyPlaceCards().find((card) => card.title === title)?.id ?? '';
}

function optionQuality(value: unknown, correct: unknown): ReplyQuality | null {
  if (value === 'correct' || value === 'partial' || value === 'wrong') return value;
  if (correct === true) return 'correct';
  if (correct === false) return 'wrong';
  return null;
}

function storedNodes(raw: unknown): SituationScenario['nodes'] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return list.flatMap((item, nodeIndex) => {
    const row = asRecord(item);
    const id = asText(row.id, 40) || `n${nodeIndex + 1}`;
    const text = asText(row.text, 200);
    const optionsRaw = Array.isArray(row.options) ? row.options : [];
    const options = optionsRaw.slice(0, 3).flatMap((option, optionIndex) => {
      const choice = asRecord(option);
      const replyQuality = optionQuality(choice.quality, choice.correct);
      const reply = asText(choice.text, 140);
      const explanation = asText(choice.explanation, 280) || 'Keep the reply clear and polite.';
      const next = asText(choice.next, 40);
      if (!replyQuality || !reply || !next) return [];
      return [{
        id: asText(choice.id, 40) || `${id}-${optionIndex + 1}`,
        text: reply,
        quality: replyQuality,
        explanation,
        next,
      }];
    });
    if (!text || options.length !== 3) return [];
    return [{
      id,
      speaker: 'character' as const,
      text,
      audioKey: asText(row.audioKey, 80) || id,
      options: options as SituationScenario['nodes'][number]['options'],
    }];
  });
}

function storedEndings(raw: unknown): SituationScenario['endings'] {
  const list = Array.isArray(raw) ? raw : [];
  return list.flatMap((item, index) => {
    const row = asRecord(item);
    const id = asText(row.id, 40) || `ending-${index + 1}`;
    const title = asText(row.title, 80) || (row.missionAchieved === true || row.success === true ? 'Mission achieved' : 'Visit ended');
    const summary = asText(row.summary, 280) || title;
    const known = typeof row.missionAchieved === 'boolean' || row.success === true || row.success === false;
    if (!known && !asText(row.id, 40)) return [];
    const missionAchieved = row.missionAchieved === true || row.success === true;
    return [{ id, title, missionAchieved, summary }];
  });
}

function storedVocabulary(raw: unknown): SituationVocab[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const row = asRecord(item);
    const word = asText(row.word, 40);
    const meaning = asText(row.meaning, 120);
    const example = asText(row.example, 140) || word;
    if (!word || !meaning) return [];
    return [{ word, meaning, example }];
  }).slice(0, 6);
}

/** Turn a stored daily visit into a playable example without rewriting the row. */
export function playableStoredScenario(raw: unknown, input: {
  day: string;
  level: SituationLevel;
  placeId: string;
}): SituationScenario | null {
  const root = asRecord(raw);
  const nested = asRecord(root.scenario);
  const source = Array.isArray(root.nodes) || (root.nodes && typeof root.nodes === 'object')
    ? root
    : nested;
  const nodes = storedNodes(source.nodes);
  const endings = storedEndings(source.endings);
  if (!nodes.length || !endings.length) return null;
  const character = asRecord(source.character);
  const name = asText(character.name, 60) || 'The guide';
  const role = asText(character.role, 60) || 'Staff';
  const person = situationGender({ gender: character.gender, name, role });
  const placeId = dailyPlaceCards().some((card) => card.id === input.placeId)
    ? input.placeId
    : dailyPlaceIdFromTitle(asText(source.title, 80));
  if (!placeId) return null;
  const card = SITUATION_CARDS.find((item) => item.id === placeId);
  const start = asText(source.start, 40);
  const startId = nodes.some((node) => node.id === start) ? start : nodes[0].id;
  const scene = asRecord(source.scene);
  const scenario: SituationScenario = {
    id: asText(source.id, 80) || `daily-${input.day}-${input.level.toLowerCase()}`,
    situationId: 'archive',
    title: asText(source.title, 80) || card?.title || 'Real Life Situation',
    level: input.level,
    mission: asText(source.mission, 220) || card?.mission || 'Complete the visit.',
    character: {
      name,
      role,
      gender: person,
      portrait: asText(character.portrait, 180) || placePortrait(placeId, person),
      portraitCredit: asText(character.portraitCredit, 220) || `Portrait of ${name}.`,
    },
    scene: {
      image: asText(scene.image, 180) || placeScene(placeId),
      alt: asText(scene.alt, 160) || card?.imageAlt || 'A service counter.',
      credit: asText(scene.credit, 220) || 'Original scene generated for this prototype.',
    },
    modes: { guided: true, writing: false, speaking: false },
    start: startId,
    nodes,
    endings,
    vocabulary: storedVocabulary(source.vocabulary),
    expressions: Array.isArray(source.expressions)
      ? source.expressions.map((item) => asText(item, 140)).filter(Boolean).slice(0, 6)
      : [],
  };
  return withPlacePhotos(scenario, placeId);
}

export function storedDailyClips(payload: unknown): Record<string, string> {
  const clips = asRecord(asRecord(payload).clips);
  const ready: Record<string, string> = {};
  for (const [key, value] of Object.entries(clips)) {
    if (!/^[a-z0-9-]{1,80}$/.test(key)) continue;
    if (typeof value === 'string' && /^https?:\/\//i.test(value)) ready[key] = value;
  }
  return ready;
}

export function archivedDailyExample(input: {
  day: string;
  level: string;
  source: string;
  payload: unknown;
  today: string;
}): (ArchivedDailyExample & { scenario: SituationScenario; clips: Record<string, string> }) | null {
  if (input.source !== 'generated') return null;
  if (input.level !== 'B1' && input.level !== 'B2' && input.level !== 'C1') return null;
  if (!isArchivedDailyDay(input.day, input.today)) return null;
  const payload = asRecord(input.payload);
  const placeId = asText(payload.placeId, 40);
  const scenario = playableStoredScenario(payload.scenario ?? payload, {
    day: input.day,
    level: input.level,
    placeId,
  });
  if (!scenario) return null;
  const resolvedPlace = placeId || dailyPlaceIdFromTitle(scenario.title);
  const card = SITUATION_CARDS.find((item) => item.id === resolvedPlace);
  return {
    id: archiveExampleId(input.day, input.level),
    day: input.day,
    level: input.level,
    title: scenario.title,
    mission: scenario.mission,
    placeId: resolvedPlace,
    image: scenario.scene.image,
    imageAlt: scenario.scene.alt || card?.imageAlt || 'A service counter.',
    label: archiveExampleLabel(scenario.title, input.level, input.day),
    dateLabel: archiveDayLabel(input.day),
    scenario: { ...scenario, clips: storedDailyClips(payload) },
    clips: storedDailyClips(payload),
  };
}

export function sortArchivedDailyExamples<T extends { day: string; level: SituationLevel }>(examples: readonly T[]): T[] {
  return [...examples].sort((left, right) => {
    if (left.day !== right.day) return right.day.localeCompare(left.day);
    return LEVEL_ORDER[left.level] - LEVEL_ORDER[right.level];
  });
}
