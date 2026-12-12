import { AZURE_VOICE_FEMALE, AZURE_VOICE_MALE, escapeSsml, spokenCharacterCount } from './azureSpeech.ts';
import { dailyAdventurePrompt, parseDailyAdventure } from './dailyAdventure.ts';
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

export type PastDailyAdventure = {
  day: string;
  level: SituationLevel;
  title: string;
  placeId: string;
  adventure: Adventure;
  clips: Record<string, string>;
};

/** Adventure rows from earlier days. Today's visit and older straight-line rows stay out. */
export function pastDailyAdventures(
  rows: readonly { madrid_day?: string; level?: string; payload?: unknown }[],
  today: string,
): PastDailyAdventure[] {
  const items: PastDailyAdventure[] = [];
  for (const row of rows) {
    const day = String(row.madrid_day ?? '').slice(0, 10);
    const level = row.level === 'B1' || row.level === 'B2' || row.level === 'C1' ? row.level : null;
    if (!day || !level || day >= today) continue;
    const payload = row.payload && typeof row.payload === 'object' ? row.payload as Record<string, unknown> : {};
    if (payload.format !== 'adventure' || !payload.adventure || typeof payload.adventure !== 'object') continue;
    const adventure = payload.adventure as Adventure;
    const clips = payload.clips && typeof payload.clips === 'object' ? payload.clips as Record<string, string> : {};
    items.push({
      day,
      level,
      title: adventure.title || 'Situation',
      placeId: typeof payload.placeId === 'string' ? payload.placeId : adventure.situationId,
      adventure,
      clips,
    });
  }
  return items.sort((left, right) => right.day.localeCompare(left.day) || left.level.localeCompare(right.level));
}

export function pastAdventureLabel(entry: PastDailyAdventure): string {
  const [year, month, date] = entry.day.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const name = months[Number(month) - 1] ?? month;
  return `${Number(date)} ${name} ${year} · ${entry.title} · ${entry.level}`;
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

/** Adventure visits always use Ava for the desk and Andrew for the learner. */
export function dailyClipList(input: { scenario?: SituationScenario | null; adventure?: Adventure | null }): { key: string; text: string; voice: string }[] {
  if (input.adventure) {
    return adventureClips(input.adventure).map((clip) => ({
      key: clip.key,
      text: clip.text,
      voice: clip.voice === 'learner' ? AZURE_VOICE_MALE : AZURE_VOICE_FEMALE,
    }));
  }
  if (input.scenario) return situationClips(input.scenario);
  return [];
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
  avoidMissions: readonly string[];
}): string {
  const tone = input.level === 'C1'
    ? 'Formal, precise English. One written detail belongs in the mission.'
    : input.level === 'B2'
      ? 'Polite, natural English with one problem to solve.'
      : 'Short, clear B1 sentences.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 12).map((item) => `- ${item}`).join('\n');
  return `Write one English role-play for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The visit is about: ${input.placeMission}
Do not set it in a bank, a restaurant, or an airport.
The character works there. Use a fictional full name and set character.gender to male or female.
Return JSON only, with this shape:
{"mission":"","character":{"name":"","role":"","gender":"female"},"vocabulary":[{"word":"","meaning":"","example":""}],"expressions":["",""],"endings":[{"id":"done","title":"","missionAchieved":true,"summary":""},{"id":"stopped","title":"","missionAchieved":false,"summary":""}],"start":"n1","nodes":[{"id":"n1","text":"","options":[{"id":"n1-clear","text":"","quality":"correct","explanation":"","next":"n2"},{"id":"n1-possible","text":"","quality":"partial","explanation":"","next":"stopped"},{"id":"n1-problem","text":"","quality":"wrong","explanation":"","next":"stopped"}]}]}
Use exactly 6 nodes, ids n1 to n6. The correct reply on n1 through n5 leads to the next node. n6 leads to an ending. Each node has exactly 3 replies: correct, partial, and wrong. At least three character lines are questions. Include 4 vocabulary words that appear in the lines. Two endings only: one success, one stop. Keep each character line under 140 characters and each reply under 90 characters.
${avoided ? `Do not repeat these missions:\n${avoided}` : ''}`;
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
    const word = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\b${word}\\b`, 'i').test(heard)) problems.push(`word ${item.word}`);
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

export type DailyGeneration = {
  ok: true;
  format: 'adventure' | 'linear';
  adventure: Adventure | null;
  scenario: SituationScenario | null;
  placeId: string;
  attempts: DailyAttempt[];
} | { ok: false; problems: string[]; attempts: DailyAttempt[] };

export async function generateDailySituation(input: {
  level: SituationLevel;
  day: string;
  recentPlaces: readonly string[];
  takenToday?: readonly string[];
  avoidMissions: readonly string[];
  complete: (prompt: string) => Promise<string>;
  attempts?: number;
}): Promise<DailyGeneration> {
  const place = chooseDailyPlace(input.day, input.level, input.recentPlaces, input.takenToday ?? []);
  if (!place) return { ok: false, problems: ['place'], attempts: [] };
  const attempts = input.attempts ?? DAILY_SITUATION_ATTEMPTS;
  const tried: DailyAttempt[] = [];
  let problems: string[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const fallback = attempt === attempts - 1;
    let raw = '';
    try {
      raw = await input.complete(fallback
        ? dailySituationPrompt({
          level: input.level,
          placeTitle: place.title,
          placeMission: place.mission,
          avoidMissions: [...input.avoidMissions, ...problems],
        })
        : dailyAdventurePrompt({
          level: input.level,
          placeTitle: place.title,
          placeMission: place.mission,
          avoidMissions: input.avoidMissions,
          problems,
        }));
    } catch {
      problems = ['model'];
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    const context = {
      day: input.day,
      level: input.level,
      placeId: place.id,
      avoidMissions: input.avoidMissions,
    };
    if (!fallback) {
      const adventure = parseDailyAdventure(raw, context);
      if (adventure.adventure) {
        tried.push({ attempt: attempt + 1, ok: true, problems: [] });
        return { ok: true, format: 'adventure', adventure: adventure.adventure, scenario: null, placeId: place.id, attempts: tried };
      }
      problems = adventure.problems.slice(0, 8);
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    const parsed = parseDailySituation(raw, context);
    if (!parsed.scenario) {
      problems = (fallback ? parsed.problems : problems).slice(0, 8);
      tried.push({ attempt: attempt + 1, ok: false, problems });
      continue;
    }
    tried.push({ attempt: attempt + 1, ok: true, problems: [] });
    return { ok: true, format: 'linear', adventure: null, scenario: parsed.scenario, placeId: place.id, attempts: tried };
  }
  return { ok: false, problems, attempts: tried };
}
