import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SITUATION_CARDS } from '../situations/catalog.ts';
import { BANK_B1, BANK_B2, BANK_SCENARIOS } from '../situations/bank.ts';
import { replyAudioKey, shownTurnNumber, situationProblems } from '../situations/engine.ts';

test('the bank prototype branches, and the other eleven situations wait', () => {
  assert.equal(SITUATION_CARDS.length, 12);
  assert.deepEqual(SITUATION_CARDS.filter((card) => card.playable).map((card) => card.id), ['bank']);
  for (const scenario of BANK_SCENARIOS) {
    assert.deepEqual(situationProblems(scenario), []);
    assert.equal(scenario.modes.guided, true);
    assert.equal(scenario.modes.writing, false);
    assert.equal(scenario.modes.speaking, false);
    assert.ok(scenario.endings.filter((ending) => ending.missionAchieved).length >= 1);
    assert.ok(scenario.endings.filter((ending) => !ending.missionAchieved).length >= 2);
  }
  assert.equal(shownTurnNumber(0, false), 1);
  assert.equal(shownTurnNumber(1, true), 1);
  assert.equal(shownTurnNumber(1, false), 2);
  assert.equal(BANK_B1.character.portrait.includes('helen-ward'), true);
  const keys = BANK_SCENARIOS.flatMap((scenario) => scenario.nodes.map((node) => node.audioKey));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.filter((key) => key.startsWith('bank-b1-')).length, 14);
  assert.equal(keys.filter((key) => key.startsWith('bank-b2-')).length, 9);
  for (const key of keys) {
    const file = new URL(`../public/situations/audio/${key}.mp3`, import.meta.url);
    assert.equal(existsSync(file), true, key);
    assert.ok(readFileSync(file).length > 64, key);
  }
  const replies = BANK_SCENARIOS.flatMap((scenario) => scenario.nodes.flatMap((node) => (
    node.options.map((_, index) => replyAudioKey(node.audioKey, index))
  )));
  assert.equal(replies.length, 69);
  for (const key of replies) {
    const file = new URL(`../public/situations/audio/${key}.mp3`, import.meta.url);
    assert.equal(existsSync(file), true, key);
    assert.ok(readFileSync(file).length > 500, key);
  }
  const player = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.equal(player.includes('Prototype voice'), false);
  assert.match(player, /browserVoice/);
  assert.equal(replyAudioKey('bank-b1-welcome', 0), 'bank-b1-welcome-opt1');
  assert.equal(replyAudioKey('bank-b2-desk', 2), 'bank-b2-desk-opt3');
  assert.match(player, /replyAudioKey\(node\.audioKey, index\)/);
  assert.match(player, /Your reply/);
  assert.match(player, /'customer'/);
  assert.equal(BANK_B1.level, 'B1');
  assert.equal(BANK_B2.level, 'B2');
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(app, /path === '\/situations-prototype'/);
  assert.equal(shell.includes('situations-prototype'), false);
  assert.equal(shell.includes('Real Life'), false);
  assert.match(toml, /from = "\/situations-prototype"/);
});
