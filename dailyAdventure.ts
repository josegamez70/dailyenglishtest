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
  role: string;
  care: boolean;
  complication: string;
  objectives: { id: string; text: string; main?: boolean }[];
};

const PLACE_PLANS: Record<string, PlacePlan> = {
  pharmacy: {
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
  if (level === 'C1') {
    return [
      { id: 'arrive', timeout: 1, options: [
        { quality: 'optimal', next: 'twist', sets: ['main'] },
        { quality: 'acceptable', next: 'aim' },
        { quality: 'needs-clarification', next: 'aim' },
      ] },
      { id: 'aim', timeout: 0, options: [
        { quality: 'optimal', next: 'twist', sets: ['main'] },
        { quality: 'acceptable', next: 'aim-clear' },
      ] },
      { id: 'aim-clear', timeout: 0, options: [
        { quality: 'optimal', next: 'twist', sets: ['main'] },
        { quality: 'acceptable', next: 'twist', sets: ['main'] },
      ] },
      { id: 'twist', timeout: 1, complication: true, options: [
        { quality: 'optimal', next: 'terms' },
        { quality: 'acceptable', next: 'twist-talk' },
        { quality: 'needs-clarification', next: 'twist-talk' },
      ] },
      { id: 'twist-talk', timeout: 0, options: [
        { quality: 'optimal', next: 'terms', sets: ['extra'] },
        { quality: 'acceptable', next: 'hard-step' },
      ] },
      { id: 'hard-step', timeout: 0, options: [
        { quality: 'optimal', next: 'hard-note' },
        { quality: 'acceptable', next: 'hard-note' },
      ] },
      { id: 'hard-note', timeout: 0, options: [
        { quality: 'optimal', next: 'close-hard' },
        { quality: 'acceptable', next: 'close-hard' },
      ] },
      { id: 'terms', timeout: 1, options: [
        { quality: 'optimal', next: 'agree', sets: ['extra'] },
        { quality: 'acceptable', next: 'agree', sets: ['extra'] },
        { quality: 'ineffective', next: 'terms-fix' },
      ] },
      { id: 'terms-fix', timeout: 0, options: [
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
        { quality: 'optimal', next: 'done', sets: ['finish'] },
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
        { quality: 'needs-clarification', next: 'which' },
      ] },
      { id: 'which', timeout: 0, options: [
        { quality: 'optimal', next: 'book', sets: ['main'] },
        { quality: 'acceptable', next: 'which-more' },
      ] },
      { id: 'which-more', timeout: 0, options: [
        { quality: 'optimal', next: 'book', sets: ['main'] },
        { quality: 'acceptable', next: 'book', sets: ['main'] },
      ] },
      { id: 'book', timeout: 1, options: [
        { quality: 'optimal', next: 'change', sets: ['extra'] },
        { quality: 'acceptable', next: 'change', sets: ['extra'] },
        { quality: 'ineffective', next: 'book-fix' },
      ] },
      { id: 'book-fix', timeout: 0, options: [
        { quality: 'optimal', next: 'change', sets: ['extra'] },
        { quality: 'acceptable', next: 'change', sets: ['extra'] },
      ] },
      { id: 'change', timeout: 1, complication: true, options: [
        { quality: 'optimal', next: 'plan' },
        { quality: 'acceptable', next: 'change-help' },
        { quality: 'needs-clarification', next: 'change-help' },
      ] },
      { id: 'change-help', timeout: 0, options: [
        { quality: 'optimal', next: 'plan', sets: ['finish'] },
        { quality: 'acceptable', next: 'late-step' },
      ] },
      { id: 'late-step', timeout: 0, options: [
        { quality: 'optimal', next: 'wrap-late' },
        { quality: 'acceptable', next: 'wrap-late' },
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
        { quality: 'optimal', next: 'done', sets: ['finish'] },
        { quality: 'acceptable', next: 'partial', sets: ['finish'] },
        { quality: 'ineffective', next: 'failed' },
      ] },
    ];
  }
  return [
    { id: 'hello', timeout: 1, options: [
      { quality: 'optimal', next: 'details', sets: ['main'] },
      { quality: 'acceptable', next: 'clarify' },
      { quality: 'needs-clarification', next: 'clarify' },
    ] },
    { id: 'clarify', timeout: 0, options: [
      { quality: 'optimal', next: 'details', sets: ['main'] },
      { quality: 'acceptable', next: 'details', sets: ['main'] },
    ] },
    { id: 'details', timeout: 1, options: [
      { quality: 'optimal', next: 'record', sets: ['extra'] },
      { quality: 'acceptable', next: 'record', sets: ['extra'] },
      { quality: 'ineffective', next: 'details-again' },
    ] },
    { id: 'details-again', timeout: 0, options: [
      { quality: 'optimal', next: 'record', sets: ['extra'] },
      { quality: 'acceptable', next: 'record', sets: ['extra'] },
    ] },
    { id: 'record', timeout: 0, options: [
      { quality: 'optimal', next: 'hitch' },
      { quality: 'acceptable', next: 'hitch-help' },
    ] },
    { id: 'hitch', timeout: 1, complication: true, listening: true, options: [
      { quality: 'optimal', next: 'confirm' },
      { quality: 'acceptable', next: 'hitch-help' },
      { quality: 'ineffective', next: 'hitch-help' },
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
      { quality: 'optimal', next: 'done', sets: ['finish'] },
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

function limits(level: SituationLevel): { staff: number; option: number } {
  if (level === 'C1') return { staff: 180, option: 130 };
  if (level === 'B2') return { staff: 140, option: 100 };
  return { staff: 100, option: 70 };
}

function nodeText(record: Record<string, unknown>, id: string, level: SituationLevel): { text: string; options: { text: string; review: string }[] } | null {
  const raw = nodesOf(record)[id];
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const max = limits(level);
  const text = clip(row.text, max.staff) || clip(row.line, max.staff) || clip(row.speech, max.staff);
  const optionsRaw = Array.isArray(row.options) ? row.options : [];
  const options = optionsRaw.map((item) => {
    if (typeof item === 'string') return { text: clip(item, max.option), review: '' };
    if (!item || typeof item !== 'object') return { text: '', review: '' };
    const option = item as Record<string, unknown>;
    return { text: clip(option.text, max.option), review: clip(option.review, 180) };
  });
  return { text, options };
}

function listeningOf(record: Record<string, unknown>): AdventureListening | null {
  const raw = record.listening;
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const prompt = clip(row.prompt, 120);
  const choices = Array.isArray(row.choices) ? row.choices.map((item) => clip(item, 80)).filter(Boolean).slice(0, 3) : [];
  while (choices.length < 3) choices.push(`Choice ${choices.length + 1}`);
  let answer = clip(row.answer, 80);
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
}): string {
  const plan = placePlan(input.placeId || '');
  const learner = dailyLearnerName(input.day || 'today', input.level);
  const graph = shape(input.level);
  const max = limits(input.level);
  const tone = input.level === 'C1'
    ? 'C1: longer sentences, precise vocabulary, and polite nuance. The complication is subtle, not a trick. Do not sound stiff.'
    : input.level === 'B2'
      ? 'B2: polite natural English, with connectors such as could you and I am afraid. One practical complication.'
      : 'B1: short everyday sentences, mostly under 12 words. Simple language is correct. The complication is obvious.';
  const care = plan.care
    ? 'This is a medical visit. Never refuse care, and never say the learner is denied treatment. A failed path only means a detail is still missing, and the desk is still open.'
    : 'A failed path means the main goal is not finished yet. The place is still open.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 8).map((item) => `- ${item}`).join('\n');
  const problems = (input.problems ?? []).filter(Boolean).slice(0, 8).join(', ');
  const slots = graph.map((node) => `${node.id} (${node.options.length} options${node.complication ? ', only after the change' : ''}${node.id.startsWith('close') || node.id.startsWith('wrap') ? ', closing line for this path only' : ''})`).join('; ');
  const objectives = plan.objectives.map((item) => `${item.id}${item.main ? ' main' : ''}: ${item.text}`).join('; ');
  return `Write one branching English conversation for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The staff member is a woman, a ${plan.role}. The visit is about: ${input.placeMission}
The learner's name is ${learner}. When a line needs the learner's name, write ${learner}. Never write brackets, [Your Name], or any template placeholder.
Do not set it in a bank, a restaurant, or an airport.
${care}
The complication to use: ${plan.complication}
Objectives, use these ids: ${objectives}.
Return JSON only, with "format":"adventure".
Include briefing, character {name, role, gender female}, objectives with those ids, vocabulary (4 words that appear in the spoken lines), expressions, listening {prompt, 3 choices, answer}, complication, summaries {done, partial, failed}, and nodes.
Node ids for this level only: ${slots}.
The two closing nodes are different endings. Each closing line must follow what happened on the path that reaches it. Do not greet again there.
Each option is {"text":"","review":""}. The first option is the clearest, the next is acceptable, and a third is weaker. Staff lines under ${max.staff} characters. Options under ${max.option} characters.
${avoided ? `Do not repeat these missions:\n${avoided}\n` : ''}${problems ? `Fix these problems from the last try: ${problems}` : ''}`;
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
  const character = record.character && typeof record.character === 'object' ? record.character as Record<string, unknown> : {};
  const name = clip(character.name, 60) || 'Maya Chen';
  const role = clip(character.role, 60) || 'Staff';
  const art = {
    portrait: `/situations/${place.id}-female.jpg`,
    portraitCredit: `Portrait of ${name} generated for this prototype. She is a fictional character, not a real person.`,
    scene: {
      image: `/situations/${place.id}.jpg`,
      alt: place.imageAlt,
      credit: 'Original scene generated for this prototype. It is not a stock photo.',
    },
  };
  const plan = placePlan(place.id);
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
  for (const node of graph) {
    const filled = nodeText(record, node.id, input.level);
    if (!filled || !filled.text) {
      problems.push(`${node.id} text`);
      continue;
    }
    if (filled.options.length < node.options.length || filled.options.slice(0, node.options.length).some((option) => !option.text)) {
      problems.push(`${node.id} options`);
      continue;
    }
    spoken.push(filled.text);
    drafts.push({
      id: node.id,
      text: filled.text,
      timeout: node.timeout,
      complication: node.complication ? (clip(record.complication, 80) || plan.complication.slice(0, 80)) : undefined,
      listening: node.listening ? listeningOf(record) ?? undefined : undefined,
      options: node.options.map((slot, index) => {
        const option = filled.options[index];
        spoken.push(option.text);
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
  if (spoken.some((line) => PLACEHOLDER.test(line))) problems.push('placeholder');
  if (!spoken.some((line) => line.includes(learner))) problems.push('learner name');
  const closing = drafts.filter((node) => /close|wrap/.test(node.id));
  if (closing.length >= 2 && closing[0].text === closing[1].text) problems.push('closing lines');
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
  const vocabulary = Array.isArray(record.vocabulary) ? record.vocabulary.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const word = clip(row.word, 40);
    const meaning = clip(row.meaning, 120);
    const example = clip(row.example, 140);
    if (!word || !meaning || !example) return [];
    return [{ word, meaning, example }];
  }).slice(0, 6) : [];
  if (vocabulary.length < 4) problems.push('vocabulary');
  const heard = spoken.join('\n');
  for (const item of vocabulary) {
    const word = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\b${word}\\b`, 'i').test(heard)) problems.push(`word ${item.word}`);
  }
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
