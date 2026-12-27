import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('daily challenge marks the chosen answer option as selected', () => {
  const page = read('../components/DailyChallengePage.tsx');
  assert.match(page, /challenge-choice/);
  assert.match(page, /selected \? ' is-selected' : ''/);
  assert.match(page, /checked=\{selected\}/);
  const css = read('../phase2.css');
  assert.match(css, /\.challenge-choice\.is-selected/);
  const editorial = read('../editorial.css');
  assert.match(editorial, /html\.editorial \.challenge-choice\.is-selected/);
  assert.match(editorial, /html\.editorial-dark \.challenge-choice\.is-selected/);
  assert.match(editorial, /html\.editorial-dark \.challenge-choice:not\(\.is-selected\)/);
  assert.match(editorial, /border-color:\s*#ffffff !important/);
  const retro = read('../retro95.css');
  assert.match(retro, /html\[data-theme="retro95"\] \.challenge-choice\.is-selected/);
});

test('saved daily challenge words turn green', () => {
  const page = read('../components/DailyChallengePage.tsx');
  assert.match(page, /challenge-word/);
  assert.match(page, /already \? ' is-saved' : ''/);
  assert.match(page, /challenge-word-save/);
  assert.match(page, /already \? '✓ Saved' : 'Save'/);
  const editorial = read('../editorial.css');
  assert.match(editorial, /html\.editorial \.challenge-word\.is-saved/);
  assert.match(editorial, /html\.editorial \.challenge-word-save\.is-saved/);
  assert.match(editorial, /html\.editorial-dark \.challenge-word-save\.is-saved/);
  const retro = read('../retro95.css');
  assert.match(retro, /html\[data-theme="retro95"\] button\.challenge-word-save\.is-saved/);
  assert.match(retro, /background:\s*#008000 !important/);
});

test('daily challenge review rows start collapsed and expand on tap', () => {
  const page = read('../components/DailyChallengePage.tsx');
  assert.match(page, /function ChallengeReview/);
  assert.match(page, /useState<Record<number, boolean>>\(\{\}\)/);
  assert.match(page, /aria-expanded=\{expanded\}/);
  assert.match(page, /aria-controls=\{panelId\}/);
  assert.match(page, /Correct ✓/);
  assert.match(page, /Incorrect ✗/);
  assert.match(page, /Expand missed/);
  assert.match(page, /Collapse all/);
  assert.match(page, /<ChallengeReview report=\{result\.report\} \/>/);
  assert.equal(page.includes('Your answer: {item.userAnswer}'), true);
  const review = page.slice(page.indexOf('function ChallengeReview'), page.indexOf('export function DailyChallengePage'));
  assert.match(review, /\{expanded && \(/);
  assert.match(review, /item\.question/);
  assert.match(review, /Why: \{item\.why\}/);
  const css = read('../phase2.css');
  assert.match(css, /\.challenge-review-item\.is-incorrect/);
  assert.match(css, /\.challenge-review-status\.is-correct/);
  assert.match(css, /\.challenge-review-status\.is-incorrect/);
});
