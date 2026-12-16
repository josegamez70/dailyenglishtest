import { EXAMPLE_ADVENTURES, EXAMPLE_SCENARIOS } from '../situations/examplePack.ts';
import { adventureCharacters, checkAdventure } from '../situations/adventure.ts';
import { situationProblems } from '../situations/engine.ts';
import { SITUATION_CARDS, scenarioFor } from '../situations/catalog.ts';
import { adventureFor } from '../situations/adventures/index.ts';

const problems: string[] = [];
let chars = 0;
for (const card of SITUATION_CARDS) {
  for (const level of ['B1', 'B2', 'C1'] as const) {
    if (!scenarioFor(card.id, level)) problems.push(`missing guided ${card.id} ${level}`);
    if (!adventureFor(card.id, level)) problems.push(`missing adventure ${card.id} ${level}`);
  }
}
for (const scenario of EXAMPLE_SCENARIOS) {
  const issues = situationProblems(scenario);
  if (issues.length) problems.push(`${scenario.id}: ${issues.join('; ')}`);
  const heard = scenario.nodes.flatMap((node) => [node.text, ...node.options.map((option) => option.text)]).join('\n');
  for (const item of scenario.vocabulary) {
    const word = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`\\b${word}\\b`, 'i').test(heard)) problems.push(`${scenario.id} missing word ${item.word}`);
  }
  chars += heard.length;
}
for (const adventure of EXAMPLE_ADVENTURES) {
  const issues = checkAdventure(adventure);
  if (issues.length) problems.push(`${adventure.id}: ${issues.join('; ')}`);
  chars += adventureCharacters(adventure);
}
console.log(JSON.stringify({
  guided: EXAMPLE_SCENARIOS.length,
  adventures: EXAMPLE_ADVENTURES.length,
  chars,
  problemCount: problems.length,
  problems: problems.slice(0, 40),
}, null, 2));
if (problems.length) process.exit(1);
