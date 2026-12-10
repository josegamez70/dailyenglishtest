import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SITUATION_CARDS, SITUATION_SCENARIOS, scenarioFor } from '../situations/catalog.ts';
import { replyAudioKey, situationProblems } from '../situations/engine.ts';

test('the situations catalog has twelve missions and five playable levels', () => {
  assert.equal(SITUATION_CARDS.length, 12);
  assert.deepEqual(SITUATION_CARDS.map((card) => card.title), [
    'At the Bank',
    'At the Travel Agency',
    "At the Doctor's",
    'At the Hospital',
    'At the Airport',
    'At the Restaurant',
    'At the Hotel',
    'At the Pharmacy',
    'Job Interview',
    'Renting a Car',
    'At the University',
    'Going Shopping',
  ]);
  for (const scenario of SITUATION_SCENARIOS) {
    assert.deepEqual(situationProblems(scenario), [], scenario.id);
    assert.equal(scenario.modes.guided, true);
    assert.equal(scenario.modes.writing, false);
    assert.equal(scenario.modes.speaking, false);
  }
  assert.equal(scenarioFor('bank', 'B1')?.id, 'bank-b1');
  assert.equal(scenarioFor('bank', 'B2')?.mission.includes('15-euro') || scenarioFor('bank', 'B2')?.mission.includes('fifteen'), true);
  assert.ok(scenarioFor('bank', 'C1'));
  assert.ok(scenarioFor('restaurant', 'B1'));
  assert.ok(scenarioFor('airport', 'B1'));
  assert.equal(scenarioFor('hotel', 'B1'), null);
  const manifest = JSON.parse(readFileSync(new URL('../docs/situations-audio-manifest.json', import.meta.url), 'utf8'));
  const fresh = [];
  for (const scenario of SITUATION_SCENARIOS) {
    for (const node of scenario.nodes) {
      const names = [node.audioKey, ...node.options.map((_, index) => replyAudioKey(node.audioKey, index))];
      for (const name of names) {
        const file = `${name}.mp3`;
        assert.equal(existsSync(new URL(`../public/situations/audio/${file}`, import.meta.url)), true, file);
        if (/^(bank-c1|restaurant-b1|airport-b1)/.test(file)) fresh.push(file);
      }
    }
  }
  assert.deepEqual(manifest.clips.map((clip) => clip.filename).sort(), fresh.sort());
  assert.equal(manifest.clips.every((clip) => clip.role === 'interlocutor' ? clip.voice === 'en-US-AvaMultilingualNeural' : clip.voice === 'en-US-AndrewMultilingualNeural'), true);
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /label: 'Real Life Situations'/);
  assert.equal(shell.includes("labelEs: 'Situaciones reales'"), false);
  const situations = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.equal(situations.includes('Situaciones reales'), false);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /path === '\/situations'/);
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(toml, /from = "\/situations"/);
  const sql = readFileSync(new URL('../supabase/migrations/20261218_situation_completions.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.situation_completions/);
  assert.equal(/alter table public\.test_results/i.test(sql), false);
  assert.equal(sql.includes('user_achievements'), false);
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('noteSituationCoins'), false);
  assert.match(page, /Coming soon/);
});
