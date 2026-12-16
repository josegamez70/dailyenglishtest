import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readingCatalogTopics } from '../exerciseBank.ts';
import { challengeReadingProblems, freshTopic, twoParagraphStory } from '../challengeFresh.ts';
import { grammarSetOpening, pickLeastServed, rehearsalAllowed, rehearsalDayOk, sameServedPiece, shouldReplaceBankReading, SKILL_SERVED_DAYS, READING_SERVED_DAYS, type ServedMark } from '../challengePick.ts';
import { preferReadingBand } from '../challengeFresh.ts';
import { readingWideSlice } from '../dailyChallenge.ts';
import { shiftMadridDay } from '../tasks.ts';

type Piece = { id: string; title: string; opening: string; level: string };

const OPENINGS = [
  'The harbour master counted the fishing boats before dawn.',
  'A violin teacher cancelled the evening recital downtown.',
  'Marble steps led visitors into the quiet museum gallery.',
  'The canyon guide pointed at the red rocks after lunch.',
  'Lanterns hung above the night market near the river.',
  'The meadow gate stuck after the heavy spring rain.',
  'Copper pipes rattled behind the old bakery kitchen.',
  'The sail tore while the crew crossed the open bay.',
  'Quartz dust covered the workbench in the small studio.',
  'The orchard fence needed paint before the weekend fair.',
];

function pieces(count: number, level: string): Piece[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${level}-${index}`,
    title: `${level} title ${index} ${OPENINGS[index % OPENINGS.length].slice(0, 24)}`,
    opening: `alpha${level}${index} beta${level}${index} gamma${level}${index} delta${level}${index}`,
    level,
  }));
}

function simulate(input: { days: number; pool: number; windowDays: number; near: boolean; level: string }): string[] {
  const rows = pieces(input.pool, input.level);
  const served: ServedMark[] = [];
  const picks: string[] = [];
  for (let index = 0; index < input.days; index += 1) {
    const day = shiftMadridDay('2026-12-05', index);
    const row = pickLeastServed({
      day,
      rows,
      served,
      windowDays: input.windowDays,
      near: input.near,
      id: (item) => item.id,
      title: (item) => item.title,
      opening: (item) => item.opening,
      usable: () => true,
    });
    assert.ok(row);
    if (!row) return picks;
    const recent = served.filter((item) => item.day >= shiftMadridDay(day, -input.windowDays));
    if (input.pool >= input.windowDays) {
      assert.equal(recent.some((item) => item.id === row.id), false);
    }
    picks.push(row.id);
    served.push({ day, id: row.id, title: row.title, opening: row.opening });
  }
  return picks;
}

test('60 days of readings and 30 days of skills do not repeat while the pool is large enough', () => {
  for (const level of ['B1', 'B2', 'C1']) {
    const readings = simulate({ days: 60, pool: 70, windowDays: READING_SERVED_DAYS, near: false, level });
    assert.equal(new Set(readings).size, 60);
    const skills = simulate({ days: 30, pool: 40, windowDays: SKILL_SERVED_DAYS, near: true, level });
    assert.equal(new Set(skills).size, 30);
  }
});

test('a pool smaller than the window is reused only at the full gap', () => {
  const picks = simulate({ days: 21, pool: 7, windowDays: 60, near: false, level: 'C1' });
  const last = new Map<string, number>();
  picks.forEach((id, index) => {
    const prev = last.get(id);
    if (prev != null) assert.ok(index - prev >= 7);
    last.set(id, index);
  });
  assert.equal(picks[7], picks[0]);
});

test('a near-duplicate opening is skipped even when the bank id is new', () => {
  const rows = pieces(3, 'B2');
  rows[1].opening = rows[0].opening;
  const served: ServedMark[] = [{ day: '2026-12-05', id: rows[0].id, title: rows[0].title, opening: rows[0].opening }];
  const picked = pickLeastServed({
    day: '2026-12-06',
    rows,
    served,
    windowDays: 30,
    near: true,
    id: (item) => item.id,
    title: (item) => item.title,
    opening: (item) => item.opening,
    usable: () => true,
  });
  assert.equal(picked?.id, rows[2].id);
  assert.equal(sameServedPiece(
    { id: 'new', title: 'Another title here', opening: rows[0].opening },
    served[0],
    true,
  ), true);
});

test('grammar and listening repeats are the sentences, not the instruction or the title', () => {
  const set = (first: string, second: string) => grammarSetOpening([
    { kind: 'order', prompt: 'Put the words in order.', chunks: [first] },
    { kind: 'order', prompt: 'Put the words in order.', chunks: [second] },
  ]);
  const first = set(
    'The manager announced that the project had been cancelled yesterday.',
    'The old theater is currently being renovated by the city.',
  );
  const copy = set(
    'The manager announced that the project had been cancelled yesterday.',
    'The old theater is currently being renovated by the city.',
  );
  const other = set(
    'The baker saved the last loaf for the morning queue.',
    'Children planted sunflowers beside the school garden.',
  );
  assert.equal(sameServedPiece(
    { id: 'new-order', title: 'Put in order', opening: copy },
    { day: '2099-06-10', id: 'old-order', title: 'Put in order', opening: first },
    true,
  ), true);
  assert.equal(sameServedPiece(
    { id: 'other-order', title: 'Put in order', opening: other },
    { day: '2099-06-10', id: 'old-order', title: 'Put in order', opening: first },
    true,
  ), false);
  assert.equal(sameServedPiece(
    { id: 'listen-b', title: 'Travel', opening: 'Please have your passport ready at the counter.' },
    { day: '2099-06-10', id: 'listen-a', title: 'Travel', opening: 'The museum closes early on Monday afternoons.' },
    true,
  ), false);
});

test('a fallback reading stays near the level band instead of the whole article', () => {
  const band = preferReadingBand('B1', [
    { item: 'long', words: 440 },
    { item: 'close', words: 170 },
    { item: 'over', words: 339 },
  ]);
  assert.deepEqual(band, ['close']);
  const closest = preferReadingBand('C1', [
    { item: 'article', words: 440 },
    { item: 'near', words: 270 },
  ]);
  assert.deepEqual(closest, ['near']);
  assert.equal(rehearsalAllowed('production'), false);
  assert.equal(rehearsalAllowed('deploy-preview'), true);
  assert.equal(rehearsalAllowed(''), true);
  assert.equal(rehearsalDayOk('2099-01-01'), true);
  assert.equal(rehearsalDayOk('2026-12-16'), false);
  assert.equal(rehearsalDayOk('2099-1-1'), false);
  const rehearse = readFileSync(new URL('../api/daily-challenge-rehearse.ts', import.meta.url), 'utf8');
  assert.match(rehearse, /rehearsalAllowed/);
  assert.match(rehearse, /rehearsalDayOk/);
  assert.match(rehearse, /useCurrentHistory/);
  assert.match(rehearse, /piecesFor/);
  assert.equal(rehearse.includes('CONTEXT'), false);
});

test('every catalog topic used in 60 days no longer blocks a new story, and a long reading can fold into two parts', () => {
  const topics = readingCatalogTopics().flatMap((topic) => [topic.value, topic.label]);
  assert.ok(topics.length < 60);
  const topic = freshTopic('2026-12-16', 'B1', topics);
  assert.equal(topic.fresh, false);
  const story = ['Alpha fact lives here.', 'Beta fact lives here.', 'Gamma fact lives here.', 'Delta fact lives here.'].join('\n\n');
  const quiz = [
    'Alpha fact lives here.',
    'Alpha fact lives here.',
    'Beta fact lives here.',
    'Beta fact lives here.',
    'Gamma fact lives here.',
  ].map((sentence, index) => ({ question: `Question number ${index} is long enough`, supportingSentence: sentence }));
  assert.equal(readingWideSlice(story, quiz)?.story.includes('Beta'), true);
  const folded = twoParagraphStory(`${story}\n\nExtra sentence lives here.`);
  assert.equal(folded.split(/\n\s*\n/).length, 2);
  const piece = {
    level: 'B1' as const,
    topic: topic.value,
    title: 'A brand new winter title',
    story: folded,
    vocabulary: [
      { word: 'fact', definition: 'a thing that is true' },
      { word: 'lives', definition: 'stays' },
      { word: 'here', definition: 'in this place' },
      { word: 'Alpha', definition: 'the first' },
      { word: 'Beta', definition: 'the second' },
      { word: 'Gamma', definition: 'the third' },
    ],
    quiz: quiz.map((item) => ({
      ...item,
      options: ['One', 'Two', 'Three', 'Four'],
      correctAnswer: 'One',
      explanation: 'The sentence says so.',
    })),
  };
  assert.equal(challengeReadingProblems(piece, { titles: [], topics }).includes('repeat topic'), true);
  assert.equal(challengeReadingProblems(piece, { titles: [], topics }, { allowRepeatTopic: true }).includes('repeat topic'), false);
  assert.equal(shouldReplaceBankReading({ source: 'bank', day: '2026-12-16', today: '2026-12-16', hasAttempt: false }), true);
  assert.equal(shouldReplaceBankReading({ source: 'bank', day: '2026-12-15', today: '2026-12-16', hasAttempt: false }), false);
  assert.equal(shouldReplaceBankReading({ source: 'bank', day: '2026-12-16', today: '2026-12-16', hasAttempt: true }), false);
  assert.equal(shouldReplaceBankReading({ source: 'generated', day: '2026-12-16', today: '2026-12-16', hasAttempt: false }), false);
});
