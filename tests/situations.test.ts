import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SITUATION_CARDS, SITUATION_SCENARIOS, scenarioFor } from '../situations/catalog.ts';
import { replyAudioKey, scenarioEnding, scenarioNode, shuffleSituationOptions, situationProblems, situationQuiz, unitRandom, type SituationTurn } from '../situations/engine.ts';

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
  assert.ok(scenarioFor('restaurant', 'B2'));
  assert.ok(scenarioFor('restaurant', 'C1'));
  assert.ok(scenarioFor('airport', 'B1'));
  assert.ok(scenarioFor('airport', 'B2'));
  assert.ok(scenarioFor('airport', 'C1'));
  assert.equal(scenarioFor('hotel', 'B1'), null);
  const manifest = JSON.parse(readFileSync(new URL('../docs/situations-audio-manifest.json', import.meta.url), 'utf8'));
  const fresh = [];
  const pending = [];
  const audioKeys = new Set();
  for (const scenario of SITUATION_SCENARIOS) {
    for (const node of scenario.nodes) {
      const names = [node.audioKey, ...node.options.map((_, index) => replyAudioKey(node.audioKey, index))];
      for (const name of names) {
        assert.equal(audioKeys.has(name), false, name);
        audioKeys.add(name);
        const file = `${name}.mp3`;
        if (/^(restaurant-b2|restaurant-c1|airport-b2|airport-c1)-/.test(file)) {
          pending.push(file);
          continue;
        }
        assert.equal(existsSync(new URL(`../public/situations/audio/${file}`, import.meta.url)), true, file);
        if (/^(bank-c1|restaurant-b1|airport-b1)-/.test(file)) fresh.push(file);
      }
    }
  }
  assert.deepEqual(manifest.clips.map((clip) => clip.filename).sort(), [...fresh, ...pending].sort());
  assert.equal(manifest.clips.every((clip) => clip.role === 'interlocutor' ? clip.voice === 'en-US-AvaMultilingualNeural' : clip.voice === 'en-US-AndrewMultilingualNeural'), true);
  const shell = readFileSync(new URL('../components/AppShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /label: 'Real Life Situations'/);
  assert.equal(shell.includes("labelEs: 'Situaciones reales'"), false);
  const situations = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.equal(situations.includes('Situaciones reales'), false);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /routePath === '\/situations'/);
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(toml, /from = "\/situations"/);
  const sql = readFileSync(new URL('../supabase/migrations/20261218_situation_completions.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists public\.situation_completions/);
  assert.equal(/alter table public\.test_results/i.test(sql), false);
  assert.equal(sql.includes('user_achievements'), false);
  const page = readFileSync(new URL('../components/SituationsPrototype.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('noteSituationCoins'), false);
  assert.match(page, /Today's situation/);
  assert.match(page, /Examples/);
  assert.match(page, /situation-level is-selected/);
  assert.match(page, /Open briefing/);
  assert.match(page, /SituationBriefing/);
  assert.match(page, /situation-examples/);
  assert.match(page, /drawCategoryVisit/);
  assert.match(page, /categoryCards/);
  assert.equal(page.includes('Choose an example'), false);
  assert.equal(page.includes('Coming soon'), false);
  const player = readFileSync(new URL('../components/SituationAdventure.tsx', import.meta.url), 'utf8');
  const briefing = readFileSync(new URL('../components/SituationBriefing.tsx', import.meta.url), 'utf8');
  const modes = readFileSync(new URL('../situations/briefing.ts', import.meta.url), 'utf8');
  assert.match(player, /browserVoice\(text, role, finish\)/);
  assert.match(player, /trainingClipUrl/);
  assert.match(modes, /TRAINING/);
  assert.match(modes, /CHALLENGE/);
  assert.match(modes, /EXPERT/);
  assert.match(briefing, /ADVENTURE_MODES/);
  assert.match(briefing, /Got it — I understand the mission/);
  assert.match(player, /import \{ BackButton \} from '\.\/BackButton'/);
  assert.equal((player.match(/<BackButton /g) ?? []).length, 3);
});

const PLAYABLE = ['bank-b1', 'bank-b2', 'bank-c1', 'restaurant-b1', 'restaurant-b2', 'restaurant-c1', 'airport-b1', 'airport-b2', 'airport-c1'];

test('the four new levels have their recordings and stay ready for a visit quiz', () => {
  const ids = ['restaurant-b2', 'restaurant-c1', 'airport-b2', 'airport-c1'];
  const manifest = JSON.parse(readFileSync(new URL('../docs/situations-audio-manifest.json', import.meta.url), 'utf8'));
  const byFile = new Map(manifest.clips.map((clip) => [clip.filename, clip]));
  for (const id of ids) {
    const scenario = SITUATION_SCENARIOS.find((item) => item.id === id);
    assert.ok(scenario, id);
    assert.equal(scenarioFor(scenario.situationId, scenario.level)?.id, id);
    assert.deepEqual(situationProblems(scenario), [], id);
    assert.ok(scenario.vocabulary.length >= 4, id);
    assert.equal(new Set(scenario.vocabulary.map((item) => item.meaning)).size, scenario.vocabulary.length, id);
    assert.ok(scenario.nodes.filter((node) => node.text.includes('?')).length >= 2, id);
    const heard = scenario.nodes.flatMap((node) => [node.text, ...node.options.map((option) => option.text)]).join('\n');
    for (const item of scenario.vocabulary) {
      const word = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(heard, new RegExp(`\\b${word}\\b`, 'i'), `${id} ${item.word}`);
    }
    for (const node of scenario.nodes) {
      assert.equal(node.options.filter((option) => option.quality === 'correct').length, 1, node.id);
      const line = byFile.get(`${node.audioKey}.mp3`);
      assert.equal(line?.text, node.text, node.audioKey);
      assert.equal(line?.voice, 'en-US-AvaMultilingualNeural');
      assert.equal(line?.role, 'interlocutor');
      assert.equal(line?.speaker, scenario.character.name);
      node.options.forEach((option, index) => {
        const file = `${replyAudioKey(node.audioKey, index)}.mp3`;
        const clip = byFile.get(file);
        assert.equal(clip?.text, option.text, file);
        assert.equal(clip?.voice, 'en-US-AndrewMultilingualNeural');
        assert.equal(clip?.role, 'learner');
        assert.equal(existsSync(new URL(`../public/situations/audio/${file}`, import.meta.url)), true, file);
      });
      assert.equal(existsSync(new URL(`../public/situations/audio/${node.audioKey}.mp3`, import.meta.url)), true, node.audioKey);
    }
  }
});

function correctPlay(scenarioId: string): SituationTurn[] {
  const scenario = SITUATION_SCENARIOS.find((item) => item.id === scenarioId);
  if (!scenario) throw new Error(scenarioId);
  const turns: SituationTurn[] = [];
  let id = scenario.start;
  const seen = new Set<string>();
  while (!seen.has(id) && turns.length < 12) {
    const node = scenarioNode(scenario, id);
    if (!node) break;
    seen.add(id);
    const option = node.options.find((item) => item.quality === 'correct');
    if (!option) break;
    turns.push({
      nodeId: node.id,
      optionId: option.id,
      text: option.text,
      quality: option.quality,
      explanation: option.explanation,
    });
    if (scenarioEnding(scenario, option.next)) break;
    id = option.next;
  }
  return turns;
}

test('shuffled replies keep their audio file, score, and next step', () => {
  const scenario = SITUATION_SCENARIOS.find((item) => item.id === 'bank-b1');
  if (!scenario) throw new Error('missing bank');
  const node = scenario.nodes[0];
  const once = shuffleSituationOptions(node.options, unitRandom(11));
  const again = shuffleSituationOptions(node.options, unitRandom(11));
  assert.deepEqual(again.map((entry) => entry.item.id), once.map((entry) => entry.item.id));
  assert.deepEqual(node.options.map((option) => option.id), [
    node.options[0].id,
    node.options[1].id,
    node.options[2].id,
  ]);
  assert.equal(new Set(once.map((entry) => entry.index)).size, 3);
  for (const entry of once) {
    assert.equal(entry.item, node.options[entry.index]);
    assert.equal(replyAudioKey(node.audioKey, entry.index), `${node.audioKey}-opt${entry.index + 1}`);
    assert.equal(entry.item.next, node.options[entry.index].next);
    assert.equal(entry.item.quality, node.options[entry.index].quality);
  }
  const orders = new Set<string>();
  for (let seed = 1; seed <= 40; seed += 1) {
    orders.add(shuffleSituationOptions(node.options, unitRandom(seed)).map((entry) => entry.index).join(''));
  }
  assert.ok(orders.size > 1);
  assert.ok([...orders].some((order) => order !== '012'));
  const replySlots = [0, 0, 0];
  for (let seed = 1; seed <= 240; seed += 1) {
    const order = shuffleSituationOptions(node.options, unitRandom(seed));
    const correctAt = order.findIndex((entry) => entry.item.quality === 'correct');
    replySlots[correctAt] += 1;
  }
  assert.ok(replySlots.every((count) => count > 0), replySlots.join(','));
  assert.ok(replySlots[0] < 240);
  const quizSlots = [0, 0, 0];
  for (const scenarioId of PLAYABLE) {
    const level = SITUATION_SCENARIOS.find((item) => item.id === scenarioId);
    if (!level) throw new Error(scenarioId);
    for (const question of situationQuiz(level, correctPlay(scenarioId))) {
      quizSlots[question.choices.findIndex((choice) => choice.correct)] += 1;
    }
  }
  assert.ok(quizSlots.every((count) => count > 0), quizSlots.join(','));
  assert.ok(quizSlots[0] < quizSlots.reduce((sum, count) => sum + count, 0));
});

test('every playable situation builds a five-question quiz from the visit', () => {
  for (const scenarioId of PLAYABLE) {
    const scenario = SITUATION_SCENARIOS.find((item) => item.id === scenarioId);
    if (!scenario) throw new Error(scenarioId);
    const turns = correctPlay(scenarioId);
    assert.ok(turns.length >= 1, scenarioId);
    const quiz = situationQuiz(scenario, turns);
    assert.equal(quiz.length, 5, scenarioId);
    assert.deepEqual(situationQuiz(scenario, turns), quiz);
    for (const question of quiz) {
      assert.equal(question.choices.length, 3, question.id);
      assert.equal(question.choices.filter((choice) => choice.correct).length, 1, question.id);
      assert.equal(new Set(question.choices.map((choice) => choice.text)).size, 3, question.id);
      assert.equal(question.prompt.includes('Situaciones'), false);
      if (question.id.startsWith('reply:')) {
        const node = scenarioNode(scenario, question.id.slice('reply:'.length));
        const correct = node?.options.find((option) => option.quality === 'correct');
        assert.equal(question.choices.find((choice) => choice.correct)?.text, correct?.text);
      }
      if (question.id.startsWith('meaning:')) {
        const word = question.id.slice('meaning:'.length);
        const item = scenario.vocabulary.find((entry) => entry.word === word);
        assert.equal(question.choices.find((choice) => choice.correct)?.text, item?.meaning);
      }
    }
  }
});
