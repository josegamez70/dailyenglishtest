import { replyAudioKey } from './engine.ts';
import { adventureFor } from './adventures/index.ts';
import { SITUATION_CARDS, SITUATION_LEVELS, SITUATION_SCENARIOS } from './catalog.ts';
import type { Adventure, AdventureOutcome, AdventureQuality } from './adventure.ts';
import type { ReplyQuality, SituationCard, SituationLevel, SituationScenario } from './types.ts';

export type SituationBankKind = 'scenario' | 'adventure' | 'archive';

export type SituationBankItem = {
  id: string;
  sourceId: string;
  placeId: string;
  level: SituationLevel;
  kind: SituationBankKind;
  title: string;
  day?: string;
};

export function bankItemId(kind: SituationBankKind, sourceId: string): string {
  return `${kind}:${sourceId}`;
}

export type SituationCategoryCard = SituationCard & {
  count: number;
  levels: SituationLevel[];
};

const QUALITY: Record<ReplyQuality, AdventureQuality> = {
  correct: 'optimal',
  partial: 'acceptable',
  wrong: 'ineffective',
};

/** Turn a guided catalog or daily visit into the Adventure briefing player. */
export function scenarioToTraining(scenario: SituationScenario): Adventure {
  const outcomes: AdventureOutcome[] = scenario.endings.map((ending) => ({
    id: ending.id,
    kind: ending.missionAchieved ? 'accomplished' : 'failed',
    title: ending.title,
    summary: ending.summary,
  }));
  return {
    id: scenario.id,
    situationId: scenario.situationId,
    level: scenario.level,
    title: scenario.title,
    briefing: scenario.mission,
    character: {
      name: scenario.character.name,
      role: scenario.character.role,
      gender: 'female',
      portrait: scenario.character.portrait,
      portraitCredit: scenario.character.portraitCredit,
    },
    scene: scenario.scene,
    objectives: [
      { id: 'mission', text: scenario.mission, main: true },
      { id: 'clear', text: 'Give a clear, polite reply.', main: false },
      { id: 'close', text: 'Finish the visit.', main: false },
    ],
    start: scenario.start,
    nodes: scenario.nodes.map((node) => ({
      id: node.id,
      text: node.text,
      audioKey: node.audioKey,
      timeoutOption: node.options.find((option) => option.quality === 'wrong')?.id ?? node.options[0].id,
      options: node.options.map((option, index) => ({
        id: option.id,
        text: option.text,
        audioKey: replyAudioKey(node.audioKey, index),
        quality: QUALITY[option.quality],
        next: option.next,
        review: option.explanation,
        sets: [
          ...(option.quality === 'correct' ? ['mission', 'clear'] : option.quality === 'partial' ? ['clear'] : []),
          ...(scenario.endings.some((ending) => ending.id === option.next && ending.missionAchieved) ? ['close'] : []),
        ],
      })),
    })),
    outcomes,
    vocabulary: scenario.vocabulary,
    expressions: scenario.expressions,
  };
}

export function curatedBankItems(): SituationBankItem[] {
  const items: SituationBankItem[] = [];
  const adventureSlots = new Set<string>();
  for (const card of SITUATION_CARDS) {
    for (const level of SITUATION_LEVELS) {
      const adventure = adventureFor(card.id, level);
      if (!adventure) continue;
      adventureSlots.add(`${adventure.situationId}:${adventure.level}`);
      items.push({
        id: bankItemId('adventure', adventure.id),
        sourceId: adventure.id,
        placeId: adventure.situationId,
        level: adventure.level,
        kind: 'adventure',
        title: adventure.title,
      });
    }
  }
  for (const scenario of SITUATION_SCENARIOS) {
    if (adventureSlots.has(`${scenario.situationId}:${scenario.level}`)) continue;
    items.push({
      id: bankItemId('scenario', scenario.id),
      sourceId: scenario.id,
      placeId: scenario.situationId,
      level: scenario.level,
      kind: 'scenario',
      title: scenario.title,
    });
  }
  return items;
}

export function archiveBankItems(archives: readonly { id: string; placeId: string; level: SituationLevel; title: string; day: string }[]): SituationBankItem[] {
  return archives.flatMap((item) => {
    if (!SITUATION_CARDS.some((card) => card.id === item.placeId)) return [];
    return [{
      id: bankItemId('archive', item.id),
      sourceId: item.id,
      placeId: item.placeId,
      level: item.level,
      kind: 'archive' as const,
      title: item.title,
      day: item.day,
    }];
  });
}

export function mergeSituationBank(
  archives: readonly { id: string; placeId: string; level: SituationLevel; title: string; day: string }[] = [],
): SituationBankItem[] {
  const seen = new Set<string>();
  const merged: SituationBankItem[] = [];
  for (const item of [...curatedBankItems(), ...archiveBankItems(archives)]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

export function categoryCards(bank: readonly SituationBankItem[]): SituationCategoryCard[] {
  return SITUATION_CARDS.map((card) => {
    const items = bank.filter((item) => item.placeId === card.id);
    const levels = SITUATION_LEVELS.filter((level) => items.some((item) => item.level === level));
    return { ...card, count: items.length, levels };
  });
}

export function itemsForCategory(
  bank: readonly SituationBankItem[],
  placeId: string,
  level?: SituationLevel | 'all',
): SituationBankItem[] {
  const inPlace = bank.filter((item) => item.placeId === placeId);
  if (!level || level === 'all') return inPlace;
  const matched = inPlace.filter((item) => item.level === level);
  return matched.length ? matched : inPlace;
}

/**
 * Eligible visits after a level is chosen.
 * Stay on that level when it has more than one visit, so the draw can vary.
 * The curated bank currently has one visit per category and level, so a strict
 * level filter would always return the same visit. In that case, later taps
 * draw from the whole category. Past daily visits of the chosen level join
 * the level pool.
 */
export function poolForCategoryDraw(
  bank: readonly SituationBankItem[],
  placeId: string,
  level: SituationLevel,
  avoidId: string | null = null,
): SituationBankItem[] {
  const inPlace = bank.filter((item) => item.placeId === placeId);
  const matched = inPlace.filter((item) => item.level === level);
  if (matched.length >= 2) return matched;
  if (!avoidId && matched.length === 1) return matched;
  return inPlace;
}

/** Draw one visit. Skip the last id in this session when the category has more than one. */
export function drawSituation(
  items: readonly SituationBankItem[],
  avoidId: string | null,
  random: () => number = Math.random,
): SituationBankItem | null {
  if (!items.length) return null;
  const pool = avoidId && items.length > 1 ? items.filter((item) => item.id !== avoidId) : [...items];
  const choices = pool.length ? pool : [...items];
  const roll = random();
  const index = Math.min(choices.length - 1, Math.max(0, Math.floor((Number.isFinite(roll) ? roll : 0) * choices.length)));
  return choices[index] ?? null;
}

/** Draw a category visit for the chosen level, avoiding an immediate repeat. */
export function drawCategoryVisit(
  bank: readonly SituationBankItem[],
  placeId: string,
  level: SituationLevel,
  avoidId: string | null,
  random: () => number = Math.random,
): SituationBankItem | null {
  return drawSituation(poolForCategoryDraw(bank, placeId, level, avoidId), avoidId, random);
}

export function trainingClipUrl(
  key: string,
  clips: Record<string, string> | undefined,
  folder: 'adv' | 'files',
): string {
  const mapped = clips?.[key];
  if (mapped) return mapped;
  if (/^https?:\/\//i.test(key)) return key;
  return folder === 'adv' ? `/situations/audio/adv/${key}.mp3` : `/situations/audio/${key}.mp3`;
}

export function trainingScore(turns: readonly { quality: AdventureQuality }[]): {
  quizScore: number;
  quizTotal: number;
  percent: number;
} {
  const quizTotal = turns.length;
  const quizScore = turns.filter((turn) => turn.quality === 'optimal').length;
  const earned = turns.reduce((sum, turn) => {
    if (turn.quality === 'optimal') return sum + 1;
    if (turn.quality === 'acceptable' || turn.quality === 'needs-clarification') return sum + 0.5;
    return sum;
  }, 0);
  return {
    quizScore,
    quizTotal,
    percent: quizTotal ? Math.round((earned / quizTotal) * 100) : 0,
  };
}
