import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SITUATION_CARDS } from '../situations/catalog.ts';
import { BANK_B1, BANK_B2, BANK_SCENARIOS } from '../situations/bank.ts';
import { shownTurnNumber, situationProblems } from '../situations/engine.ts';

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
