import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK_B1 } from '../situations/bank.ts';
import { adventureFor } from '../situations/adventures/index.ts';
import { SITUATION_CARDS } from '../situations/catalog.ts';
import {
  categoryCards,
  curatedBankItems,
  drawCategoryVisit,
  drawSituation,
  itemsForCategory,
  mergeSituationBank,
  poolForCategoryDraw,
  scenarioToTraining,
  trainingClipUrl,
  trainingScore,
} from '../situations/training.ts';

test('every catalog scenario converts into a playable Training visit', () => {
  const adventure = scenarioToTraining(BANK_B1);
  assert.equal(adventure.id, 'bank-b1');
  assert.equal(adventure.objectives[0]?.main, true);
  assert.equal(adventure.objectives.length, 3);
  assert.equal(adventure.briefing, BANK_B1.mission);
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
  assert.equal(curated.some((item) => item.placeId === 'airport' && item.kind === 'scenario'), false);
  assert.equal(new Set(curated.map((item) => item.id)).size, curated.length);
  const bank = mergeSituationBank([
    { id: 'archive:2026-12-11:B1', placeId: 'shopping', level: 'B1', title: 'Going Shopping', day: '2026-12-11' },
    { id: 'archive:2026-12-12:C1', placeId: 'hotel', level: 'C1', title: 'At the Hotel', day: '2026-12-12' },
    { id: 'airport-b1', placeId: 'airport', level: 'B1', title: 'At the Airport', day: '2026-12-10' },
  ]);
  assert.equal(bank.some((item) => item.kind === 'adventure' && item.sourceId === 'airport-b1'), true);
  assert.equal(bank.some((item) => item.kind === 'archive' && item.sourceId === 'airport-b1'), true);
  assert.equal(new Set(bank.map((item) => item.id)).size, bank.length);
  const cards = categoryCards(bank);
  assert.equal(cards.length, SITUATION_CARDS.length);
  assert.deepEqual(cards.map((card) => card.id), SITUATION_CARDS.map((card) => card.id));
  assert.equal(cards.find((card) => card.id === 'shopping')?.count, 1);
  assert.equal(cards.find((card) => card.id === 'hotel')?.count, 1);
  assert.ok((cards.find((card) => card.id === 'bank')?.count ?? 0) >= 3);
  const shopping = itemsForCategory(bank, 'shopping', 'B1');
  assert.equal(shopping.length, 1);
  const drawn = drawSituation(itemsForCategory(bank, 'bank', 'all'), 'scenario:bank-b1', () => 0);
  assert.ok(drawn);
  assert.notEqual(drawn?.id, 'scenario:bank-b1');
  const only = drawSituation(shopping, shopping[0]?.id ?? null, () => 0.9);
  assert.equal(only?.id, shopping[0]?.id);
});

test('choosing a level still draws a random category visit and skips an immediate repeat', () => {
  const curated = mergeSituationBank();
  assert.equal(itemsForCategory(curated, 'bank', 'B1').length, 1);
  assert.deepEqual(poolForCategoryDraw(curated, 'bank', 'B1').map((item) => item.id), ['scenario:bank-b1']);
  const laterPool = poolForCategoryDraw(curated, 'bank', 'B1', 'scenario:bank-b1');
  assert.equal(laterPool.length, 3);
  assert.deepEqual(laterPool.map((item) => item.level).sort(), ['B1', 'B2', 'C1']);

  const first = drawCategoryVisit(curated, 'bank', 'B1', null, () => 0.99);
  assert.equal(first?.id, 'scenario:bank-b1');
  assert.equal(first?.level, 'B1');
  const second = drawCategoryVisit(curated, 'bank', 'B1', first?.id ?? null, () => 0);
  assert.ok(second);
  assert.notEqual(second?.id, first?.id);
  const third = drawCategoryVisit(curated, 'bank', 'B1', second?.id ?? null, () => 0.99);
  assert.ok(third);
  assert.notEqual(third?.id, second?.id);

  const seen = new Set<string>();
  let previous: string | null = null;
  for (let step = 0; step < 12; step += 1) {
    const drawn = drawCategoryVisit(curated, 'hospital', 'C1', previous, () => (step % 3) / 3);
    assert.ok(drawn);
    if (previous) assert.notEqual(drawn?.id, previous);
    seen.add(drawn!.id);
    previous = drawn!.id;
  }
  assert.equal(seen.size > 1, true);

  const withArchives = mergeSituationBank([
    { id: 'archive:2026-12-11:B1', placeId: 'bank', level: 'B1', title: 'At the Bank', day: '2026-12-11' },
    { id: 'archive:2026-12-12:B2', placeId: 'bank', level: 'B2', title: 'At the Bank', day: '2026-12-12' },
  ]);
  const levelPool = poolForCategoryDraw(withArchives, 'bank', 'B1');
  assert.equal(levelPool.length, 2);
  assert.equal(levelPool.every((item) => item.level === 'B1'), true);
  const levelFirst = drawCategoryVisit(withArchives, 'bank', 'B1', null, () => 0);
  const levelSecond = drawCategoryVisit(withArchives, 'bank', 'B1', levelFirst?.id ?? null, () => 0);
  assert.equal(levelFirst?.level, 'B1');
  assert.equal(levelSecond?.level, 'B1');
  assert.notEqual(levelSecond?.id, levelFirst?.id);

  const shoppingOnly = mergeSituationBank([
    { id: 'archive:2026-12-11:B1', placeId: 'shopping', level: 'B1', title: 'Going Shopping', day: '2026-12-11' },
  ]);
  const lone = drawCategoryVisit(shoppingOnly, 'shopping', 'B1', 'archive:archive:2026-12-11:B1', () => 0.4);
  assert.equal(lone?.id, 'archive:archive:2026-12-11:B1');
  assert.equal(drawCategoryVisit(curated, 'travel', 'B1', null, () => 0), null);
});

test('every category keeps unique bank ids, including adventures and archives', () => {
  const archives = SITUATION_CARDS.flatMap((card, index) => ([
    { id: `archive:2026-12-${String(index + 1).padStart(2, '0')}:B1`, placeId: card.id, level: 'B1' as const, title: card.title, day: `2026-12-${String(index + 1).padStart(2, '0')}` },
  ]));
  const bank = mergeSituationBank(archives);
  assert.equal(new Set(bank.map((item) => item.id)).size, bank.length);
  for (const card of SITUATION_CARDS) {
    const items = bank.filter((item) => item.placeId === card.id);
    assert.ok(items.length >= 1, card.id);
    if (card.id === 'airport' || card.id === 'hospital') {
      assert.equal(items.some((item) => item.kind === 'adventure'), true, card.id);
    }
  }
  assert.equal(bank.filter((item) => item.placeId === 'airport' && item.kind === 'adventure').length, 3);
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
