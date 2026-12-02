import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildShareLink, challengeShareOpen, decodeShare } from '../shareChallenge.ts';
import { madridDayKey } from '../tasks.ts';

const lesson = {
  day: '2026-03-28',
  level: 'B2',
  reading: {
    title: 'The late train',
    topic: 'Travel',
    story: 'The train left late. People waited on the platform.',
    quiz: [{
      question: 'When did the train leave?',
      options: ['Late', 'Early'],
      correctAnswer: 'Late',
      explanation: 'The first sentence says it left late.',
    }],
  },
  listening: {
    title: 'At the station',
    topic: 'Travel',
    story: 'Please stand back.',
    dialogue: [{ speaker: 'Ana', line: 'The next train is soon.' }],
    bankId: '33333333-3333-4333-8333-333333333333',
    quiz: [{
      question: 'What is soon?',
      options: ['The next train', 'The shop'],
      correctAnswer: 'The next train',
      explanation: 'Ana says the next train is soon.',
    }],
  },
  grammar: {
    title: 'Past simple',
    exercise: 'blanks',
    items: [{
      kind: 'choice',
      prompt: 'The train _____ late.',
      options: ['left', 'leave'],
      correctAnswer: 'left',
      explanation: 'Yesterday needs the past simple.',
    }],
  },
};

test('a shared daily challenge keeps the day and level and expires at midnight in Madrid', () => {
  assert.equal(challengeShareOpen('2026-03-28', new Date('2026-03-28T22:30:00Z')), true);
  assert.equal(challengeShareOpen('2026-03-28', new Date('2026-03-28T23:30:00Z')), false);
  assert.equal(madridDayKey(new Date('2026-03-28T23:30:00Z')), '2026-03-29');
  const link = buildShareLink('https://dailyenglishtest.es', {
    mode: 'challenge',
    title: 'Daily challenge',
    handle: 'DetestShare',
    percent: 80,
    senderCorrect: 4,
    senderTotal: 5,
    senderSeconds: 92,
    lesson,
  });
  assert.equal(link?.line, '@DetestShare got 4/5 in 1:32 (80%) — can you beat it?');
  const card = decodeShare(link?.url.split('#')[1] ?? '');
  assert.equal(card?.mode, 'challenge');
  assert.equal(card?.lesson.day, '2026-03-28');
  assert.equal(card?.lesson.level, 'B2');
  assert.equal((card?.lesson.listening as { bankId?: string }).bankId, '33333333-3333-4333-8333-333333333333');
  assert.equal(JSON.stringify(card).includes('audioUrl'), false);
  const stale = buildShareLink('https://dailyenglishtest.es', {
    mode: 'challenge',
    title: 'Daily challenge',
    handle: 'DetestShare',
    percent: 80,
    senderCorrect: 4,
    senderTotal: 5,
    senderSeconds: 92,
    lesson: { ...lesson, day: '2026-03-27' },
  });
  const old = decodeShare(stale?.url.split('#')[1] ?? '');
  assert.equal(challengeShareOpen(String(old?.lesson.day), new Date('2026-03-28T12:00:00Z')), false);
});

test('the share screen is on the result, and a shared play is not a second official attempt', () => {
  const page = readFileSync(new URL('../components/DailyChallengePage.tsx', import.meta.url), 'utf8');
  const resultAt = page.indexOf('aria-label="Challenge result"');
  const shareAt = page.indexOf('<ShareMenu');
  assert.ok(resultAt > -1 && shareAt > resultAt);
  assert.match(page, /mode: 'challenge'/);
  assert.match(page, /senderSeconds: result.seconds/);
  const play = readFileSync(new URL('../components/ChallengeSharePlay.tsx', import.meta.url), 'utf8');
  assert.match(play, /This challenge has ended/);
  assert.match(play, /Open today's challenge/);
  assert.match(play, /For more practice, go to dailyenglishtest\.es/);
  assert.match(play, /share-option/);
  assert.match(play, /aria-pressed=\{picked \|\| chosen\}/);
  assert.match(play, /You can do this exercise without an account/);
  assert.match(play, /This score is not saved, and it is not added to a scoreboard/);
  assert.match(play, /This is not your daily attempt/);
  assert.equal(play.includes('submitChallenge'), false);
  assert.equal(play.includes('daily_challenge_attempts'), false);
  assert.match(play, /saveTestResult/);
  const api = readFileSync(new URL('../api/daily-challenge.ts', import.meta.url), 'utf8');
  assert.match(api, /bankId: built\.listening\.bankId/);
  assert.equal(api.includes("from('daily_challenge_attempts').insert"), true);
});
