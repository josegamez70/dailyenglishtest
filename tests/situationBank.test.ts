import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK_B1 } from '../situations/bank.ts';
import { adventureFor } from '../situations/adventures/index.ts';
import { SITUATION_CARDS } from '../situations/catalog.ts';
import {
  categoryCards,
  curatedBankItems,
  drawSituation,
  itemsForCategory,
  mergeSituationBank,
  scenarioToTraining,
  trainingClipUrl,
  trainingScore,
} from '../situations/training.ts';

test('every catalog scenario converts into a playable Training visit', () => {
  const adventure = scenarioToTraining(BANK_B1);
  assert.equal(adventure.id, 'bank-b1');
  assert.equal(adventure.objectives[0]?.main, true);
  assert.equal(adventure.nodes.length, BANK_B1.nodes.length);
  assert.equal(adventure.nodes[0]?.options[0]?.audioKey, `${BANK_B1.nodes[0].audioKey}-opt1`);
  assert.equal(adventure.outcomes.some((item) => item.kind === 'accomplished'), true);
  const hospital = adventureFor('hospital', 'B1');
  assert.ok(hospital);
});

test('the category bank merges curated visits with archived daily situations', () => {
  const curated = curatedBankItems();
  assert.equal(curated.some((item) => item.placeId === 'bank' && item.kind === 'scenario'), true);
  assert.equal(curated.some((item) => item.placeId === 'hospital' && item.kind === 'adventure'), true);
  assert.equal(curated.some((item) => item.placeId === 'airport' && item.kind === 'adventure'), true);
  const bank = mergeSituationBank([
    { id: 'archive-2026-12-11-b1', placeId: 'shopping', level: 'B1', title: 'Going Shopping', day: '2026-12-11' },
    { id: 'archive-2026-12-12-c1', placeId: 'hotel', level: 'C1', title: 'At the Hotel', day: '2026-12-12' },
  ]);
  const cards = categoryCards(bank);
  assert.equal(cards.length, SITUATION_CARDS.length);
  assert.deepEqual(cards.map((card) => card.id), SITUATION_CARDS.map((card) => card.id));
  assert.equal(cards.find((card) => card.id === 'shopping')?.count, 1);
  assert.equal(cards.find((card) => card.id === 'hotel')?.count, 1);
  assert.ok((cards.find((card) => card.id === 'bank')?.count ?? 0) >= 3);
  const shopping = itemsForCategory(bank, 'shopping', 'B1');
  assert.equal(shopping.length, 1);
  const drawn = drawSituation(itemsForCategory(bank, 'bank', 'all'), 'bank-b1', () => 0);
  assert.ok(drawn);
  assert.notEqual(drawn?.id, 'bank-b1');
  const only = drawSituation(shopping, shopping[0]?.id ?? null, () => 0.9);
  assert.equal(only?.id, shopping[0]?.id);
});

test('Training clips prefer stored daily audio and score optimal replies', () => {
  assert.equal(trainingClipUrl('n1', { n1: 'https://example.test/n1.mp3' }, 'files'), 'https://example.test/n1.mp3');
  assert.equal(trainingClipUrl('bank-b1-welcome', undefined, 'files'), '/situations/audio/bank-b1-welcome.mp3');
  assert.equal(trainingClipUrl('hospital-b1-open', undefined, 'adv'), '/situations/audio/adv/hospital-b1-open.mp3');
  const score = trainingScore([
    { quality: 'optimal' },
    { quality: 'acceptable' },
    { quality: 'ineffective' },
  ]);
  assert.equal(score.quizScore, 1);
  assert.equal(score.quizTotal, 3);
  assert.equal(score.percent, 50);
});
