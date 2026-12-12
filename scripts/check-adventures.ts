import { adventureCharacters, adventurePathStats, checkAdventure } from '../situations/adventure.ts';
import { ADVENTURES } from '../situations/adventures/index.ts';

let failed = 0;
let characters = 0;
for (const adventure of ADVENTURES) {
  const issues = checkAdventure(adventure);
  const stats = adventurePathStats(adventure);
  const spoken = adventureCharacters(adventure);
  characters += spoken;
  const status = issues.length ? 'FAIL' : 'ok';
  console.log(`${status} ${adventure.id} paths=${stats.paths} turns=${stats.min}-${stats.max} characters=${spoken}`);
  for (const issue of issues) console.log(`  ${issue}`);
  if (issues.length) failed += 1;
}
console.log(`adventures=${ADVENTURES.length} spokenCharacters=${characters} failed=${failed}`);
if (failed) process.exit(1);
