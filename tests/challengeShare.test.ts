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
  assert.equal(card?.title, 'Daily challenge · 2026-03-28');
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

test('a daily challenge that cannot fit in a URL is still shared as a card', () => {
  const sentence = 'The committee reviewed the proposal before the evening meeting. ';
  const huge = {
    ...lesson,
    reading: { ...lesson.reading, story: sentence.repeat(120) },
    listening: {
      ...lesson.listening,
      story: sentence.repeat(120),
      dialogue: Array.from({ length: 30 }, (_, index) => ({
        speaker: 'Ana',
        line: `Turn ${index}. ${sentence.repeat(4)}`,
      })),
    },
  };
  const share = buildShareLink('https://dailyenglishtest.es', {
    mode: 'challenge',
    title: 'Daily challenge',
    handle: 'DetestShare',
    percent: 60,
    senderCorrect: 9,
    senderTotal: 15,
    senderSeconds: 640,
    lesson: huge,
  });
  assert.ok(share);
  assert.equal('url' in share, false);
  if (!share || !('card' in share)) return;
  assert.ok(JSON.stringify(share.card).length < 200000);
  assert.equal(share.line, '@DetestShare got 9/15 in 10:40 (60%) — can you beat it?');
  assert.equal(share.card.mode, 'challenge');
  assert.equal(share.card.lesson.level, 'B2');
  assert.equal(share.card.senderCorrect, 9);
  assert.equal(String(share.card.lesson.day), '2026-03-28');
  const short = buildShareLink('https://dailyenglishtest.es', {
    mode: 'reading',
    title: 'The late train',
    handle: 'DetestShare',
    percent: 100,
    lesson: {
      story: 'The train left late.',
      quiz: lesson.reading.quiz,
    },
  });
  assert.match(short && 'url' in short ? short.url : '', /^https:\/\/dailyenglishtest\.es\/share#/);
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
  assert.match(play, /<ShareCreateCta \/>/);
  assert.match(play, /share-option/);
  assert.match(play, /aria-pressed=\{picked \|\| chosen\}/);
  assert.equal(play.includes('setTranscriptOpen(false)'), false);
  assert.match(play, /holdScroll/);
  const shared = readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8');
  assert.equal(shared.includes('setTranscriptOpen(false)'), false);
  assert.match(shared, /holdScroll/);
  assert.match(page, /holdScroll\(\(\) => onChange\(option\)\)/);
  const store = readFileSync(new URL('../shareStore.ts', import.meta.url), 'utf8');
  assert.ok(store.indexOf('create_share_code') < store.indexOf('create_shared_exercise'));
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
