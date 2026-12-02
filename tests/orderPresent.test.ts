import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeGrammarSet, presentChunks, presentOptions } from '../grammarSet.ts';

const sentence = [
  'Not only did the manager refuse to accept the blame,',
  'but she also asked the team to rewrite the report',
  'before the client arrived that afternoon.',
  'The mistake had started with one wrong total.',
  'Nobody noticed it until the invoice went out.',
];

test('put-in-order chunks are shuffled once and stay shuffled', () => {
  const shown = presentChunks(sentence, '2026-12-02|C1|0');
  assert.equal(shown.length, sentence.length);
  assert.equal(shown.join('|') === sentence.join('|'), false);
  assert.deepEqual(presentChunks(sentence, '2026-12-02|C1|0'), shown);
  assert.notDeepEqual(presentChunks(sentence, '2026-12-02|C1|1'), shown);
});

test('choice letters are spread across A B C and D', () => {
  const options = ['alpha', 'bravo', 'charlie', 'delta'];
  const counts = [0, 0, 0, 0];
  for (let index = 0; index < 400; index += 1) {
    const shown = presentOptions(options, `question ${index}`);
    const place = shown.indexOf('alpha');
    counts[place] += 1;
  }
  counts.forEach((count, index) => {
    assert.ok(count >= 70, `letter ${'ABCD'[index]} was ${count} (${counts.join(',')})`);
  });
});

test('a C1 order item can be an everyday sentence', () => {
  const items = ['Maya', 'Luis', 'Nora', 'Owen'].map((name) => ({
    chunks: [
      `${name} called her manager as soon as she arrived,`,
      'because the presentation could not start without her,',
      'and she asked them to open the slides,',
      'which the finance director had checked that morning,',
      'before everyone sat down for the review.',
    ],
    explanation: 'The reason follows the call, and the slides were checked that morning.',
  }));
  const result = normalizeGrammarSet({ items }, { level: 'C1', exercise: 'order', topic: '' });
  assert.equal(result.ok, true, result.ok ? '' : result.problems.join(' | '));
  if (!result.ok) return;
  assert.equal(result.set.items.every((item) => item.kind === 'order' && !item.chunks[0].startsWith('Not only')), true);
});

test('the challenge shows shuffled parts and does not sort choices alphabetically', () => {
  const page = readFileSync(new URL('../components/DailyChallengePage.tsx', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/daily-challenge.ts', import.meta.url), 'utf8');
  assert.match(page, /presentChunks/);
  assert.equal(page.includes('remaining = chunks.filter'), false);
  assert.match(api, /presentOptions/);
  assert.match(api, /presentChunks/);
  assert.equal(api.includes('localeCompare'), false);
});
