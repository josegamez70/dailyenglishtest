import type { ReplyQuality, SituationEnding, SituationNode, SituationOption, SituationScenario } from './types.ts';

export type SituationTurn = {
  nodeId: string;
  optionId: string;
  text: string;
  quality: ReplyQuality;
  explanation: string;
};

const POINTS: Record<ReplyQuality, number> = {
  correct: 1,
  partial: 0.5,
  wrong: 0,
};

/** Reply file for option 1..3 in the node's JSON order: `<audioKey>-opt<N>.mp3`. */
export function replyAudioKey(audioKey: string, index: number): string {
  return `${audioKey}-opt${index + 1}`;
}

export type ShuffledEntry<T> = {
  item: T;
  /** Index in the original list. Reply audio stays `-opt${index + 1}`. */
  index: number;
};

/** A fresh 0..1 stream from a visit seed. The same seed always plays the same order. */
export function unitRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle for display. Each entry keeps the original index used for audio, score, and branch. */
export function shuffleSituationOptions<T>(items: readonly T[], random: () => number = Math.random): ShuffledEntry<T>[] {
  const copy = items.map((item, index) => ({ item, index }));
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const roll = random();
    const safe = Number.isFinite(roll) ? roll : 0;
    const swap = Math.min(index, Math.max(0, Math.floor(safe * (index + 1))));
    const current = copy[index];
    copy[index] = copy[swap];
    copy[swap] = current;
  }
  return copy;
}

export type SituationQuizChoice = {
  id: string;
  text: string;
  correct: boolean;
};

export type SituationQuizQuestion = {
  id: string;
  prompt: string;
  choices: [SituationQuizChoice, SituationQuizChoice, SituationQuizChoice];
};

const QUIZ_SIZE = 5;

function quizSeed(text: string): number {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function questionSentence(text: string): string {
  const parts = text.split(/(?<=[.!?])\s+/).map((part) => part.trim()).filter(Boolean);
  return parts.find((part) => part.endsWith('?')) ?? '';
}

function mentionsWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

function asThree(choices: SituationQuizChoice[]): [SituationQuizChoice, SituationQuizChoice, SituationQuizChoice] | null {
  if (choices.length !== 3) return null;
  if (new Set(choices.map((choice) => choice.text)).size !== 3) return null;
  if (choices.filter((choice) => choice.correct).length !== 1) return null;
  const [first, second, third] = shuffleSituationOptions(choices, unitRandom(quizSeed(choices.map((choice) => choice.id).join('|')))).map((entry) => entry.item);
  if (!first || !second || !third) return null;
  return [first, second, third];
}

function replyQuestion(scenario: SituationScenario, node: SituationNode): SituationQuizQuestion | null {
  if (node.options.filter((option) => option.quality === 'correct').length !== 1) return null;
  const choices = asThree(node.options.map((option) => ({
    id: option.id,
    text: option.text,
    correct: option.quality === 'correct',
  })));
  if (!choices) return null;
  const name = scenario.character.name.split(' ')[0] || scenario.character.name;
  return {
    id: `reply:${node.id}`,
    prompt: `When ${name} said “${node.text}”, which reply was the most appropriate?`,
    choices,
  };
}

function askQuestion(scenario: SituationScenario, node: SituationNode, nodes: readonly SituationNode[]): SituationQuizQuestion | null {
  const asked = questionSentence(node.text);
  if (!asked) return null;
  const distractors: SituationQuizChoice[] = [];
  for (const other of nodes) {
    if (other.id === node.id) continue;
    const line = questionSentence(other.text);
    if (!line || line === asked || distractors.some((choice) => choice.text === line)) continue;
    distractors.push({ id: `ask:${other.id}`, text: line, correct: false });
    if (distractors.length === 2) break;
  }
  if (distractors.length < 2) return null;
  const choices = asThree([
    { id: `ask:${node.id}`, text: asked, correct: true },
    distractors[0],
    distractors[1],
  ]);
  if (!choices) return null;
  const name = scenario.character.name.split(' ')[0] || scenario.character.name;
  return {
    id: `ask:${node.id}`,
    prompt: `What did ${name} ask you?`,
    choices,
  };
}

function meaningQuestion(scenario: SituationScenario, word: string): SituationQuizQuestion | null {
  const item = scenario.vocabulary.find((entry) => entry.word.toLowerCase() === word.toLowerCase());
  if (!item) return null;
  const distractors = scenario.vocabulary.filter((entry) => entry.word !== item.word && entry.meaning !== item.meaning);
  if (distractors.length < 2) return null;
  const choices = asThree([
    { id: `meaning:${item.word}`, text: item.meaning, correct: true },
    { id: `meaning:${distractors[0].word}`, text: distractors[0].meaning, correct: false },
    { id: `meaning:${distractors[1].word}`, text: distractors[1].meaning, correct: false },
  ]);
  if (!choices) return null;
  return {
    id: `meaning:${item.word}`,
    prompt: `What does “${item.word}” mean?`,
    choices,
  };
}

/** Five questions from the lines and words in this play. The same turns always build the same quiz. */
export function situationQuiz(scenario: SituationScenario, turns: readonly SituationTurn[]): SituationQuizQuestion[] {
  const visited: SituationNode[] = [];
  for (const turn of turns) {
    const node = scenarioNode(scenario, turn.nodeId);
    if (!node || visited.some((item) => item.id === node.id)) continue;
    visited.push(node);
  }
  const heard = visited.flatMap((node) => [node.text, ...node.options.map((option) => option.text)]).join('\n');
  const questions: SituationQuizQuestion[] = [];
  const used = new Set<string>();
  const take = (question: SituationQuizQuestion | null) => {
    if (!question || used.has(question.id) || questions.length >= QUIZ_SIZE) return;
    used.add(question.id);
    questions.push(question);
  };
  visited.slice(0, 2).forEach((node) => take(replyQuestion(scenario, node)));
  visited.forEach((node) => take(askQuestion(scenario, node, scenario.nodes)));
  scenario.vocabulary
    .filter((item) => mentionsWord(heard, item.word))
    .forEach((item) => take(meaningQuestion(scenario, item.word)));
  visited.forEach((node) => take(replyQuestion(scenario, node)));
  scenario.vocabulary.forEach((item) => take(meaningQuestion(scenario, item.word)));
  scenario.nodes.forEach((node) => take(replyQuestion(scenario, node)));
  scenario.nodes.forEach((node) => take(askQuestion(scenario, node, scenario.nodes)));
  return questions.slice(0, QUIZ_SIZE);
}

export function scenarioNode(scenario: SituationScenario, id: string): SituationNode | null {
  return scenario.nodes.find((node) => node.id === id) ?? null;
}

export function scenarioEnding(scenario: SituationScenario, id: string): SituationEnding | null {
  return scenario.endings.find((ending) => ending.id === id) ?? null;
}

export function optionPoints(quality: ReplyQuality): number {
  return POINTS[quality];
}

/** Whole percent. Partial replies count as half a point. */
export function situationPercent(turns: readonly SituationTurn[]): number {
  if (!turns.length) return 0;
  const earned = turns.reduce((sum, turn) => sum + optionPoints(turn.quality), 0);
  return Math.round((earned / turns.length) * 100);
}

export function situationMistakes(turns: readonly SituationTurn[]): SituationTurn[] {
  return turns.filter((turn) => turn.quality !== 'correct');
}

/** The line on screen is the current node, even after its reply is chosen. */
export function shownTurnNumber(recordedTurns: number, replyChosen: boolean): number {
  if (recordedTurns < 0) return 1;
  return replyChosen ? Math.max(1, recordedTurns) : recordedTurns + 1;
}

/** Every option leads somewhere, every node is reachable from the start, and a success path has at least six turns. */
export function situationProblems(scenario: SituationScenario): string[] {
  const problems: string[] = [];
  const nodeIds = new Set(scenario.nodes.map((node) => node.id));
  const endingIds = new Set(scenario.endings.map((ending) => ending.id));
  if (nodeIds.size !== scenario.nodes.length) problems.push('Repeated node id.');
  if (endingIds.size !== scenario.endings.length) problems.push('Repeated ending id.');
  if (!nodeIds.has(scenario.start)) problems.push('Start is missing.');
  if (scenario.endings.length < 3) problems.push('Need at least three endings.');
  const seenNext = new Set<string>();
  for (const node of scenario.nodes) {
    if (node.options.length !== 3) problems.push(`${node.id} needs three options.`);
    const qualities = new Set(node.options.map((option) => option.quality));
    if (!qualities.has('correct')) problems.push(`${node.id} has no correct reply.`);
    for (const option of node.options) {
      if (!nodeIds.has(option.next) && !endingIds.has(option.next)) problems.push(`${node.id}/${option.id} leads nowhere.`);
      seenNext.add(option.next);
    }
  }
  const reachable = new Set<string>();
  const queue = [scenario.start];
  while (queue.length) {
    const id = queue.shift();
    if (!id || reachable.has(id) || !nodeIds.has(id)) continue;
    reachable.add(id);
    const node = scenarioNode(scenario, id);
    node?.options.forEach((option) => queue.push(option.next));
  }
  for (const node of scenario.nodes) {
    if (!reachable.has(node.id)) problems.push(`${node.id} is unreachable.`);
  }
  const achieved = scenario.endings.filter((ending) => ending.missionAchieved);
  if (!achieved.length) problems.push('No ending achieves the mission.');
  let longest = 0;
  const walk = (id: string, depth: number, trail: Set<string>) => {
    if (endingIds.has(id)) {
      longest = Math.max(longest, depth);
      return;
    }
    if (trail.has(id)) return;
    const node = scenarioNode(scenario, id);
    if (!node) return;
    const nextTrail = new Set(trail);
    nextTrail.add(id);
    node.options.forEach((option) => walk(option.next, depth + 1, nextTrail));
  };
  walk(scenario.start, 0, new Set());
  if (longest < 6) problems.push(`Longest path is ${longest} turns.`);
  return problems;
}
