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

/** The same branching shape as the Hospital example. The model writes the lines, not the paths. */
const SHAPE: NodeShape[] = [
  { id: 'open', timeout: 1, options: [
    { quality: 'optimal', next: 'name', sets: ['clinic'] },
    { quality: 'acceptable', next: 'detail' },
    { quality: 'needs-clarification', next: 'detail' },
  ] },
  { id: 'detail', timeout: 0, options: [
    { quality: 'optimal', next: 'name', sets: ['clinic'] },
    { quality: 'acceptable', next: 'name', sets: ['clinic'] },
  ] },
  { id: 'name', timeout: 1, options: [
    { quality: 'optimal', next: 'proof', sets: ['name'] },
    { quality: 'acceptable', next: 'proof', sets: ['name'] },
    { quality: 'ineffective', next: 'nameAgain' },
  ] },
  { id: 'nameAgain', timeout: 0, options: [
    { quality: 'optimal', next: 'proof', sets: ['name'] },
    { quality: 'acceptable', next: 'proof', sets: ['name'] },
  ] },
  { id: 'proof', timeout: 1, options: [
    { quality: 'optimal', next: 'snag' },
    { quality: 'acceptable', next: 'snag' },
    { quality: 'needs-clarification', next: 'proofHelp' },
  ] },
  { id: 'proofHelp', timeout: 0, options: [
    { quality: 'optimal', next: 'snag', sets: ['clinic', 'name'] },
    { quality: 'acceptable', next: 'snag', sets: ['name'] },
  ] },
  { id: 'snag', timeout: 1, complication: true, options: [
    { quality: 'optimal', next: 'place' },
    { quality: 'acceptable', next: 'fix' },
    { quality: 'needs-clarification', next: 'fix' },
  ] },
  { id: 'fix', timeout: 0, options: [
    { quality: 'optimal', next: 'place', sets: ['name'] },
    { quality: 'acceptable', next: 'place' },
  ] },
  { id: 'place', timeout: 1, listening: true, options: [
    { quality: 'optimal', next: 'close', sets: ['seat'] },
    { quality: 'acceptable', next: 'closeWrong' },
    { quality: 'ineffective', next: 'closeWrong' },
  ] },
  { id: 'close', timeout: 0, options: [
    { quality: 'optimal', next: 'done', sets: ['seat'] },
    { quality: 'acceptable', next: 'partial' },
  ] },
  { id: 'closeWrong', timeout: 1, options: [
    { quality: 'optimal', next: 'done', sets: ['seat'] },
    { quality: 'acceptable', next: 'partial', sets: ['seat'] },
    { quality: 'ineffective', next: 'failed' },
  ] },
];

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

function nodeText(record: Record<string, unknown>, id: string): { text: string; options: { text: string; review: string }[] } | null {
  const raw = nodesOf(record)[id];
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  const text = clip(row.text, 140) || clip(row.line, 140) || clip(row.speech, 140);
  const optionsRaw = Array.isArray(row.options) ? row.options : [];
  const options = optionsRaw.map((item) => {
    if (typeof item === 'string') return { text: clip(item, 90), review: '' };
    if (!item || typeof item !== 'object') return { text: '', review: '' };
    const option = item as Record<string, unknown>;
    return { text: clip(option.text, 90), review: clip(option.review, 180) };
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
  avoidMissions: readonly string[];
  problems?: readonly string[];
}): string {
  const tone = input.level === 'C1'
    ? 'Natural C1 English. The difficulty is nuance and vocabulary, not stiff formality.'
    : input.level === 'B2'
      ? 'Natural B2 English. One real complication.'
      : 'Short, clear B1 sentences. Simple language is not a mistake.';
  const care = /doctor|hospital|pharmac/i.test(`${input.placeTitle} ${input.placeMission}`)
    ? 'This is a medical visit. Never refuse care, and never say the learner is denied treatment. A failed path only means a name or a place is still missing, and the desk is still open.'
    : 'A failed path means the main goal is not finished yet. The place is still open.';
  const avoided = input.avoidMissions.filter(Boolean).slice(0, 8).map((item) => `- ${item}`).join('\n');
  const problems = (input.problems ?? []).filter(Boolean).slice(0, 8).join(', ');
  const slots = SHAPE.map((node) => `${node.id}: ${node.options.length} options`).join('; ');
  return `Write one branching English conversation for a learner at ${input.level}. ${tone}
The place is ${input.placeTitle}. The visit is about: ${input.placeMission}
Do not set it in a bank, a restaurant, or an airport.
The staff member is a woman. Use a fictional full name. character.gender must be female.
${care}
Return JSON only, with "format":"adventure".
Include briefing (one or two sentences, no best answers), character {name, role, gender}, objectives (exactly 3: id clinic with main true, id name, id seat), vocabulary (4 items with word, meaning, example; each word must appear in a spoken line), expressions (3 short lines), listening {prompt, choices of 3, answer equal to one choice}, complication (a short change, such as a move or a new time), summaries {done, partial, failed}, and nodes.
Node ids and option counts are fixed: ${slots}.
Put nodes in an object keyed by those ids, not an array. Example:
{"format":"adventure","briefing":"You need help at the desk.","character":{"name":"Maya Chen","role":"Receptionist","gender":"female"},"objectives":[{"id":"clinic","text":"Say why you came.","main":true},{"id":"name","text":"Give your name."},{"id":"seat","text":"Wait where she says."}],"complication":"The desk has moved.","listening":{"prompt":"Where should you wait?","choices":["By the window","At the door","Outside"],"answer":"By the window"},"summaries":{"done":"You are on the list.","partial":"One step is still open.","failed":"The desk is still open if you give your name."},"vocabulary":[{"word":"appointment","meaning":"a booked time","example":"I have an appointment."}],"expressions":["Could you help me?"],"nodes":{"open":{"text":"Good morning. How can I help?","options":[{"text":"I have an appointment.","review":"You named the visit."},{"text":"I need some help.","review":"She still needs the reason."},{"text":"I am not sure.","review":"She cannot find the booking from that."}]}}}
Copy every node id. open, name, proof, snag, place, and closeWrong have 3 options. The others have 2.
Each option is {"text":"","review":""}. review is one sentence for the results screen, not a label like "A strong reply".
The first option is the clearest line, the next is acceptable, and a third, when present, is weaker or needs a clarification. Every line must be something a person could really say.
Keep each staff line under 120 characters and each option under 80 characters.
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
  const problems: string[] = [];
  const drafts: NodeDraft[] = [];
  const spoken: string[] = [];
  for (const shape of SHAPE) {
    const filled = nodeText(record, shape.id);
    if (!filled || !filled.text) {
      problems.push(`${shape.id} text`);
      continue;
    }
    if (filled.options.length < shape.options.length || filled.options.slice(0, shape.options.length).some((option) => !option.text)) {
      problems.push(`${shape.id} options`);
      continue;
    }
    spoken.push(filled.text);
    drafts.push({
      id: shape.id,
      text: filled.text,
      timeout: shape.timeout,
      complication: shape.complication ? (clip(record.complication, 80) || 'Something at the desk has changed.') : undefined,
      listening: shape.listening ? listeningOf(record) ?? undefined : undefined,
      options: shape.options.map((slot, index) => {
        const option = filled.options[index];
        spoken.push(option.text);
        return {
          text: option.text,
          quality: slot.quality,
          next: slot.next,
          sets: slot.sets,
          review: option.review || 'This line leaves out a fact she still needs.',
        };
      }),
    });
  }
  if (problems.length) return { adventure: null, problems };
  const objectivesRaw = Array.isArray(record.objectives) ? record.objectives : [];
  const objectiveText = new Map<string, string>();
  for (const item of objectivesRaw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = clip(row.id, 20);
    const text = clip(row.text, 120);
    if (id && text) objectiveText.set(id, text);
  }
  const objectives = [
    { id: 'clinic', text: objectiveText.get('clinic') || 'Tell her what you came for.', main: true },
    { id: 'name', text: objectiveText.get('name') || 'Give your name.', main: false },
    { id: 'seat', text: objectiveText.get('seat') || 'Finish in the place she names.', main: false },
  ];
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
    start: 'open',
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

export function adventureClipCount(): number {
  return SHAPE.reduce((sum, node) => sum + 1 + node.options.length, 0);
}

export function sampleAdventureCharacters(adventure: Adventure): number {
  return adventureCharacters(adventure);
}

export function sampleAdventureClipCount(adventure: Adventure): number {
  return adventureClips(adventure).length;
}
