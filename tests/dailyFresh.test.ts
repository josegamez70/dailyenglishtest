import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { challengeReadingProblems, freshReadingPrompt, freshTopic, freshWindow, parseFreshReading } from '../challengeFresh.ts';
import { generateDailyReading } from '../dailyChallengeGenerate.ts';
import { CHALLENGE_DEDUP_AFTER } from '../challengePick.ts';
import type { ReadingBankPiece } from '../exerciseBank.ts';

function sentence(number: number): string {
  return `The shopkeeper counted ${number} winter heaters again and wrote the price on the card.`;
}

function samplePiece(): ReadingBankPiece {
  const first = Array.from({ length: 6 }, (_, index) => sentence(index + 1)).join(' ');
  const second = Array.from({ length: 6 }, (_, index) => sentence(index + 7)).join(' ');
  const story = `${first}\n\n${second}`;
  const quiz = [1, 2, 3, 4, 5].map((number) => ({
    question: `What number of heaters is counted in sentence ${number}?`,
    options: ['A higher price', 'A lower price', 'The same price', 'No price at all'],
    correctAnswer: 'The same price',
    explanation: 'The card keeps the price the shopkeeper wrote.',
    supportingSentence: sentence(number),
  }));
  return {
    level: 'B1',
    topic: 'economy_finance',
    title: 'Counting the Winter Heaters',
    story,
    vocabulary: [
      { word: 'shopkeeper', definition: 'a person who runs a shop' },
      { word: 'winter', definition: 'the cold season' },
      { word: 'heaters', definition: 'machines that make a room warm' },
      { word: 'price', definition: 'what something costs' },
      { word: 'card', definition: 'a small piece of stiff paper' },
      { word: 'counted', definition: 'found how many there were' },
    ],
    quiz,
  };
}

test('a fresh reading must pass the bank checks and the two-paragraph rule', () => {
  const piece = samplePiece();
  assert.deepEqual(challengeReadingProblems(piece, { titles: [], topics: [] }), []);
  assert.ok(challengeReadingProblems(piece, { titles: [piece.title], topics: [] }).includes('repeat title'));
  assert.ok(challengeReadingProblems(piece, { titles: [], topics: ['Economy / Finance'] }).includes('repeat topic'));
  const broken = { ...piece, story: 'Too short to use.\n\nStill too short.' };
  assert.ok(challengeReadingProblems(broken, { titles: [], topics: [] }).length > 0);
});

test('the topic avoids ones used in the last 60 days, and 4 December stays on the bank', () => {
  const topic = freshTopic('2026-12-05', 'C1', ['Economy / Finance', 'economy_finance']);
  assert.notEqual(topic.value, 'economy_finance');
  assert.notEqual(topic.label, 'Economy / Finance');
  assert.equal(freshWindow('2026-12-05').length, 60);
  assert.equal(freshWindow('2026-12-05')[0], '2026-12-04');
  const api = readFileSync(new URL('../api/daily-challenge.ts', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../dailyChallengeStore.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261214_daily_challenges.sql', import.meta.url), 'utf8');
  assert.match(store, /input\.day <= CHALLENGE_DEDUP_AFTER/);
  assert.equal(CHALLENGE_DEDUP_AFTER, '2026-12-04');
  assert.match(api, /ensureDailyReading/);
  assert.match(api, /kind: 'listening'/);
  assert.match(sql, /create table if not exists public\.daily_challenges/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.daily_challenges from public, anon, authenticated/);
  assert.equal(sql.toLowerCase().includes('update public.exercise_bank'), false);
  const schedule = readFileSync(new URL('../api/daily-challenge-schedule.ts', import.meta.url), 'utf8');
  assert.match(schedule, /5,35 22,23 \* \* \*/);
  const made = awaitGenerate();
  return made;

  async function awaitGenerate() {
    const piece = samplePiece();
    const raw = JSON.stringify({
      title: piece.title,
      story: piece.story,
      vocabulary: piece.vocabulary,
      quiz: piece.quiz,
    });
    const generated = await generateDailyReading({
      level: 'B1',
      topic: { value: 'economy_finance', label: 'Economy / Finance' },
      avoidTitles: [],
      avoidTopics: [],
      attempts: 1,
      complete: async () => raw,
    });
    assert.equal(generated.ok, true);
    if (!generated.ok) return;
    assert.equal(generated.reading.title, piece.title);
    assert.match(generated.reading.story, /shopkeeper counted 1 winter heaters/);
    assert.equal(generated.attempts.length, 1);
    assert.equal(generated.attempts[0].ok, true);
  }
});

test('a supporting sentence without its period still matches the story', () => {
  const piece = samplePiece();
  const raw = JSON.stringify({
    title: piece.title,
    story: piece.story,
    vocabulary: piece.vocabulary,
    quiz: piece.quiz.map((item) => ({ ...item, supportingSentence: item.supportingSentence.replace(/\.$/, '') })),
  });
  const parsed = parseFreshReading(raw, 'B1', { value: 'economy_finance', label: 'Economy / Finance' });
  assert.ok(parsed);
  if (!parsed) return;
  assert.equal(parsed.quiz[0].supportingSentence.endsWith('.'), true);
  assert.deepEqual(challengeReadingProblems(parsed, { titles: [], topics: [] }), []);
});

test('a rejected draft is logged by its problem names and the next draft can pass', async () => {
  const piece = samplePiece();
  const good = JSON.stringify({ title: piece.title, story: piece.story, vocabulary: piece.vocabulary, quiz: piece.quiz });
  let calls = 0;
  const generated = await generateDailyReading({
    level: 'B1',
    topic: { value: 'economy_finance', label: 'Economy / Finance' },
    avoidTitles: [],
    avoidTopics: [],
    attempts: 2,
    complete: async () => {
      calls += 1;
      return calls === 1 ? '{' : good;
    },
  });
  assert.equal(generated.ok, true);
  assert.equal(generated.attempts[0].ok, false);
  assert.deepEqual(generated.attempts[0].problems, ['json']);
  assert.equal(generated.attempts[1].ok, true);
});

test('the dry-run endpoint returns the reading and does not write a row', () => {
  const prompt = freshReadingPrompt({ level: 'C1', topic: { value: 'science', label: 'Science' }, avoidTitles: [] });
  assert.match(prompt, /exactly two paragraphs/);
  assert.match(prompt, /10 sentences/);
  assert.match(prompt, /200 to 250 words/);
  assert.match(prompt, /exactly two paragraphs/);
  const long = samplePiece();
  const extra = Array.from({ length: 10 }, (_, index) => sentence(index + 20)).join(' ');
  long.story = `${long.story}\n\n${extra}`;
  assert.ok(challengeReadingProblems(long, { titles: [], topics: [] }).some((item) => item.startsWith('words ')));
  const dry = readFileSync(new URL('../api/daily-challenge-dry-run.ts', import.meta.url), 'utf8');
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  assert.match(dry, /wrote: false/);
  assert.match(dry, /x-daily-challenge-secret/);
  assert.equal(dry.includes('daily_challenges'), false);
  assert.match(toml, /\[functions\."daily-challenge-dry-run"\]\n  timeout = 26/);
  assert.match(toml, /\[functions\."daily-challenge-generate-background"\]\n  timeout = 900/);
  const background = readFileSync(new URL('../api/daily-challenge-generate-background.ts', import.meta.url), 'utf8');
  assert.match(background, /dailyChallenge: 'dry-run'/);
  assert.match(background, /wrote: false/);
});
