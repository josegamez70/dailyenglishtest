import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  answerMatchesShareStep,
  decodeGrammarAnswer,
  encodeGrammarAnswer,
  grammarItemFromShare,
  gradeShareGrammar,
  shareFeedbackLine,
  shareStepCorrectAnswer,
  shareStepUserAnswer,
} from '../shareGrammar.ts';
import type { GrammarItem } from '../grammarSet.ts';

const match = grammarItemFromShare({
  kind: 'match',
  format: 'match',
  prompt: 'Match the halves.',
  left: ['The intern who started', 'Since the printer broke', 'Having finished the report', 'The reason they left'],
  right: ['last week is very efficient.', 'down, we cannot print files.', 'early, he went home at four.', 'was that the office was cold.'],
  explanation: 'Each start has one ending.',
});

const order = grammarItemFromShare({
  kind: 'order',
  prompt: 'Put these parts in order.',
  chunks: ['a b', 'c', 'd e', 'f'],
  explanation: 'The parts make one sentence.',
});

const gap = grammarItemFromShare({
  kind: 'choice',
  prompt: 'She _____ the train yesterday.',
  options: ['miss', 'missed', 'missing', 'misses'],
  correctAnswer: 'missed',
  explanation: 'Yesterday needs the past simple.',
});

const rewrite = grammarItemFromShare({
  kind: 'rewrite',
  prompt: 'Rewrite the sentence.',
  keyword: 'ALTHOUGH',
  correctAnswer: 'Although it rained, we left.',
  explanation: 'Although introduces the contrast.',
});

test('a shared match item keeps its starts and endings', () => {
  assert.ok(match && match.kind === 'match');
  if (!match || match.kind !== 'match') return;
  assert.equal(match.left.length, 4);
  assert.equal(match.right.length, 4);
  assert.equal(grammarItemFromShare({ kind: 'match', prompt: 'Match the halves.', left: ['Only one'], right: ['ending here.'] }), null);
});

test('match scoring follows the logged-in pairs, not a joined paragraph', () => {
  assert.ok(match);
  if (!match || match.kind !== 'match') return;
  const correct = encodeGrammarAnswer(match, match.right);
  const swapped = encodeGrammarAnswer(match, [match.right[1], match.right[0], match.right[2], match.right[3]]);
  assert.equal(gradeShareGrammar(match, correct).correct, true);
  assert.equal(gradeShareGrammar(match, swapped).correct, false);
  assert.match(gradeShareGrammar(match, correct).userAnswer, /The intern who started last week is very efficient\./);
  assert.match(shareStepCorrectAnswer({ grammar: match, answer: '' }), /Since the printer broke down, we cannot print files\./);
  assert.equal(shareFeedbackLine({ grammar: match, answer: '' }, correct), 'Correct.');
  assert.match(shareFeedbackLine({ grammar: match, answer: '' }, swapped), /^Incorrect\. The intern who started/);
  assert.equal(JSON.stringify(decodeGrammarAnswer(match, correct)).includes('\n'), false);
  const joined = match.right.join(' ');
  assert.equal(answerMatchesShareStep({ grammar: match, answer: joined }, joined), false);
});

test('order scoring stays a list, so two sequences that share the same words do not both pass', () => {
  assert.ok(order && order.kind === 'order');
  if (!order || order.kind !== 'order') return;
  const right = encodeGrammarAnswer(order, order.chunks);
  const collision = encodeGrammarAnswer(order, ['a', 'b c', 'd', 'e f']);
  assert.equal(gradeShareGrammar(order, right).correct, true);
  assert.equal(order.chunks.join(' '), ['a', 'b c', 'd', 'e f'].join(' '));
  assert.equal(gradeShareGrammar(order, collision).correct, false);
});

test('gap fill, a correct sentence, and a rewrite use the grammar grader', () => {
  assert.ok(gap && gap.kind === 'choice');
  assert.ok(rewrite && rewrite.kind === 'rewrite');
  if (!gap || gap.kind !== 'choice' || !rewrite || rewrite.kind !== 'rewrite') return;
  assert.equal(gradeShareGrammar(gap, encodeGrammarAnswer(gap, 'missed')).correct, true);
  assert.equal(gradeShareGrammar(gap, encodeGrammarAnswer(gap, 'miss')).correct, false);
  assert.equal(shareFeedbackLine({ grammar: gap, answer: '' }, 'miss'), 'Incorrect. The answer is missed.');
  assert.equal(gradeShareGrammar(rewrite, 'although it rained we left').correct, true);
  assert.equal(shareStepUserAnswer({ grammar: gap, answer: 'miss' }, 'miss'), 'miss');
  const sentence = grammarItemFromShare({
    kind: 'choice',
    format: 'correct',
    prompt: 'Choose the correct sentence.',
    options: ['She go home.', 'She goes home.'],
    correctAnswer: 'She goes home.',
    explanation: 'She takes -s.',
  });
  assert.equal(sentence?.kind === 'choice' && sentence.format === 'correct', true);
});

test('the shared player shows tappable endings in slots and does not print them as a paragraph', () => {
  const player = readFileSync(new URL('../components/ShareGrammarQuestion.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8');
  const challenge = readFileSync(new URL('../components/ChallengeSharePlay.tsx', import.meta.url), 'utf8');
  assert.match(player, /Tap an ending for each start, in order\./);
  assert.match(player, /Ending…/);
  assert.match(player, /grade|encodeGrammarAnswer/);
  assert.match(player, /placeChunk/);
  assert.match(player, /undoChunk/);
  assert.match(player, /presentChunks/);
  assert.match(player, /presentOptions/);
  assert.match(player, /presentOrderChunks/);
  assert.equal(player.includes("draft.join(' ')"), false);
  assert.equal(player.includes('Tap the endings in the same order.'), false);
  assert.match(page, /ShareGrammarQuestion/);
  assert.match(page, /grammarItemFromShare/);
  assert.match(challenge, /ShareGrammarQuestion/);
  assert.match(challenge, /grammarItemFromShare/);
  assert.match(page, /share-option/);
  assert.match(page, /aria-pressed=\{picked \|\| chosen\}/);
  const kinds: GrammarItem['kind'][] = ['match', 'order', 'choice', 'rewrite'];
  for (const kind of kinds) assert.match(player, new RegExp(`item\\.kind === '${kind}'`));
  const css = readFileSync(new URL('../phase2.css', import.meta.url), 'utf8');
  assert.match(css, /button\.share-option\[data-share-choice="selected"\]/);
  assert.match(css, /background-color: #1d4ed8/);
  assert.match(css, /html\.dark button\.share-option\[data-share-choice="selected"\][\s\S]*background-color: #2563eb/);
  assert.match(css, /:not\(\[data-share-choice="selected"\]\):not\(\[aria-pressed="true"\]\)/);
  assert.match(css, /button\.share-option\[data-share-choice="correct"\]/);
  assert.match(css, /button\.share-option\[data-share-choice="wrong"\]/);
  assert.match(player, /aria-pressed=\{option === selected\}/);
  assert.match(player, /data-share-choice=\{state\}/);
});
