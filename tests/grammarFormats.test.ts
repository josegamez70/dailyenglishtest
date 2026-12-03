import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGrammarPrompt,
  grammarFormatPlan,
  gradeGrammarItem,
  normalizeGrammarSet,
  normalizeTypedAnswer,
  type GrammarItem,
} from '../grammarSet.ts';

const request = { level: 'B1' as const, exercise: 'blanks' as const, topic: 'travel' };

const GAPS = [
  ['missed', 'miss', 'missing', 'misses', 'the train'],
  ['caught', 'catch', 'catching', 'catches', 'the bus'],
  ['boarded', 'board', 'boarding', 'boards', 'the plane'],
  ['left', 'leave', 'leaving', 'leaves', 'the station'],
] as const;

function gap(index: number): Record<string, unknown> {
  const [answer, a, b, c, noun] = GAPS[index % GAPS.length];
  return {
    format: 'gap',
    prompt: `She _____ ${noun} yesterday.`,
    options: [a, answer, b, c],
    correctAnswer: answer,
    explanation: 'Yesterday needs the past simple.',
  };
}

test('a new seed rotates the formats inside the same exercise', () => {
  const first = grammarFormatPlan('blanks', 0, 6);
  const second = grammarFormatPlan('blanks', 1, 6);
  const third = grammarFormatPlan('blanks', 2, 6);
  assert.notDeepEqual(first, second);
  assert.notDeepEqual(second, third);
  for (const plan of [first, second, third]) {
    assert.ok(new Set(plan).size >= 4, plan.join(','));
  }
  assert.equal(grammarFormatPlan('order', 0, 6).includes('order'), true);
  assert.equal(grammarFormatPlan('phrasal', 0, 6).includes('gap'), true);
});

test('the prompt asks for a mix and still keeps the gap rules', () => {
  const blanks = buildGrammarPrompt(request, undefined, { seed: 42 });
  assert.match(blanks, /Mix the formats/);
  assert.match(blanks, /1\. gap/);
  assert.match(blanks, /correct/);
  assert.match(blanks, /error/);
  assert.match(blanks, /transform/);
  assert.match(blanks, /match/);
  assert.match(blanks, /_____/);
  const order = buildGrammarPrompt({ level: 'B2', exercise: 'order', topic: '' }, undefined, { seed: 42 });
  assert.match(order, /Variation seed 42\. Vary the sentences so this set does not repeat an earlier one/);
  assert.equal(order.includes('structures or contrasts'), false);
  assert.equal(order.includes('Do not leave it first every time'), false);
});

test('a mixed payload keeps several formats and still accepts an old gap', () => {
  const raw = {
    items: [
      gap(1),
      gap(2),
      gap(3),
      {
        format: 'correct',
        prompt: 'Which sentence is correct?',
        options: [
          'She went home yesterday.',
          'She go home yesterday.',
          'She going home yesterday.',
          'She goed home yesterday.',
        ],
        correctAnswer: 'She went home yesterday.',
        explanation: 'Yesterday needs went.',
      },
      {
        format: 'error',
        prompt: 'Fix the mistake: She go to work yesterday.',
        options: [
          'She went to work yesterday.',
          'She go to work yesterday.',
          'She going to work yesterday.',
          'She goed to work yesterday.',
        ],
        correctAnswer: 'She went to work yesterday.',
        explanation: 'Yesterday needs the past simple.',
      },
      {
        format: 'transform',
        prompt: 'Rewrite the sentence. She finished the letter.',
        keyword: 'already',
        correctAnswer: 'She has already finished the letter.',
        explanation: 'Already sits with the present perfect.',
      },
      {
        format: 'match',
        prompt: 'Match the halves.',
        left: ['She has lived here', 'They arrived', 'I can swim', 'We were tired'],
        right: ['for ten years.', 'after lunch.', 'but he cannot.', 'so we left early.'],
        explanation: 'Each start has one ending.',
      },
      gap(4),
    ],
  };
  const result = normalizeGrammarSet(raw, request, { random: () => 0.2 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const formats = new Set(result.set.items.map((item) => (
    item.kind === 'rewrite' ? 'transform' : item.kind === 'match' ? 'match' : item.format ?? 'gap'
  )));
  assert.ok(formats.has('gap'));
  assert.ok(formats.has('correct'));
  assert.ok(formats.has('error'));
  assert.ok(formats.has('transform'));
  assert.ok(formats.has('match'));
  assert.equal(result.set.items.length, 6);
});

test('typed answers ignore case, space, and punctuation', () => {
  const item: GrammarItem = {
    kind: 'rewrite',
    format: 'transform',
    prompt: 'Rewrite the sentence. She finished the letter.',
    keyword: 'ALREADY',
    correctAnswer: 'She has already finished the letter.',
    explanation: 'Already sits with the present perfect.',
  };
  assert.equal(normalizeTypedAnswer("  SHE has already, finished the letter!! "), 'she has already finished the letter');
  assert.equal(gradeGrammarItem(item, 'she has already finished the letter').correct, true);
  assert.equal(gradeGrammarItem(item, 'She has already finished the letter.').correct, true);
  assert.equal(gradeGrammarItem(item, 'She finished the letter already yesterday.').correct, false);
  assert.equal(gradeGrammarItem(item, '   ').correct, false);
});

test('matching is right only when every half is paired', () => {
  const item: GrammarItem = {
    kind: 'match',
    format: 'match',
    prompt: 'Match the halves.',
    left: ['She has lived here', 'They arrived', 'I can swim', 'We were tired'],
    right: ['for ten years.', 'after lunch.', 'but he cannot.', 'so we left early.'],
    explanation: 'Each start has one ending.',
  };
  assert.equal(gradeGrammarItem(item, item.right).correct, true);
  assert.equal(gradeGrammarItem(item, [...item.right].reverse()).correct, false);
});

test('an old bank item with no format is still a gap', () => {
  const result = normalizeGrammarSet({
    items: Array.from({ length: 6 }, (_, index) => gap(index + 1)),
  }, request, { random: () => 0.1 });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.set.items.every((item) => item.kind === 'choice'), true);
});
