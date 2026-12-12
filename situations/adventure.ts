import type { SituationLevel } from './types.ts';

export type AdventureQuality = 'optimal' | 'acceptable' | 'ineffective' | 'needs-clarification';

export type AdventureOutcomeKind = 'accomplished' | 'partial' | 'failed';

export type AdventureMode = 'training' | 'challenge' | 'expert';

export type AdventureListening = {
  prompt: string;
  choices: [string, string, string];
  answer: string;
};

export type AdventureOption = {
  id: string;
  text: string;
  audioKey: string;
  quality: AdventureQuality;
  next: string;
  /** Objective ids this line completes. */
  sets?: string[];
  /** Shown only on the results screen. */
  review: string;
};

export type AdventureNode = {
  id: string;
  text: string;
  audioKey: string;
  /** A change in the scene. Empty when the turn is ordinary. */
  complication?: string;
  timeoutOption: string;
  listening?: AdventureListening;
  options: AdventureOption[];
};

export type AdventureOutcome = {
  id: string;
  kind: AdventureOutcomeKind;
  title: string;
  summary: string;
};

export type AdventureObjective = {
  id: string;
  text: string;
  main?: boolean;
};

export type Adventure = {
  id: string;
  situationId: 'hospital' | 'airport';
  level: SituationLevel;
  title: string;
  briefing: string;
  character: {
    name: string;
    role: string;
    gender: 'female';
    portrait: string;
    portraitCredit: string;
  };
  scene: {
    image: string;
    alt: string;
    credit: string;
  };
  objectives: AdventureObjective[];
  start: string;
  nodes: AdventureNode[];
  outcomes: AdventureOutcome[];
  vocabulary: { word: string; meaning: string; example: string }[];
  expressions: string[];
};

export type AdventureClip = {
  key: string;
  text: string;
  voice: 'interlocutor' | 'learner';
};

const QUALITIES: AdventureQuality[] = ['optimal', 'acceptable', 'ineffective', 'needs-clarification'];

export function adventureNode(adventure: Adventure, id: string): AdventureNode | null {
  return adventure.nodes.find((node) => node.id === id) ?? null;
}

export function adventureOutcome(adventure: Adventure, id: string): AdventureOutcome | null {
  return adventure.outcomes.find((outcome) => outcome.id === id) ?? null;
}

/** One clip per audio key. The same sentence can be reused by sharing the key. */
export function adventureClips(adventure: Adventure): AdventureClip[] {
  const clips: AdventureClip[] = [];
  const seen = new Set<string>();
  for (const node of adventure.nodes) {
    if (!seen.has(node.audioKey)) {
      seen.add(node.audioKey);
      clips.push({ key: node.audioKey, text: node.text, voice: 'interlocutor' });
    }
    for (const option of node.options) {
      if (seen.has(option.audioKey)) continue;
      seen.add(option.audioKey);
      clips.push({ key: option.audioKey, text: option.text, voice: 'learner' });
    }
  }
  return clips;
}

export function adventureCharacters(adventure: Adventure): number {
  return adventureClips(adventure).reduce((sum, clip) => sum + clip.text.length, 0);
}

function pathLengths(adventure: Adventure): number[] {
  const lengths: number[] = [];
  const walk = (id: string, depth: number, stack: string[]) => {
    if (adventureOutcome(adventure, id)) {
      lengths.push(depth);
      return;
    }
    const node = adventureNode(adventure, id);
    if (!node || stack.includes(id) || depth > 20) return;
    for (const option of node.options) walk(option.next, depth + 1, [...stack, id]);
  };
  walk(adventure.start, 0, []);
  return lengths;
}

/** Structural checks. An empty list means every path ends and every node is reachable. */
export function checkAdventure(adventure: Adventure): string[] {
  const issues: string[] = [];
  const nodeIds = new Set(adventure.nodes.map((node) => node.id));
  const outcomeIds = new Set(adventure.outcomes.map((outcome) => outcome.id));
  if (nodeIds.size !== adventure.nodes.length) issues.push('duplicate node id');
  if (outcomeIds.size !== adventure.outcomes.length) issues.push('duplicate outcome id');
  if (!nodeIds.has(adventure.start)) issues.push('start node missing');
  const mains = adventure.objectives.filter((item) => item.main);
  if (mains.length !== 1) issues.push('need exactly one main objective');
  const secondary = adventure.objectives.length - mains.length;
  if (secondary < 2 || secondary > 4) issues.push('need 2 to 4 secondary objectives');
  const objectiveIds = new Set(adventure.objectives.map((item) => item.id));
  const texts = new Map<string, string>();
  for (const node of adventure.nodes) {
    if (!node.text.trim()) issues.push(`${node.id} has empty text`);
    if (node.options.length < 2 || node.options.length > 3) issues.push(`${node.id} needs 2 or 3 options`);
    if (!node.options.some((option) => option.id === node.timeoutOption)) issues.push(`${node.id} timeout option missing`);
    const previous = texts.get(node.audioKey);
    if (previous !== undefined && previous !== node.text) issues.push(`audio key ${node.audioKey} reused with different text`);
    texts.set(node.audioKey, node.text);
    for (const option of node.options) {
      if (!option.text.trim()) issues.push(`${option.id} has empty text`);
      if (!QUALITIES.includes(option.quality)) issues.push(`${option.id} has a bad quality`);
      if (!nodeIds.has(option.next) && !outcomeIds.has(option.next)) issues.push(`${option.id} points nowhere`);
      const prior = texts.get(option.audioKey);
      if (prior !== undefined && prior !== option.text) issues.push(`audio key ${option.audioKey} reused with different text`);
      texts.set(option.audioKey, option.text);
      for (const set of option.sets ?? []) {
        if (!objectiveIds.has(set)) issues.push(`${option.id} sets unknown objective ${set}`);
      }
    }
    if (node.listening && !node.listening.choices.includes(node.listening.answer)) {
      issues.push(`${node.id} listening answer is not a choice`);
    }
  }
  const seen = new Set<string>();
  const stack = new Set<string>();
  const visit = (id: string) => {
    if (outcomeIds.has(id) || stack.has(id)) return;
    if (!nodeIds.has(id)) return;
    if (seen.has(id)) return;
    stack.add(id);
    const node = adventureNode(adventure, id);
    for (const option of node?.options ?? []) visit(option.next);
    stack.delete(id);
    seen.add(id);
  };
  visit(adventure.start);
  for (const node of adventure.nodes) {
    if (!seen.has(node.id)) issues.push(`${node.id} is unreachable`);
  }
  const reachedOutcomes = new Set<string>();
  const walk = (id: string, trail: string[]) => {
    if (trail.includes(id)) {
      issues.push(`cycle at ${id}`);
      return;
    }
    if (outcomeIds.has(id)) {
      reachedOutcomes.add(id);
      return;
    }
    const node = adventureNode(adventure, id);
    if (!node) return;
    for (const option of node.options) walk(option.next, [...trail, id]);
  };
  walk(adventure.start, []);
  for (const outcome of adventure.outcomes) {
    if (!reachedOutcomes.has(outcome.id)) issues.push(`${outcome.id} is unreachable`);
  }
  const lengths = pathLengths(adventure);
  if (!lengths.length) issues.push('no path reaches an outcome');
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  if (min < 6) issues.push(`shortest path is ${min} turns`);
  if (max > 10) issues.push(`longest path is ${max} turns`);
  return issues;
}

export function adventurePathStats(adventure: Adventure): { paths: number; min: number; max: number } {
  const lengths = pathLengths(adventure);
  return {
    paths: lengths.length,
    min: lengths.length ? Math.min(...lengths) : 0,
    max: lengths.length ? Math.max(...lengths) : 0,
  };
}
