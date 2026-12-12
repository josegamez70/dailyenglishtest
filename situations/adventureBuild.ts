import type { Adventure, AdventureListening, AdventureNode, AdventureOption, AdventureOutcome, AdventureQuality } from './adventure.ts';

type OptionDraft = {
  text: string;
  quality: AdventureQuality;
  next: string;
  sets?: string[];
  review: string;
};

export type NodeDraft = {
  id: string;
  text: string;
  timeout: number;
  complication?: string;
  listening?: AdventureListening;
  options: OptionDraft[];
};

export function buildNodes(adventureId: string, drafts: NodeDraft[]): AdventureNode[] {
  return drafts.map((draft) => {
    const options: AdventureOption[] = draft.options.map((option, index) => ({
      id: `${draft.id}-${index}`,
      text: option.text,
      audioKey: `${adventureId}-${draft.id}-${index}`,
      quality: option.quality,
      next: option.next,
      sets: option.sets,
      review: option.review,
    }));
    return {
      id: draft.id,
      text: draft.text,
      audioKey: `${adventureId}-${draft.id}`,
      complication: draft.complication,
      timeoutOption: options[draft.timeout]?.id ?? options[0].id,
      listening: draft.listening,
      options,
    };
  });
}

export function withOutcomes(partial: Omit<Adventure, 'nodes' | 'outcomes'> & { nodes: NodeDraft[]; outcomes: AdventureOutcome[] }): Adventure {
  return {
    ...partial,
    nodes: buildNodes(partial.id, partial.nodes),
    outcomes: partial.outcomes,
  };
}
