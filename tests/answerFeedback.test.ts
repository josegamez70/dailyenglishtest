import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('checked answers open one shared feedback dialog', () => {
  const modal = read('../components/AnswerFeedback.tsx');
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /aria-label="Close feedback"/);
  assert.match(modal, /event\.key === 'Escape'/);
  assert.match(modal, /document\.body\.style\.overflow = 'hidden'/);
  assert.match(modal, /Ver explicación/);
  const css = read('../answerFeedback.css');
  assert.match(css, /position:\s*fixed/);
  assert.match(css, /max-height:\s*85dvh/);
  assert.match(css, /width:\s*min\(480px, calc\(100vw - 2rem\)\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /html\.editorial-dark \.answer-feedback-card/);
  assert.match(css, /html\[data-theme="retro95"\] \.answer-feedback-card/);
  for (const file of [
    '../App.tsx',
    '../components/GrammarPage.tsx',
    '../components/VocabularyPage.tsx',
    '../components/SharePage.tsx',
    '../components/ChallengeSharePlay.tsx',
  ]) {
    assert.match(read(file), /<AnswerFeedback/);
  }
  assert.equal(read('../components/DailyChallengePage.tsx').includes('AnswerFeedback'), false);
  assert.equal(read('../components/SituationsPrototype.tsx').includes('AnswerFeedback'), false);
  assert.match(read('../components/GrammarPage.tsx'), /grammarAdvanceLabel\(checked, index >= items\.length - 1\)/);
});
