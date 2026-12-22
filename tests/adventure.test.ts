import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { adventureCharacters, adventureClips, checkAdventure } from '../situations/adventure.ts';
import { ADVENTURES } from '../situations/adventures/index.ts';

test('hospital and airport adventures are complete conversations', () => {
  assert.equal(ADVENTURES.length, 6);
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

test('the adventure player is only wired for hospital and airport', () => {
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../components/SituationAdventure.tsx', import.meta.url), 'utf8');
  assert.match(page, /adventureFor/);
  assert.match(page, /SituationAdventure/);
  assert.match(page, /completeDailySituation/);
  assert.equal(player.includes('speechSynthesis'), false);
  assert.match(player, /TRAINING/);
  assert.match(player, /CHALLENGE/);
  assert.match(player, /EXPERT/);
  assert.match(player, /most natural/);
  assert.match(player, /Replay the conversation/);
  assert.match(player, /adventure-chip/);
  const css = readFileSync(new URL('../situationsPrototype.css', import.meta.url), 'utf8');
  assert.match(css, /\.adventure-chip \{[^}]*color:\s*#0f172a/);
  assert.match(css, /html\.editorial-dark \.adventure-chip,[\s\S]*?background:\s*#1a2438/);
  assert.match(css, /html\.editorial-dark \.adventure-chip,[\s\S]*?color:\s*#eef1f5/);
  assert.match(css, /html\.editorial-dark \.adventure-chip\.is-done,[\s\S]*?color:\s*#f0fdf4/);
  assert.match(css, /html\[data-theme="retro95"\] \.adventure-chip \{[^}]*color:\s*#000/);
  assert.match(css, /html\[data-theme="retro95"\] \.adventure-chip\.is-done \{[^}]*color:\s*#fff/);
});
