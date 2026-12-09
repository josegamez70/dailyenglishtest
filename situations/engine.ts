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
