import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { headerBarBottom, quizScrollTop } from '../scrollQuiz.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the next question sits just under the sticky header', () => {
  assert.equal(quizScrollTop(400, 200, 56, 12), 532);
  assert.equal(quizScrollTop(20, 0, 64, 12), 0);
  assert.equal(headerBarBottom({ top: 0, bottom: 64, height: 64 }, 800), 64);
  assert.equal(headerBarBottom({ top: 0, bottom: 800, height: 800 }, 800), null);
  assert.equal(headerBarBottom({ top: 40, bottom: 100, height: 60 }, 800), null);
});

test('quiz next actions scroll to the question instead of the page top', () => {
  const app = read('../App.tsx');
  const next = app.slice(app.indexOf('const handleNextQuestion'), app.indexOf('if (finishing) return'));
  assert.match(next, /quizQuestion\.scrollNext\(\)/);
  assert.equal(next.includes('scrollTo'), false);
  assert.match(app, /ref=\{quizQuestion\.ref\}/);
  for (const file of [
    '../components/GrammarPage.tsx',
    '../components/VocabularyPage.tsx',
    '../components/SharePage.tsx',
    '../components/ChallengeSharePlay.tsx',
  ]) {
    const source = read(file);
    assert.match(source, /useQuizQuestionAnchor/);
    assert.match(source, /quizQuestion\.scrollNext\(\)/);
    assert.match(source, /ref=\{quizQuestion\.ref\}/);
  }
  assert.equal(read('../components/GrammarPage.tsx').includes('window.scrollTo({ top: 0 })'), false);
  assert.equal(read('../components/VocabularyPage.tsx').includes('window.scrollTo({ top: 0 })'), false);
});
