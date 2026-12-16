import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, escapeSsml, spokenCharacterCount } from './azureSpeech.ts';
import { dailyAdventurePrompt, dailyLearnerName, dailyLineLimits, learnerNameIssue, parseDailyAdventure, placePlan, spokenLineIssue } from './dailyAdventure.ts';
import { adventureClips, type Adventure } from './situations/adventure.ts';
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

/**
 * A random place that is not an example, and not already used by another level today.
 * This level's own places from the last 60 days are skipped while another
 * place is free. Nine places cannot cover sixty days, so a full window falls
 * back to any place that is still free today. The saved row keeps the choice.
 */
export function chooseDailyPlace(
  day: string,
  level: string,
  recentPlaces: readonly string[],
  takenToday: readonly string[] = [],
  random: () => number = Math.random,
) {
  if (!day || !level) return null;
  const cards = dailyPlaceCards();
  const today = new Set(takenToday.map(freshKey));
  const freeToday = cards.filter((card) => !today.has(freshKey(card.id)) && !today.has(freshKey(card.title)));
  const pool = freeToday.length ? freeToday : [];
  if (!pool.length) return null;
  const used = new Set(recentPlaces.map(freshKey));
  const open = pool.filter((card) => !used.has(freshKey(card.id)) && !used.has(freshKey(card.title)));
  const choices = open.length ? open : pool;
  const roll = random();
  const index = Math.min(choices.length - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * choices.length)));
  return choices[index] ?? null;
}

/**
 * Three different places for the day, chosen from the date so parallel jobs
 * cannot give two levels the same place. A saved row keeps its place.
 */
export function assignDailyPlaces(
  day: string,
  recentByLevel: { B1: readonly string[]; B2: readonly string[]; C1: readonly string[] },
  saved: Partial<Record<SituationLevel, string>> = {},
): Record<SituationLevel, string> | null {
  const cards = dailyPlaceCards();
  const order = [...cards].sort((left, right) => {
    const diff = dayHash(day, left.id) - dayHash(day, right.id);
    return diff || left.id.localeCompare(right.id);
  });
  const assigned: Partial<Record<SituationLevel, string>> = {};
  const used = new Set<string>();
  for (const level of ['B1', 'B2', 'C1'] as const) {
    const placeId = saved[level];
    if (!placeId) continue;
    assigned[level] = placeId;
    used.add(freshKey(placeId));
  }
  for (const level of ['B1', 'B2', 'C1'] as const) {
    if (assigned[level]) continue;
    const recent = new Set(recentByLevel[level].map(freshKey));
    const pick = order.find((card) => !used.has(freshKey(card.id)) && !recent.has(freshKey(card.id)))
      ?? order.find((card) => !used.has(freshKey(card.id)));
    if (!pick) return null;
    assigned[level] = pick.id;
    used.add(freshKey(pick.id));
  }
  if (!assigned.B1 || !assigned.B2 || !assigned.C1) return null;
  return { B1: assigned.B1, B2: assigned.B2, C1: assigned.C1 };
}

function dayHash(day: string, salt: string): number {
  let hash = 0;
  for (const char of `${day}|${salt}`) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return hash;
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

/** Guided clips first, then the adventure. Keys do not overlap, so one map holds both. */
export function dailyClipList(input: { scenario?: SituationScenario | null; adventure?: Adventure | null }): { key: string; text: string; voice: string }[] {
  const clips: { key: string; text: string; voice: string }[] = [];
  const seen = new Set<string>();
  const add = (key: string, text: string, voice: string) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    clips.push({ key, text, voice });
  };
  if (input.scenario) {
    for (const clip of situationClips(input.scenario)) add(clip.key, clip.text, clip.voice);
  }
  if (input.adventure) {
    for (const clip of adventureClips(input.adventure)) {
      add(clip.key, clip.text, clip.voice === 'learner' ? AZURE_VOICE_MALE : AZURE_VOICE_FEMALE);
    }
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
  if (!/^[A-Za-z0-9-]{1,80}$/.test(key)) return null;
  return `${day}/${level}/${key}.mp3`;
}

export function dailySituationPublicUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${DAILY_SITUATION_BUCKET}/${path}`;
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function fullText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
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

export function dailySituationPrompt(input: {
  level: SituationLevel;
  placeTitle: string;
  placeMission: string;
  placeId?: string;
  day?: string;
  avoidMissions: readonly string[];
  problems?: readonly string[];
}): string {
  const plan = placePlan(input.placeId || '');
  const learner = dailyLearnerName(input.day || 'today', input.level);
  const tone = input.level === 'C1'
    ? 'C1: character lines of 16 to 28 words. Natural, idiomatic, educated English, with nuance and polite implication. Replies of 12 to 22 words. No corporate buzzwords such as synergy, leverage, delineate, paradigm, stakeholder, or utilize.'
    : input.level === 'B2'
      ? 'B2: character lines of 12 to 18 words. Polite and practical, with could you and I am afraid. Replies of 8 to 14 words. Simpler than C1, and no jargon.'
      : 'B1: character lines of 6 to 12 words. Everyday words. Replies of 4 to 10 words.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 12).map((item) => `- ${item}`).join('\n');
  const problems = (input.problems ?? []).filter(Boolean).slice(0, 8).join(', ');
  return `Write one English role-play for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The visit is about: ${input.placeMission}
The staff member is ${plan.name}, a woman, a ${plan.role}. Use that name and set character.gender to female.
The learner's name is ${learner}. The learner speaks in the first person. Do not write ${learner} in a reply except in "My name is ${learner}" or "I am ${learner}".
Finish every spoken line with a full stop or a question mark. Do not stop mid-word.
Do not set it in a bank, a restaurant, or an airport.
Return JSON only, with this shape:
{"mission":"","character":{"name":"${plan.name}","role":"${plan.role}","gender":"female"},"vocabulary":[{"word":"","meaning":"","example":""}],"expressions":["",""],"endings":[{"id":"done","title":"","missionAchieved":true,"summary":""},{"id":"stopped","title":"","missionAchieved":false,"summary":""}],"start":"n1","nodes":[{"id":"n1","text":"","options":[{"id":"n1-clear","text":"","quality":"correct","explanation":"","next":"n2"},{"id":"n1-possible","text":"","quality":"partial","explanation":"","next":"stopped"},{"id":"n1-problem","text":"","quality":"wrong","explanation":"","next":"stopped"}]}]}
Use exactly 6 nodes, ids n1 to n6. The correct reply on n1 through n5 leads to the next node. n6 leads to an ending. Each node has exactly 3 replies: correct, partial, and wrong. At least three character lines are questions. Include 4 vocabulary words that appear in the lines. Two endings only: one success, one stop.
${avoided ? `Do not repeat these missions:\n${avoided}\n` : ''}${problems ? `Fix these problems from the last try: ${problems}` : ''}`;
}

/** Turn model JSON into a playable visit. Pictures come from the place already on the site. */
export function parseDailySituation(raw: string, input: {
  day: string;
  level: SituationLevel;
  placeId: string;
  avoidMissions?: readonly string[];
  learnerName?: string;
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
  const name = fullText(character.name);
  const role = fullText(character.role);
  const person = situationGender({ gender: character.gender, name, role });
  const mission = fullText(record.mission) || place.mission;
  const nodesRaw = Array.isArray(record.nodes) ? record.nodes : [];
  const endingsRaw = Array.isArray(record.endings) ? record.endings : [];
  const vocabulary: SituationVocab[] = [];
  if (Array.isArray(record.vocabulary)) {
    for (const item of record.vocabulary) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const word = fullText(row.word);
      const meaning = fullText(row.meaning);
      const example = fullText(row.example);
      if (word && meaning && example) vocabulary.push({ word, meaning, example });
    }
  }
  const expressions = Array.isArray(record.expressions)
    ? record.expressions.map((item) => fullText(item)).filter(Boolean).slice(0, 6)
    : [];
  const art = pictures(place.id, name || 'The guide', person);
  const nodes = nodesRaw.slice(0, 8).flatMap((item, nodeIndex) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const id = slug(clip(row.id, 40), `n${nodeIndex + 1}`);
    const text = fullText(row.text);
    const optionsRaw = Array.isArray(row.options) ? row.options : [];
    const options = optionsRaw.slice(0, 3).flatMap((option, optionIndex) => {
      if (!option || typeof option !== 'object') return [];
      const choice = option as Record<string, unknown>;
      const replyQuality = quality(choice.quality);
      const reply = fullText(choice.text);
      const explanation = fullText(choice.explanation);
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
    const title = fullText(row.title);
    const summary = fullText(row.summary);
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
    learnerName: input.learnerName,
  });
  if (problems.length) return { scenario: null, problems };
  return { scenario };
}

export function dailySituationProblems(scenario: SituationScenario, input: {
  placeId: string;
  avoidMissions: readonly string[];
  learnerName?: string;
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
    const word = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\b${word}\\b`, 'i').test(heard)) problems.push(`word ${item.word}`);
  }
  if (scenario.nodes.filter((node) => node.text.includes('?')).length < 3) problems.push('questions');
  const lineLimits = dailyLineLimits(scenario.level);
  const staffWords = scenario.nodes.map((node) => node.text.split(/\s+/).filter(Boolean).length);
  const optionWords = scenario.nodes.flatMap((node) => node.options.map((option) => option.text.split(/\s+/).filter(Boolean).length));
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  if (scenario.level === 'B1' && (average(staffWords) > 14 || average(optionWords) > 12)) problems.push('too long');
  if (scenario.level === 'B2' && average(staffWords) > 20) problems.push('register');
  if (scenario.level === 'C1' && average(staffWords) < 16) problems.push('register');
  let correctSteps = 0;
  for (const node of scenario.nodes) {
    const staffIssue = spokenLineIssue(node.text, lineLimits.staff);
    if (staffIssue) problems.push(staffIssue);
    if (node.options.length !== 3) problems.push(`${node.id} options`);
    const qualities = node.options.map((option) => option.quality);
    if (QUALITIES.some((item) => !qualities.includes(item))) problems.push(`${node.id} qualities`);
    for (const option of node.options) {
      const optionIssue = spokenLineIssue(option.text, lineLimits.option);
      if (optionIssue) problems.push(optionIssue);
      if (input.learnerName && learnerNameIssue(option.text, input.learnerName)) problems.push('third person');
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

export type DailyFormat = 'both' | 'adventure' | 'linear';

export type DailyGeneration = {
  ok: true;
  format: DailyFormat;
  adventure: Adventure | null;
  scenario: SituationScenario | null;
  placeId: string;
  guidedFrom: 'model' | 'path' | '';
  guidedProblems: string[];
  adventureProblems: string[];
  attempts: DailyAttempt[];
} | { ok: false; problems: string[]; attempts: DailyAttempt[] };

/** Guided and adventure get the same number of tries. One call stays on the guided script. */
export function dailyAttemptSplit(attempts: number): { linear: number; adventure: number } {
  if (attempts <= 1) return { linear: 1, adventure: 0 };
  const each = Math.max(1, Math.floor(attempts / 2));
  return { linear: each, adventure: each };
}

/** A guided visit built from the adventure's clearest path, when the guided model call fails. */
export function guidedFromAdventure(adventure: Adventure, input: { day: string; placeId: string }): SituationScenario | null {
  const path: Adventure['nodes'] = [];
  let cursor = adventure.start;
  const seen = new Set<string>();
  while (path.length < 6 && cursor && !seen.has(cursor)) {
    const node = adventure.nodes.find((item) => item.id === cursor);
    if (!node) break;
    seen.add(cursor);
    path.push(node);
    const best = node.options.find((option) => option.quality === 'optimal') ?? node.options[0];
    cursor = best?.next ?? '';
  }
  if (path.length < 6) return null;
  let questions = path.filter((node) => node.text.includes('?')).length;
  const staff = path.map((node) => {
    let text = node.text.trim();
    if (!text.includes('?') && questions < 3) {
      text = `${text.replace(/[.!]+\s*$/, '')}?`;
      questions += 1;
    }
    return text;
  });
  const ids = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'];
  const nodes = path.map((node, index) => {
    const id = ids[index];
    const best = node.options.find((option) => option.quality === 'optimal') ?? node.options[0];
    const other = node.options.find((option) => option !== best);
    const correct = best?.text?.trim() || 'Yes, that is right.';
    let partial = other?.text?.trim() || 'I think so, but I am not sure.';
    if (partial === correct) partial = 'I think so, but I am not sure.';
    const wrong = 'I am not sure what to say.';
    const next = index === 5 ? 'done' : ids[index + 1];
    return {
      id,
      speaker: 'character' as const,
      text: staff[index],
      audioKey: id,
      options: [
        { id: `${id}-clear`, text: correct, quality: 'correct' as const, explanation: best?.review || 'This is the clearest reply.', next },
        { id: `${id}-possible`, text: partial, quality: 'partial' as const, explanation: other?.review || 'She can continue, but one fact is still missing.', next: 'stopped' },
        { id: `${id}-problem`, text: wrong, quality: 'wrong' as const, explanation: 'This does not answer her question.', next: 'stopped' },
      ] as SituationScenario['nodes'][number]['options'],
    };
  });
  const heard = nodes.flatMap((node) => [node.text, ...node.options.map((option) => option.text)]).join('\n');
  const vocabulary = adventure.vocabulary.filter((item) => new RegExp(`\\b${item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(heard));
  const used = new Set(vocabulary.map((item) => item.word.toLowerCase()));
  for (const word of heard.toLowerCase().match(/[a-z][a-z']{4,}/g) ?? []) {
    if (vocabulary.length >= 4) break;
    if (used.has(word)) continue;
    used.add(word);
    vocabulary.push({ word, meaning: `A word from this visit: ${word}.`, example: `We use ${word} here.` });
  }
  const plan = placePlan(input.placeId);
  const scenario: SituationScenario = {
    id: `daily-${input.day}-${adventure.level.toLowerCase()}`,
    situationId: 'daily',
    title: adventure.title,
    level: adventure.level,
    mission: adventure.briefing || plan.objectives[0]?.text || adventure.title,
    character: {
      name: plan.name,
      role: plan.role,
      gender: 'female',
      portrait: `/situations/${input.placeId}-female.jpg`,
      portraitCredit: `Portrait of ${plan.name} generated for this prototype. She is a fictional character, not a real person.`,
    },
    scene: adventure.scene,
    modes: { guided: true, writing: false, speaking: false },
    start: 'n1',
    nodes,
    endings: [
      { id: 'done', title: 'Visit complete', missionAchieved: true, summary: 'You finished the visit, and the main goal is done.' },
      { id: 'stopped', title: 'Not finished', missionAchieved: false, summary: 'A missing fact stopped the visit. The desk is still open.' },
    ],
    vocabulary: vocabulary.slice(0, 6),
    expressions: [nodes[0]?.options[0]?.text || 'Could you help me?'].filter(Boolean),
  };
  const problems = dailySituationProblems(scenario, { placeId: input.placeId, avoidMissions: [] });
  if (problems.length) return null;
  return scenario;
}

export async function generateDailySituation(input: {
  level: SituationLevel;
  day: string;
  recentPlaces: readonly string[];
  takenToday?: readonly string[];
  avoidMissions: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
  placeId?: string;
}): Promise<DailyGeneration> {
  const place = input.placeId
    ? dailyPlaceCards().find((card) => card.id === input.placeId) ?? null
    : chooseDailyPlace(input.day, input.level, input.recentPlaces, input.takenToday ?? []);
  if (!place) return { ok: false, problems: ['place'], attempts: [] };
  const split = dailyAttemptSplit(input.attempts ?? DAILY_SITUATION_ATTEMPTS);
  const learner = dailyLearnerName(input.day, input.level);
  const tried: DailyAttempt[] = [];
  const context = {
    day: input.day,
    level: input.level,
    placeId: place.id,
    avoidMissions: input.avoidMissions,
    learnerName: learner,
  };
  let scenario: SituationScenario | null = null;
  let adventure: Adventure | null = null;
  let linearProblems: string[] = [];
  let adventureProblems: string[] = [];
  let guidedFrom: 'model' | 'path' | '' = '';
  const note = (ok: boolean, problems: string[]) => {
    tried.push({ attempt: tried.length + 1, ok, problems });
  };
  for (let index = 0; index < split.linear && !scenario; index += 1) {
    try {
      const raw = await input.complete(dailySituationPrompt({
        level: input.level,
        day: input.day,
        placeId: place.id,
        placeTitle: place.title,
        placeMission: place.mission,
        avoidMissions: [...input.avoidMissions, ...linearProblems],
        problems: linearProblems,
      }));
      const parsed = parseDailySituation(raw, context);
      if (parsed.scenario) {
        scenario = parsed.scenario;
        guidedFrom = 'model';
        note(true, []);
      } else {
        linearProblems = parsed.problems.slice(0, 8);
        note(false, linearProblems);
      }
    } catch {
      linearProblems = ['model'];
      note(false, linearProblems);
    }
  }
  for (let index = 0; index < split.adventure && !adventure; index += 1) {
    try {
      const raw = await input.complete(dailyAdventurePrompt({
        level: input.level,
        day: input.day,
        placeId: place.id,
        placeTitle: place.title,
        placeMission: scenario?.mission || place.mission,
        sameVisit: scenario?.mission,
        avoidMissions: input.avoidMissions,
        problems: adventureProblems,
      }));
      const parsed = parseDailyAdventure(raw, context);
      if (parsed.adventure) {
        adventure = parsed.adventure;
        note(true, []);
      } else {
        adventureProblems = parsed.problems.slice(0, 8);
        note(false, adventureProblems);
      }
    } catch {
      adventureProblems = ['model'];
      note(false, adventureProblems);
    }
  }
  if (!scenario && adventure) {
    scenario = guidedFromAdventure(adventure, { day: input.day, placeId: place.id });
    if (scenario) guidedFrom = 'path';
  }
  const staff = placePlan(place.id);
  const character = {
    name: staff.name,
    role: staff.role,
    gender: 'female' as const,
    portrait: `/situations/${place.id}-female.jpg`,
    portraitCredit: `Portrait of ${staff.name} generated for this prototype. She is a fictional character, not a real person.`,
  };
  if (scenario) scenario = { ...scenario, character: { ...scenario.character, ...character } };
  if (adventure) adventure = { ...adventure, character };
  if (!scenario && !adventure) {
    return { ok: false, problems: [...linearProblems, ...adventureProblems].slice(0, 8), attempts: tried };
  }
  const format: DailyFormat = scenario && adventure ? 'both' : adventure ? 'adventure' : 'linear';
  return {
    ok: true,
    format,
    adventure,
    scenario,
    placeId: place.id,
    guidedFrom,
    guidedProblems: scenario && guidedFrom === 'model' ? [] : linearProblems,
    adventureProblems: adventure ? [] : adventureProblems,
    attempts: tried,
  };
}
