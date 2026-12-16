import { withOutcomes, type NodeDraft } from './adventureBuild.ts';
import { adventureClips, type Adventure, type AdventureListening, type AdventureQuality } from './adventure.ts';
import { replyAudioKey } from './engine.ts';
import type { SituationLevel, SituationScenario } from './types.ts';
import { ADVENTURE_LINES, GUIDED_LINES, type AdventureLines, type GuidedLines } from './exampleLines.ts';

type Slot = { quality: AdventureQuality; next: string; sets?: Array<'main' | 'extra' | 'finish'> };

type Shape = {
  id: string;
  timeout: number;
  complication?: boolean;
  listening?: boolean;
  options: Slot[];
};

const CREDIT = 'Original scene generated for this prototype. It is not a stock photo.';

function shape(level: SituationLevel): Shape[] {
  if (level === 'C1') {
    return [
      { id: 'arrive', timeout: 1, options: [{ quality: 'optimal', next: 'twist', sets: ['main'] }, { quality: 'acceptable', next: 'aim' }] },
      { id: 'aim', timeout: 0, options: [{ quality: 'optimal', next: 'twist', sets: ['main'] }, { quality: 'acceptable', next: 'twist', sets: ['main'] }] },
      { id: 'twist', timeout: 1, complication: true, options: [{ quality: 'optimal', next: 'terms' }, { quality: 'needs-clarification', next: 'twist-talk' }] },
      { id: 'twist-talk', timeout: 0, options: [{ quality: 'optimal', next: 'terms', sets: ['extra'] }, { quality: 'acceptable', next: 'terms' }] },
      { id: 'terms', timeout: 0, options: [{ quality: 'optimal', next: 'agree', sets: ['extra'] }, { quality: 'acceptable', next: 'agree', sets: ['extra'] }] },
      { id: 'agree', timeout: 0, listening: true, options: [{ quality: 'optimal', next: 'confirm' }, { quality: 'acceptable', next: 'confirm' }] },
      { id: 'confirm', timeout: 0, options: [{ quality: 'optimal', next: 'close-plain', sets: ['finish'] }, { quality: 'acceptable', next: 'close-hard' }] },
      { id: 'close-plain', timeout: 0, options: [{ quality: 'optimal', next: 'done', sets: ['finish'] }, { quality: 'acceptable', next: 'partial' }] },
      { id: 'close-hard', timeout: 1, options: [{ quality: 'acceptable', next: 'partial', sets: ['finish'] }, { quality: 'ineffective', next: 'failed' }] },
    ];
  }
  if (level === 'B2') {
    return [
      { id: 'greet', timeout: 1, options: [{ quality: 'optimal', next: 'book', sets: ['main'] }, { quality: 'acceptable', next: 'which' }] },
      { id: 'which', timeout: 0, options: [{ quality: 'optimal', next: 'book', sets: ['main'] }, { quality: 'acceptable', next: 'book', sets: ['main'] }] },
      { id: 'book', timeout: 0, options: [{ quality: 'optimal', next: 'change', sets: ['extra'] }, { quality: 'acceptable', next: 'change', sets: ['extra'] }] },
      { id: 'change', timeout: 1, complication: true, options: [{ quality: 'optimal', next: 'plan' }, { quality: 'needs-clarification', next: 'change-help' }] },
      { id: 'change-help', timeout: 0, options: [{ quality: 'optimal', next: 'plan', sets: ['finish'] }, { quality: 'acceptable', next: 'plan' }] },
      { id: 'plan', timeout: 0, listening: true, options: [{ quality: 'optimal', next: 'note' }, { quality: 'acceptable', next: 'note' }] },
      { id: 'note', timeout: 0, options: [{ quality: 'optimal', next: 'wrap-clear', sets: ['finish'] }, { quality: 'acceptable', next: 'wrap-late' }] },
      { id: 'wrap-clear', timeout: 0, options: [{ quality: 'optimal', next: 'done', sets: ['finish'] }, { quality: 'acceptable', next: 'partial' }] },
      { id: 'wrap-late', timeout: 1, options: [{ quality: 'acceptable', next: 'partial', sets: ['finish'] }, { quality: 'ineffective', next: 'failed' }] },
    ];
  }
  return [
    { id: 'hello', timeout: 1, options: [{ quality: 'optimal', next: 'ask', sets: ['main'] }, { quality: 'needs-clarification', next: 'clarify' }] },
    { id: 'clarify', timeout: 0, options: [{ quality: 'optimal', next: 'ask', sets: ['main'] }, { quality: 'acceptable', next: 'ask', sets: ['main'] }] },
    { id: 'ask', timeout: 0, options: [{ quality: 'optimal', next: 'record', sets: ['extra'] }, { quality: 'acceptable', next: 'record', sets: ['extra'] }] },
    { id: 'record', timeout: 0, options: [{ quality: 'optimal', next: 'hitch' }, { quality: 'acceptable', next: 'hitch' }] },
    { id: 'hitch', timeout: 1, complication: true, listening: true, options: [{ quality: 'optimal', next: 'confirm' }, { quality: 'needs-clarification', next: 'hitch-help' }] },
    { id: 'hitch-help', timeout: 0, options: [{ quality: 'optimal', next: 'confirm', sets: ['finish'] }, { quality: 'acceptable', next: 'confirm' }] },
    { id: 'confirm', timeout: 0, options: [{ quality: 'optimal', next: 'close-clear', sets: ['finish'] }, { quality: 'acceptable', next: 'close-muddy' }] },
    { id: 'close-clear', timeout: 0, options: [{ quality: 'optimal', next: 'done', sets: ['finish'] }, { quality: 'acceptable', next: 'partial' }] },
    { id: 'close-muddy', timeout: 1, options: [{ quality: 'acceptable', next: 'partial', sets: ['finish'] }, { quality: 'ineffective', next: 'failed' }] },
  ];
}

function review(quality: AdventureQuality): string {
  if (quality === 'optimal') return 'This is the clearest answer to what she just said.';
  if (quality === 'acceptable') return 'She can continue from this, though one detail is softer.';
  if (quality === 'needs-clarification') return 'She has to ask again before the visit can move on.';
  return 'This does not give her the fact she needs.';
}

const CARE = new Set(['hospital', 'doctor', 'pharmacy']);

function buildAdventure(pack: AdventureLines): Adventure {
  const graph = shape(pack.level);
  if (pack.nodes.length !== graph.length) throw new Error(`${pack.placeId} ${pack.level} needs ${graph.length} nodes`);
  const ids = {
    main: pack.objectives.find((item) => item.main)?.id || pack.objectives[0].id,
    extra: pack.objectives.find((item) => !item.main)?.id || pack.objectives[1].id,
    finish: pack.objectives[pack.objectives.length - 1].id,
  };
  const listening: AdventureListening = pack.listening;
  const nodes: NodeDraft[] = graph.map((node, index) => {
    const line = pack.nodes[index];
    return {
      id: node.id,
      text: line.staff,
      timeout: node.timeout,
      complication: node.complication ? pack.complication : undefined,
      listening: node.listening ? listening : undefined,
      options: node.options.map((slot, optionIndex) => ({
        text: optionIndex === 0 ? line.a : line.b,
        quality: slot.quality,
        next: slot.next,
        sets: slot.sets?.map((set) => ids[set]),
        review: review(slot.quality),
      })),
    };
  });
  const failed = CARE.has(pack.placeId)
    ? 'The main goal is not finished. That is not a refusal of care. The desk is still open.'
    : 'The main goal is not finished. The place is still open if you give the missing detail.';
  return withOutcomes({
    id: `${pack.placeId}-${pack.level.toLowerCase()}`,
    situationId: pack.placeId,
    level: pack.level,
    title: pack.title,
    briefing: pack.briefing,
    character: {
      name: pack.name,
      role: pack.role,
      gender: 'female',
      portrait: pack.portrait,
      portraitCredit: `Portrait of ${pack.name} generated for this prototype. She is a fictional character, not a real person.`,
    },
    scene: { image: pack.image, alt: pack.alt, credit: CREDIT },
    objectives: pack.objectives,
    start: graph[0].id,
    nodes,
    outcomes: [
      { id: 'done', kind: 'accomplished', title: 'MISSION ACCOMPLISHED', summary: `You finished at ${pack.title}. The main goal is done.` },
      { id: 'partial', kind: 'partial', title: 'PARTIALLY COMPLETED', summary: 'Part of the visit is done. You can still ask for what is missing.' },
      { id: 'failed', kind: 'failed', title: 'FAILED', summary: failed },
    ],
    vocabulary: pack.vocab,
    expressions: pack.expressions,
  });
}

function buildGuided(pack: GuidedLines): SituationScenario {
  if (pack.nodes.length !== 6) throw new Error(`${pack.placeId} ${pack.level} needs 6 guided turns`);
  const ids = ['open', 'ask', 'detail', 'change', 'confirm', 'close'];
  const why = {
    correct: 'This answers her question with the fact she needs.',
    partial: 'She can continue, but one useful fact is still missing.',
    wrong: 'This does not give her what she asked for.',
  } as const;
  const nodes = pack.nodes.map((turn, index) => {
    const id = ids[index];
    const nextCorrect = index === 5 ? 'done' : ids[index + 1];
    const nextPartial = index === 5 ? 'done' : ids[index + 1];
    const nextWrong = index === 0 ? 'left' : 'stop';
    return {
      id,
      speaker: 'character' as const,
      text: turn.staff,
      audioKey: `${pack.placeId}-${pack.level.toLowerCase()}-${id}`,
      options: [
        { id: `${id}-clear`, text: turn.correct, quality: 'correct' as const, explanation: why.correct, next: nextCorrect },
        { id: `${id}-possible`, text: turn.partial, quality: 'partial' as const, explanation: why.partial, next: nextPartial },
        { id: `${id}-problem`, text: turn.wrong, quality: 'wrong' as const, explanation: why.wrong, next: nextWrong },
      ] as SituationScenario['nodes'][number]['options'],
    };
  });
  return {
    id: `${pack.placeId}-${pack.level.toLowerCase()}`,
    situationId: pack.placeId,
    title: pack.title,
    level: pack.level,
    mission: pack.mission,
    character: {
      name: pack.name,
      role: pack.role,
      gender: 'female',
      portrait: pack.portrait,
      portraitCredit: `Portrait of ${pack.name} generated for this prototype. She is a fictional character, not a real person.`,
    },
    scene: { image: pack.image, alt: pack.alt, credit: CREDIT },
    modes: { guided: true, writing: false, speaking: false },
    start: 'open',
    nodes,
    endings: [
      { id: 'done', title: 'Visit complete', missionAchieved: true, summary: 'You finished the visit and the main goal is done.' },
      { id: 'stop', title: 'The visit stopped', missionAchieved: false, summary: 'A missing fact stopped the visit. You can still give that fact.' },
      { id: 'left', title: 'You left too soon', missionAchieved: false, summary: 'The visit was not finished. A clearer reply would have kept it open.' },
    ],
    vocabulary: pack.vocab,
    expressions: [pack.nodes[0].correct, pack.nodes[5].correct],
  };
}

export const EXAMPLE_SCENARIOS: SituationScenario[] = GUIDED_LINES.map(buildGuided);
export const EXAMPLE_ADVENTURES: Adventure[] = ADVENTURE_LINES.map(buildAdventure);

export type FreshClip = {
  folder: 'audio' | 'adv';
  key: string;
  text: string;
  voice: string;
};

/** New example lines only. Hospital and Airport adventures, and the older guided scripts, already have files. */
export function freshExampleClips(): FreshClip[] {
  const clips: FreshClip[] = [];
  for (const scenario of EXAMPLE_SCENARIOS) {
    for (const node of scenario.nodes) {
      clips.push({ folder: 'audio', key: node.audioKey, text: node.text, voice: 'en-US-AvaMultilingualNeural' });
      node.options.forEach((option, index) => {
        clips.push({ folder: 'audio', key: replyAudioKey(node.audioKey, index), text: option.text, voice: 'en-US-AndrewMultilingualNeural' });
      });
    }
  }
  for (const adventure of EXAMPLE_ADVENTURES) {
    for (const clip of adventureClips(adventure)) {
      clips.push({
        folder: 'adv',
        key: clip.key,
        text: clip.text,
        voice: clip.voice === 'learner' ? 'en-US-AndrewMultilingualNeural' : 'en-US-AvaMultilingualNeural',
      });
    }
  }
  return clips;
}

export const GUIDED_BLURB = 'She speaks, you choose a reply, then you continue.';
export const ADVENTURE_BLURB = 'Your reply chooses the path, and the conversation moves on by itself.';
