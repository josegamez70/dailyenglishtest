import { buildNodes, type NodeDraft } from './situations/adventureBuild.ts';
import { adventureCharacters, adventureClips, checkAdventure, type Adventure, type AdventureListening, type AdventureQuality } from './situations/adventure.ts';
import { SITUATION_CARDS } from './situations/catalog.ts';
import type { SituationLevel } from './situations/types.ts';

/** A date the preview may generate. Tonight's real day is never this value. */
export const DAILY_ADVENTURE_REHEARSAL_DAY = '2099-01-15';

const EXAMPLE_PLACES = new Set(['bank', 'restaurant', 'airport']);

type Slot = {
  quality: AdventureQuality;
  next: string;
  sets?: string[];
};

type NodeShape = {
  id: string;
  timeout: number;
  complication?: boolean;
  listening?: boolean;
  options: Slot[];
};

const LEARNER_NAMES = ['Alex', 'Sam', 'Jordan', 'Riley', 'Casey', 'Taylor'] as const;

const PLACEHOLDER = /\[[^\]]+\]|\{[^}]+\}|\bplaceholder\b|\byour name\b/i;

type PlacePlan = {
  name: string;
  role: string;
  care: boolean;
  complication: string;
  objectives: { id: string; text: string; main?: boolean }[];
};

const PLACE_PLANS: Record<string, PlacePlan> = {
  pharmacy: {
    name: 'Rosa Diaz',
    role: 'pharmacist',
    care: true,
    complication: 'The usual medicine is unavailable or would make the learner drowsy. Offer a real alternative. Do not refuse care.',
    objectives: [
      { id: 'symptom', text: 'Say what is wrong.', main: true },
      { id: 'medicine', text: 'Agree a suitable medicine.' },
      { id: 'counter', text: 'Finish at the right counter.' },
    ],
  },
  doctor: {
    name: 'Ana Costa',
    role: 'doctor',
    care: true,
    complication: 'The next step is a test or a later appointment, not a refusal. The visit still continues.',
    objectives: [
      { id: 'symptom', text: 'Describe the symptom.', main: true },
      { id: 'history', text: 'Give the useful background.' },
      { id: 'next', text: 'Leave knowing the next step.' },
    ],
  },
  hospital: {
    name: 'Maya Chen',
    role: 'receptionist',
    care: true,
    complication: 'The clinic desk has moved or the list is under another name. Care is not refused.',
    objectives: [
      { id: 'clinic', text: 'Name the clinic.', main: true },
      { id: 'booking', text: 'Give the appointment details.' },
      { id: 'waiting', text: 'Wait where the nurse can call you.' },
    ],
  },
  hotel: {
    name: 'Laura Bennett',
    role: 'receptionist',
    care: false,
    complication: 'The booked room type has changed, or breakfast is at a different time. The stay can still go ahead.',
    objectives: [
      { id: 'booking', text: 'Give the booking name and date.', main: true },
      { id: 'room', text: 'Sort out the room.' },
      { id: 'key', text: 'Leave with the check-in done.' },
    ],
  },
  travel: {
    name: 'Elena Vargas',
    role: 'travel agent',
    care: false,
    complication: 'One detail of the trip has changed, such as the time or the hotel. The booking can still be made.',
    objectives: [
      { id: 'trip', text: 'Say where and when you want to go.', main: true },
      { id: 'budget', text: 'Give the practical limit.' },
      { id: 'confirm', text: 'Leave with the booking clear.' },
    ],
  },
  university: {
    name: 'Elena Ruiz',
    role: 'student office adviser',
    care: false,
    complication: 'The deadline or the form has changed. The request can still be made.',
    objectives: [
      { id: 'course', text: 'Name the course or the form.', main: true },
      { id: 'deadline', text: 'Deal with the date.' },
      { id: 'office', text: 'Leave knowing where to go next.' },
    ],
  },
  car: {
    name: 'Nora Ellis',
    role: 'rental agent',
    care: false,
    complication: 'The booked car is a different model, or the insurance needs a decision. The rental can still happen.',
    objectives: [
      { id: 'booking', text: 'Identify the booking.', main: true },
      { id: 'insurance', text: 'Decide the insurance.' },
      { id: 'pickup', text: 'Leave with the keys or the next step.' },
    ],
  },
  interview: {
    name: 'Hannah Cole',
    role: 'interviewer',
    care: false,
    complication: 'One question is more specific than expected. The interview still continues.',
    objectives: [
      { id: 'role', text: 'Show you understand the role.', main: true },
      { id: 'experience', text: 'Give a relevant example.' },
      { id: 'close', text: 'End the interview clearly.' },
    ],
  },
  shopping: {
    name: 'Mia Santos',
    role: 'shop assistant',
    care: false,
    complication: 'The size or the colour is unavailable. Another real option is on the shelf.',
    objectives: [
      { id: 'item', text: 'Say what you are looking for.', main: true },
      { id: 'fit', text: 'Sort out the size or the fit.' },
      { id: 'pay', text: 'Finish the purchase or the return.' },
    ],
  },
};

/** Same learner on every retry for this day and level. */
export function dailyLearnerName(day: string, level: string): string {
  let hash = 0;
  const value = `${day}|${level}|learner`;
  for (const char of value) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return LEARNER_NAMES[hash % LEARNER_NAMES.length];
}

export function placePlan(placeId: string): PlacePlan {
  return PLACE_PLANS[placeId] ?? {
    name: 'Maya Chen',
    role: 'staff member',
    care: false,
    complication: 'One practical detail has changed. The visit can still be finished.',
    objectives: [
      { id: 'purpose', text: 'Say what you came for.', main: true },
      { id: 'detail', text: 'Give the detail she asks for.' },
      { id: 'finish', text: 'Leave with the visit finished.' },
    ],
  };
}

function shape(level: SituationLevel): NodeShape[] {
  // Three different graphs. Shortest path is 6 turns, longest stays under 10.
  // B1: ask first, then an obvious hitch that is also the listening turn.
  // B2: settle the request, then a separate change, then a listening plan.
  // C1: the change arrives before the terms, and the listening turn comes after.
  if (level === 'C1') {
    return [
      { id: 'arrive', timeout: 1, options: [
        { quality: 'optimal', next: 'twist', sets: ['main'] },
        { quality: 'acceptable', next: 'aim' },
      ] },
      { id: 'aim', timeout: 0, options: [
        { quality: 'optimal', next: 'twist', sets: ['main'] },
        { quality: 'acceptable', next: 'twist', sets: ['main'] },
      ] },
      { id: 'twist', timeout: 1, complication: true, options: [
        { quality: 'optimal', next: 'terms' },
        { quality: 'needs-clarification', next: 'twist-talk' },
      ] },
      { id: 'twist-talk', timeout: 0, options: [
        { quality: 'optimal', next: 'terms', sets: ['extra'] },
        { quality: 'acceptable', next: 'terms' },
      ] },
      { id: 'terms', timeout: 0, options: [
        { quality: 'optimal', next: 'agree', sets: ['extra'] },
        { quality: 'acceptable', next: 'agree', sets: ['extra'] },
      ] },
      { id: 'agree', timeout: 0, listening: true, options: [
        { quality: 'optimal', next: 'confirm' },
        { quality: 'acceptable', next: 'confirm' },
      ] },
      { id: 'confirm', timeout: 0, options: [
        { quality: 'optimal', next: 'close-plain', sets: ['finish'] },
        { quality: 'acceptable', next: 'close-hard' },
      ] },
      { id: 'close-plain', timeout: 0, options: [
        { quality: 'optimal', next: 'done', sets: ['finish'] },
        { quality: 'acceptable', next: 'partial' },
      ] },
      { id: 'close-hard', timeout: 1, options: [
        { quality: 'acceptable', next: 'partial', sets: ['finish'] },
        { quality: 'ineffective', next: 'failed' },
      ] },
    ];
  }
  if (level === 'B2') {
    return [
      { id: 'greet', timeout: 1, options: [
        { quality: 'optimal', next: 'book', sets: ['main'] },
        { quality: 'acceptable', next: 'which' },
      ] },
      { id: 'which', timeout: 0, options: [
        { quality: 'optimal', next: 'book', sets: ['main'] },
        { quality: 'acceptable', next: 'book', sets: ['main'] },
      ] },
      { id: 'book', timeout: 0, options: [
        { quality: 'optimal', next: 'change', sets: ['extra'] },
        { quality: 'acceptable', next: 'change', sets: ['extra'] },
      ] },
      { id: 'change', timeout: 1, complication: true, options: [
        { quality: 'optimal', next: 'plan' },
        { quality: 'needs-clarification', next: 'change-help' },
      ] },
      { id: 'change-help', timeout: 0, options: [
        { quality: 'optimal', next: 'plan', sets: ['finish'] },
        { quality: 'acceptable', next: 'plan' },
      ] },
      { id: 'plan', timeout: 0, listening: true, options: [
        { quality: 'optimal', next: 'note' },
        { quality: 'acceptable', next: 'note' },
      ] },
      { id: 'note', timeout: 0, options: [
        { quality: 'optimal', next: 'wrap-clear', sets: ['finish'] },
        { quality: 'acceptable', next: 'wrap-late' },
      ] },
      { id: 'wrap-clear', timeout: 0, options: [
        { quality: 'optimal', next: 'done', sets: ['finish'] },
        { quality: 'acceptable', next: 'partial' },
      ] },
      { id: 'wrap-late', timeout: 1, options: [
        { quality: 'acceptable', next: 'partial', sets: ['finish'] },
        { quality: 'ineffective', next: 'failed' },
      ] },
    ];
  }
  return [
    { id: 'hello', timeout: 1, options: [
      { quality: 'optimal', next: 'ask', sets: ['main'] },
      { quality: 'needs-clarification', next: 'clarify' },
    ] },
    { id: 'clarify', timeout: 0, options: [
      { quality: 'optimal', next: 'ask', sets: ['main'] },
      { quality: 'acceptable', next: 'ask', sets: ['main'] },
    ] },
    { id: 'ask', timeout: 0, options: [
      { quality: 'optimal', next: 'record', sets: ['extra'] },
      { quality: 'acceptable', next: 'record', sets: ['extra'] },
    ] },
    { id: 'record', timeout: 0, options: [
      { quality: 'optimal', next: 'hitch' },
      { quality: 'acceptable', next: 'hitch' },
    ] },
    { id: 'hitch', timeout: 1, complication: true, listening: true, options: [
      { quality: 'optimal', next: 'confirm' },
      { quality: 'needs-clarification', next: 'hitch-help' },
    ] },
    { id: 'hitch-help', timeout: 0, options: [
      { quality: 'optimal', next: 'confirm', sets: ['finish'] },
      { quality: 'acceptable', next: 'confirm' },
    ] },
    { id: 'confirm', timeout: 0, options: [
      { quality: 'optimal', next: 'close-clear', sets: ['finish'] },
      { quality: 'acceptable', next: 'close-muddy' },
    ] },
    { id: 'close-clear', timeout: 0, options: [
      { quality: 'optimal', next: 'done', sets: ['finish'] },
      { quality: 'acceptable', next: 'partial' },
    ] },
    { id: 'close-muddy', timeout: 1, options: [
      { quality: 'acceptable', next: 'partial', sets: ['finish'] },
      { quality: 'ineffective', next: 'failed' },
    ] },
  ];
}

/** The graph for this level. B1, B2, and C1 do not share node ids. */
export function adventureShape(level: SituationLevel): NodeShape[] {
  return shape(level);
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

const BUZZWORDS = /\b(synergy|synergies|delineate|delineates|leverage|leverages|utilize|utilizes|paradigm|stakeholder|stakeholders|bandwidth|ideate|operationalize|circle back|touch base|deep dive|low-hanging)\b/i;

/** A spoken line must be a finished sentence, not a slice that stops mid-word. */
export function spokenLineIssue(text: string, max: number): 'too long' | 'cut off' | 'buzzword' | null {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || line.length > max) return line.length > max ? 'too long' : 'cut off';
  if (BUZZWORDS.test(line)) return 'buzzword';
  if (!/[.?!]["']?$/.test(line)) return 'cut off';
  if (/[A-Za-z]-$/.test(line)) return 'cut off';
  return null;
}

/** The learner may say their name only to introduce themselves. */
export function learnerNameIssue(line: string, name: string): boolean {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!new RegExp(`\\b${safe}\\b`, 'i').test(line)) return false;
  const rest = line.replace(new RegExp(`\\b(?:I am|I'm|My name is)\\s+${safe}\\b`, 'gi'), '');
  return new RegExp(`\\b${safe}\\b`, 'i').test(rest);
}

function nodesOf(record: Record<string, unknown>): Record<string, unknown> {
  const nodes = record.nodes;
  if (Array.isArray(nodes)) {
    const map: Record<string, unknown> = {};
    for (const item of nodes) {
      if (!item || typeof item !== 'object') continue;
      const id = clip((item as Record<string, unknown>).id, 40);
      if (id) map[id] = item;
    }
    return map;
  }
  return nodes && typeof nodes === 'object' ? nodes as Record<string, unknown> : {};
}

export function dailyLineLimits(level: SituationLevel): { staff: number; option: number } {
  if (level === 'C1') return { staff: 320, option: 240 };
  if (level === 'B2') return { staff: 220, option: 180 };
  return { staff: 140, option: 110 };
}

function plain(value: unknown): string {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim();
  if (!value || typeof value !== 'object') return '';
  const row = value as Record<string, unknown>;
  for (const key of ['en', 'text', 'line', 'speech']) {
    if (typeof row[key] === 'string' && row[key].trim()) return row[key].replace(/\s+/g, ' ').trim();
  }
  return '';
}

function words(value: string): number {
  return value.split(/\s+/).filter(Boolean).length;
}

function nodeText(record: Record<string, unknown>, id: string): { text: string; full: string; options: { text: string; full: string; review: string }[] } | null {
  const raw = nodesOf(record)[id];
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const full = plain(row.text) || plain(row.line) || plain(row.speech) || plain(row.en);
  const text = full;
  const optionsRaw = Array.isArray(row.options) ? row.options : Array.isArray(row.choices) ? row.choices : Array.isArray(row.replies) ? row.replies : [];
  const options = optionsRaw.map((item) => {
    if (typeof item === 'string') {
      const optionFull = plain(item);
      return { text: optionFull, full: optionFull, review: '' };
    }
    if (!item || typeof item !== 'object') return { text: '', full: '', review: '' };
    const option = item as Record<string, unknown>;
    const optionFull = plain(option.text) || plain(option.line) || plain(option.en) || plain(option.speech);
    return { text: optionFull, full: optionFull, review: plain(option.review) };
  });
  return { text, full, options };
}

function listeningOf(record: Record<string, unknown>): AdventureListening | null {
  const raw = record.listening;
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const prompt = plain(row.prompt);
  const choices = Array.isArray(row.choices) ? row.choices.map((item) => plain(item)).filter(Boolean).slice(0, 3) : [];
  while (choices.length < 3) choices.push(`Choice ${choices.length + 1}.`);
  let answer = plain(row.answer);
  if (!choices.includes(answer)) answer = choices[0];
  return { prompt: prompt || 'What did she ask you to do?', choices: choices as [string, string, string], answer };
}

export function dailyAdventurePrompt(input: {
  level: SituationLevel;
  placeTitle: string;
  placeMission: string;
  placeId?: string;
  day?: string;
  avoidMissions: readonly string[];
  problems?: readonly string[];
  /** The guided script's mission, so both formats are the same visit. */
  sameVisit?: string;
}): string {
  const plan = placePlan(input.placeId || '');
  const learner = dailyLearnerName(input.day || 'today', input.level);
  const graph = shape(input.level);
  const tone = input.level === 'C1'
    ? 'C1: staff lines of 16 to 28 words. Natural, idiomatic, educated English, with real nuance and polite implication. Options are 12 to 22 words. Do not use corporate buzzwords such as synergy, leverage, delineate, paradigm, stakeholder, or utilize.'
    : input.level === 'B2'
      ? 'B2: staff lines of 12 to 18 words. Polite and practical, with could you and I am afraid. Options are 8 to 14 words. One clear everyday problem. Simpler than C1, and no jargon.'
      : 'B1: staff lines of 6 to 12 words. Everyday words only. Options are 4 to 10 words. The change is obvious, and the learner can answer it in one short line.';
  const care = plan.care
    ? 'This is a medical visit. Never refuse care, and never say the learner is denied treatment. A failed path only means a detail is still missing, and the desk is still open.'
    : 'A failed path means the main goal is not finished yet. The place is still open.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 8).map((item) => `- ${item}`).join('\n');
  const problems = (input.problems ?? []).filter(Boolean).slice(0, 8).join(', ');
  const flow = input.level === 'C1'
    ? 'The change is heard before the terms are agreed. The listening question comes after the terms.'
    : input.level === 'B2'
      ? 'The request is settled first. The change comes next, and the listening question is a later planning turn.'
      : 'The learner states the request first. The change and the listening question are the same later turn.';
  const objectives = plan.objectives.map((item) => `${item.id}${item.main ? ' main' : ''}: ${item.text}`).join('; ');
  const nodes = graph.map((node) => {
    const options = node.options.map(() => '{"text":"REPLACE","review":"REPLACE"}').join(',');
    return `"${node.id}":{"text":"REPLACE","options":[${options}]}`;
  }).join(',');
  const objectiveJson = plan.objectives.map((item) => `{"id":"${item.id}","text":"REPLACE"${item.main ? ',"main":true' : ''}}`).join(',');
  return `Write one branching English conversation for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The staff member is ${plan.name}, a woman, a ${plan.role}. Use that name for her. The visit is about: ${input.placeMission}
${input.sameVisit ? `This is the same visit as the guided conversation. Keep this mission: ${input.sameVisit}` : ''}
The learner's name is ${learner}. The learner speaks in the first person (I, me, my). Do not write ${learner} in a learner line except in "My name is ${learner}" or "I am ${learner}". Never write brackets, [Your Name], braces, or any template placeholder.
Finish every spoken line with a full stop or a question mark. Do not stop mid-word. Do not write a line longer than the word counts above.
Do not set it in a bank, a restaurant, or an airport.
${care}
The complication to use, in the words of this place: ${plan.complication}
${flow}
Objectives for this place only: ${objectives}. Do not use clinic, name, or seat unless that id is in this list.
Return this JSON only. Keep every node id and the same number of options. Replace every REPLACE with a real sentence. The word REPLACE must not remain.
The two closing nodes are different endings. Each closing line must follow what happened on that path. Do not greet again there.
Each vocabulary word must appear as a whole word in a staff line or an option.
{"format":"adventure","briefing":"REPLACE","character":{"name":"REPLACE","role":"${plan.role}","gender":"female"},"objectives":[${objectiveJson}],"vocabulary":[{"word":"REPLACE","meaning":"REPLACE","example":"REPLACE"},{"word":"REPLACE","meaning":"REPLACE","example":"REPLACE"},{"word":"REPLACE","meaning":"REPLACE","example":"REPLACE"},{"word":"REPLACE","meaning":"REPLACE","example":"REPLACE"}],"expressions":["REPLACE"],"listening":{"prompt":"REPLACE","choices":["REPLACE","REPLACE","REPLACE"],"answer":"REPLACE"},"complication":"REPLACE","summaries":{"done":"REPLACE","partial":"REPLACE","failed":"REPLACE"},"nodes":{${nodes}}}
${avoided ? `Do not repeat these missions:\n${avoided}\n` : ''}${problems ? `Fix these problems from the last try: ${problems}` : ''}`;
}

const VOCAB_SKIP = new Set(['about', 'after', 'again', 'could', 'please', 'there', 'their', 'would', 'should', 'hello', 'thanks', 'thank', 'today', 'something', 'with', 'your', 'have', 'this', 'that', 'from', 'they', 'them', 'what', 'when', 'where', 'which', 'need', 'want', 'just', 'like', 'going', 'really', 'still', 'right', 'because']);

function wordHeard(word: string, heard: string): boolean {
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${safe}\\b`, 'i').test(heard);
}

/** Keeps vocabulary that is actually spoken, and fills the rest from those lines. */
function vocabularyFrom(raw: unknown, heard: string): { word: string; meaning: string; example: string }[] {
  const kept: { word: string; meaning: string; example: string }[] = [];
  const used = new Set<string>();
  const rows = Array.isArray(raw) ? raw : [];
  for (const item of rows) {
    if (!item || typeof item !== 'object' || kept.length >= 6) continue;
    const row = item as Record<string, unknown>;
    const word = clip(row.word, 40);
    const meaning = clip(row.meaning, 120);
    const example = clip(row.example, 140);
    const key = word.toLowerCase();
    if (!word || !meaning || !example || used.has(key)) continue;
    if (PLACEHOLDER.test(`${word} ${meaning} ${example}`) || /\bREPLACE\b/.test(`${word} ${meaning} ${example}`)) continue;
    if (!wordHeard(word, heard)) continue;
    used.add(key);
    kept.push({ word, meaning, example });
  }
  const found = heard.toLowerCase().match(/[a-z][a-z']{4,}/g) ?? [];
  for (const word of found) {
    if (kept.length >= 4) break;
    if (VOCAB_SKIP.has(word) || used.has(word)) continue;
    if (LEARNER_NAMES.some((name) => name.toLowerCase() === word)) continue;
    used.add(word);
    const sentence = heard.split('\n').find((line) => wordHeard(word, line)) || heard;
    kept.push({ word, meaning: 'Used in this visit.', example: clip(sentence, 140) });
  }
  return kept;
}

export function parseDailyAdventure(raw: string, input: {
  day: string;
  level: SituationLevel;
  placeId: string;
  avoidMissions?: readonly string[];
}): { adventure: Adventure } | { adventure: null; problems: string[] } {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return { adventure: null, problems: ['json'] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return { adventure: null, problems: ['json'] };
  }
  if (!parsed || typeof parsed !== 'object') return { adventure: null, problems: ['json'] };
  const record = parsed as Record<string, unknown>;
  if (record.format !== 'adventure' && !(record.nodes && typeof record.nodes === 'object' && !Array.isArray(record.nodes))) {
    return { adventure: null, problems: ['format'] };
  }
  const place = SITUATION_CARDS.find((card) => card.id === input.placeId);
  if (!place || EXAMPLE_PLACES.has(place.id)) return { adventure: null, problems: ['place'] };
  const plan = placePlan(place.id);
  const name = plan.name;
  const role = plan.role;
  const art = {
    portrait: `/situations/${place.id}-female.jpg`,
    portraitCredit: `Portrait of ${name} generated for this prototype. She is a fictional character, not a real person.`,
    scene: {
      image: `/situations/${place.id}.jpg`,
      alt: place.imageAlt,
      credit: 'Original scene generated for this prototype. It is not a stock photo.',
    },
  };
  const graph = shape(input.level);
  const learner = dailyLearnerName(input.day, input.level);
  const objectiveIds = {
    main: plan.objectives.find((item) => item.main)?.id || plan.objectives[0].id,
    extra: plan.objectives.find((item) => !item.main)?.id || plan.objectives[1].id,
    finish: plan.objectives[plan.objectives.length - 1].id,
  };
  const problems: string[] = [];
  const drafts: NodeDraft[] = [];
  const spoken: string[] = [];
  const fullLines: string[] = [];
  const staffWords: number[] = [];
  const optionWords: number[] = [];
  for (const node of graph) {
    const filled = nodeText(record, node.id);
    if (!filled || !filled.text) {
      problems.push(`${node.id} text`);
      continue;
    }
    if (filled.options.length < node.options.length || filled.options.slice(0, node.options.length).some((option) => !option.text)) {
      problems.push(`${node.id} options`);
      continue;
    }
    const staffIssue = spokenLineIssue(filled.full, dailyLineLimits(input.level).staff);
    if (staffIssue) {
      problems.push(staffIssue);
      continue;
    }
    const optionIssue = filled.options.slice(0, node.options.length).map((option) => spokenLineIssue(option.full, dailyLineLimits(input.level).option)).find(Boolean);
    if (optionIssue) {
      problems.push(optionIssue);
      continue;
    }
    if (filled.options.slice(0, node.options.length).some((option) => learnerNameIssue(option.full, learner))) {
      problems.push('third person');
      continue;
    }
    spoken.push(filled.text);
    fullLines.push(filled.full);
    staffWords.push(words(filled.full));
    drafts.push({
      id: node.id,
      text: filled.text,
      timeout: node.timeout,
      complication: node.complication ? (plain(record.complication) || plan.complication) : undefined,
      listening: node.listening ? listeningOf(record) ?? undefined : undefined,
      options: node.options.map((slot, index) => {
        const option = filled.options[index];
        spoken.push(option.text);
        fullLines.push(option.full);
        optionWords.push(words(option.full));
        return {
          text: option.text,
          quality: slot.quality,
          next: slot.next,
          sets: slot.sets?.map((set) => objectiveIds[set as keyof typeof objectiveIds] || set),
          review: option.review || 'This line leaves out a fact she still needs.',
        };
      }),
    });
  }
  if (problems.length) return { adventure: null, problems };
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  if (fullLines.some((line) => PLACEHOLDER.test(line) || /\bREPLACE\b/.test(line))) problems.push('placeholder');
  const staffAverage = average(staffWords);
  const optionAverage = average(optionWords);
  if (input.level === 'B1' && (staffAverage > 14 || optionAverage > 12)) problems.push('too long');
  if (input.level === 'B2' && staffAverage > 20) problems.push('register');
  if (input.level === 'C1' && staffAverage < 16) problems.push('register');
  const closing = drafts.filter((node) => /close|wrap/.test(node.id));
  if (closing.length >= 2 && closing[0].text.trim().toLowerCase() === closing[1].text.trim().toLowerCase()) problems.push('closing lines');
  if (closing.some((node) => /^(hi|hello|good morning|good afternoon|good evening)\b/i.test(node.text))) problems.push('closing lines');
  const objectivesRaw = Array.isArray(record.objectives) ? record.objectives : [];
  const objectiveText = new Map<string, string>();
  for (const item of objectivesRaw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = clip(row.id, 24);
    const text = clip(row.text, 120);
    if (id && text) objectiveText.set(id, text);
  }
  const objectives = plan.objectives.map((item) => ({
    id: item.id,
    text: objectiveText.get(item.id) || item.text,
    main: Boolean(item.main),
  }));
  const heard = spoken.join('\n');
  const vocabulary = vocabularyFrom(record.vocabulary, heard);
  if (vocabulary.length < 4) problems.push('vocabulary');
  const expressions = Array.isArray(record.expressions)
    ? record.expressions.map((item) => clip(item, 140)).filter(Boolean).slice(0, 6)
    : [];
  const summaries = record.summaries && typeof record.summaries === 'object' ? record.summaries as Record<string, unknown> : {};
  const adventure: Adventure = {
    id: `daily-${input.day}-${input.level.toLowerCase()}`,
    situationId: place.id,
    level: input.level,
    title: place.title,
    briefing: clip(record.briefing, 220) || place.mission,
    character: {
      name,
      role,
      gender: 'female',
      portrait: art.portrait,
      portraitCredit: art.portraitCredit,
    },
    scene: art.scene,
    objectives,
    start: graph[0].id,
    nodes: buildNodes(`daily-${input.level.toLowerCase()}`, drafts),
    outcomes: [
      { id: 'done', kind: 'accomplished', title: 'MISSION ACCOMPLISHED', summary: clip(summaries.done, 280) || 'You finished the visit, and the main goal is done.' },
      { id: 'partial', kind: 'partial', title: 'PARTIALLY COMPLETED', summary: clip(summaries.partial, 280) || 'Part of the visit is done. You can still ask for what is missing.' },
      { id: 'failed', kind: 'failed', title: 'FAILED', summary: clip(summaries.failed, 280) || 'The main goal is not finished. The desk is still open if you give the missing detail.' },
    ],
    vocabulary,
    expressions: expressions.length ? expressions : ['Could you help me with that?'],
  };
  const structural = checkAdventure(adventure);
  const avoided = (input.avoidMissions ?? []).some((item) => item.trim().toLowerCase() === adventure.briefing.trim().toLowerCase());
  if (avoided) problems.push('repeat mission');
  if (structural.length || problems.length) return { adventure: null, problems: [...problems, ...structural].slice(0, 8) };
  return { adventure };
}

/** Three levels a day, using the fixed tree. Kept under the free 500,000 characters a month. */
export function dailyAdventureMonthlyEstimate(charsPerLevel: number) {
  const situations = 31 * 3;
  const characters = charsPerLevel * situations;
  return {
    situations,
    characters,
    requests: adventureClipCount() * situations,
    freeCharacters: 500_000,
    withinFreeTier: characters < 500_000,
  };
}

export function adventureClipCount(level: SituationLevel = 'B1'): number {
  return shape(level).reduce((sum, node) => sum + 1 + node.options.length, 0);
}

export function sampleAdventureCharacters(adventure: Adventure): number {
  return adventureCharacters(adventure);
}

export function sampleAdventureClipCount(adventure: Adventure): number {
  return adventureClips(adventure).length;
}
