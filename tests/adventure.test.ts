import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { adventureCharacters, adventureClips, checkAdventure } from '../situations/adventure.ts';
import { ADVENTURES } from '../situations/adventures/index.ts';

test('hospital and airport adventures are complete conversations', () => {
  assert.equal(ADVENTURES.length, 36);
  let characters = 0;
  for (const adventure of ADVENTURES) {
    const issues = checkAdventure(adventure);
    assert.deepEqual(issues, [], `${adventure.id}: ${issues.join('; ')}`);
    const clips = adventureClips(adventure);
    assert.equal(new Set(clips.map((clip) => clip.key)).size, clips.length);
    characters += adventureCharacters(adventure);
  }
  assert.equal(characters > 0, true);
});

test('every example can open Guiado or Aventura', () => {
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../components/SituationAdventure.tsx', import.meta.url), 'utf8');
  assert.match(page, /Guiado/);
  assert.match(page, /Aventura/);
  assert.match(page, /adventureFor/);
  assert.match(page, /SituationAdventure/);
  assert.match(page, /completeDailySituation/);
  assert.match(player, /clips && !clips\[key\]/);
  assert.match(player, /speechSynthesis/);
  assert.match(player, /TRAINING/);
  assert.match(player, /CHALLENGE/);
  assert.match(player, /EXPERT/);
  assert.match(player, /most natural/);
  assert.match(player, /Replay the conversation/);
});
