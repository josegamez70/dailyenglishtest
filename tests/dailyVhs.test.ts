import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VHS_TAPES, tapeImageSrc } from '../data/vhsTapes.ts';
import {
  archivedDailyVhs,
  chooseDailyVhsGenre,
  chooseDailyVhsLevel,
  curatedShelfCard,
  dailyShelfCard,
  dailyVhsModelProblem,
  dailyVhsProblems,
  dailyVhsPrompt,
  dailyVhsRetryDue,
  dailyVhsTapeId,
  fallbackDailyTape,
  generateDailyVhs,
  genreCoverId,
  groupVhsBank,
  isArchivedDailyVhsDay,
  mergeVhsBank,
  parseDailyVhs,
  playableVhsTape,
  shelfGenreFor,
  VHS_SHELF_GENRES,
} from '../dailyVhs.ts';
import { resolveVhsAudioLine } from '../vhsTapeAudio.ts';

const DAY = '2026-12-11';

function sampleTape(overrides: Record<string, unknown> = {}) {
  const base = VHS_TAPES[0];
  return {
    title: 'Night Desk Twelve',
    year: 1994,
    genre: 'Thriller',
    place: 'Airport',
    level: 'B1',
    imageAlt: 'An empty airport gate at dusk, with rows of seats facing a jet bridge.',
    turns: base.turns,
    quiz: base.quiz,
    grammar: base.grammar,
    words: base.words,
    builder: base.builder,
    ...overrides,
  };
}

test('daily VHS genres map onto the club shelves and reuse a real cover still', () => {
  assert.equal(shelfGenreFor('Retro sci-fi'), 'Sci-Fi');
  assert.equal(shelfGenreFor('Light thriller'), 'Thriller');
  assert.equal(shelfGenreFor('Urban comedy'), 'Comedy');
  assert.equal(shelfGenreFor('Everyday mystery'), 'Mystery');
  assert.equal(shelfGenreFor('Coastal suspense'), 'Suspense');
  assert.equal(shelfGenreFor('Newsroom drama'), 'Drama');
  assert.equal(shelfGenreFor('Horror'), 'Horror');
  assert.equal(shelfGenreFor('Action/Adventure'), 'Action/Adventure');
  for (const genre of VHS_SHELF_GENRES) {
    const cover = genreCoverId(genre);
    assert.equal(tapeImageSrc(`daily-${DAY}`, cover).startsWith('/videoclub/'), true);
    assert.equal(tapeImageSrc(`daily-${DAY}`, cover).endsWith('.jpg'), true);
    assert.equal(tapeImageSrc('missing-daily-cover', 'no-such-cover'), '/videoclub/midnight-payphone.jpg');
  }
  const grouped = groupVhsBank(VHS_TAPES.map(curatedShelfCard), 'all');
  assert.deepEqual(grouped.map((shelf) => shelf.genre), ['Sci-Fi', 'Thriller', 'Mystery', 'Comedy', 'Drama', 'Suspense']);
  assert.equal(grouped.flatMap((shelf) => shelf.tapes).length, 12);
});

test('a generated daily tape parses, stays playable, and keeps a cover', async () => {
  const parsed = parseDailyVhs(JSON.stringify(sampleTape()), {
    day: DAY,
    genre: 'Thriller',
    level: 'B1',
  });
  assert.ok(parsed.tape);
  assert.equal(parsed.tape?.id, dailyVhsTapeId(DAY));
  assert.equal(parsed.tape?.coverId, genreCoverId('Thriller'));
  assert.equal(tapeImageSrc(parsed.tape!.id, parsed.tape!.coverId), '/videoclub/last-boarding-call.jpg');
  assert.equal(dailyVhsProblems(parsed.tape!).length, 0);
  const generated = await generateDailyVhs({
    day: DAY,
    attempts: 1,
    complete: async () => JSON.stringify(sampleTape()),
  });
  assert.equal(generated.ok, true);
  const line = resolveVhsAudioLine(dailyVhsTapeId(DAY), 0, generated.ok ? generated.tape : null);
  assert.match(line?.turn.line ?? '', /night flight to Lisbon/);
  const blocked = parseDailyVhs(JSON.stringify(sampleTape()), {
    day: DAY,
    genre: 'Thriller',
    level: 'B1',
    avoidTitles: ['Night Desk Twelve'],
  });
  assert.equal(blocked.tape, null);
  assert.ok(blocked.tape === null && blocked.problems.includes('repeat title'));
  const messy = sampleTape({
    quiz: VHS_TAPES[0].quiz.map((item) => ({
      question: item.prompt,
      choices: item.options.map((text) => ({ text })),
      answer: String.fromCharCode(65 + item.answer),
      explanation: item.why,
    })),
    grammar: VHS_TAPES[0].grammar.map((item) => ({
      sentence: item.line.replace(/\.$/, ''),
      answer: item.answer,
      options: item.options.filter((option) => option !== item.answer).concat(['unused']),
      explanation: item.why,
    })),
    words: VHS_TAPES[0].words.map((word) => ({
      word: word.term,
      definition: word.meaning,
      example: word.quote,
    })),
    builder: VHS_TAPES[0].builder.map((item) => ({
      line: item.prompt.replace('______', item.answer),
      answer: item.answer,
      options: item.options,
    })),
  });
  const repaired = parseDailyVhs(JSON.stringify(messy), { day: DAY, genre: 'Horror', level: 'B2' });
  assert.ok(repaired.tape);
  assert.equal(repaired.tape?.genre, 'Horror');
  assert.equal(repaired.tape?.level, 'B2');
  const broken = parseDailyVhs(JSON.stringify({ title: 'Broken Tape', turns: [] }), {
    day: DAY,
    genre: 'Horror',
    level: 'B1',
  });
  assert.equal(broken.tape, null);
  assert.ok(broken.tape === null && broken.problems.includes('turns'));
  assert.equal(broken.tape === null && broken.problems.includes('shape'), false);
  assert.equal(dailyVhsModelProblem(new Error('CLIENT_TIMEOUT')), 'timeout');
  assert.equal(dailyVhsRetryDue(new Date(Date.now() - 11 * 60 * 1000).toISOString()), true);
  assert.equal(dailyVhsRetryDue(new Date().toISOString()), false);
  assert.match(dailyVhsPrompt({ day: DAY, genre: 'Sci-Fi', level: 'C1', avoidTitles: ['Neon Diner 1994'] }), /Sci-Fi/);
  assert.equal(chooseDailyVhsGenre(DAY), chooseDailyVhsGenre(DAY));
  assert.equal(chooseDailyVhsLevel(DAY), chooseDailyVhsLevel(DAY));
  assert.equal(fallbackDailyTape(DAY).id, fallbackDailyTape(DAY).id);
  const auction = VHS_TAPES.find((tape) => tape.id === 'the-auction-lot');
  assert.ok(auction);
  assert.equal(dailyShelfCard(auction!, '').image, '/videoclub/the-auction-lot.jpg');
});

test('past generated daily tapes join the bank, and today or skipped stay out', () => {
  assert.equal(isArchivedDailyVhsDay('2026-12-23', '2026-12-24'), true);
  assert.equal(isArchivedDailyVhsDay('2026-12-24', '2026-12-24'), false);
  const tape = playableVhsTape(sampleTape(), { day: DAY, genre: 'Thriller', level: 'B1' });
  assert.ok(tape);
  const payload = { genre: 'Thriller', level: 'B1', tape };
  const archived = archivedDailyVhs({ day: DAY, source: 'generated', payload, today: '2026-12-24' });
  assert.ok(archived);
  assert.equal(archived?.card.source, 'daily');
  assert.match(archived?.card.label ?? '', /11 Dec 2026/);
  assert.equal(archivedDailyVhs({ day: DAY, source: 'skipped', payload, today: '2026-12-24' }), null);
  assert.equal(archivedDailyVhs({ day: '2026-12-24', source: 'generated', payload, today: '2026-12-24' }), null);
  const bank = mergeVhsBank([archived!.card, dailyShelfCard(tape!, DAY)]);
  assert.equal(bank.length, 13);
  assert.equal(bank.filter((card) => card.id === dailyVhsTapeId(DAY)).length, 1);
  const thriller = groupVhsBank(bank, 'all').find((shelf) => shelf.genre === 'Thriller');
  assert.equal(thriller?.tapes.some((card) => card.id === 'last-boarding-call'), true);
  assert.equal(thriller?.tapes.some((card) => card.id === dailyVhsTapeId(DAY)), true);
});

test('the daily VHS job, page, audio lookup, and migration stay additive', () => {
  const schedule = readFileSync(new URL('../api/daily-vhs-schedule.ts', import.meta.url), 'utf8');
  const background = readFileSync(new URL('../api/daily-vhs-generate-background.ts', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../api/daily-vhs.ts', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../api/vhs-tape-audio.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../components/VideoclubPage.tsx', import.meta.url), 'utf8');
  const client = readFileSync(new URL('../dailyVhsClient.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261225_daily_vhs_tapes.sql', import.meta.url), 'utf8');
  const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../dailyVhsStore.ts', import.meta.url), 'utf8');
  const generate = readFileSync(new URL('../api/generate.ts', import.meta.url), 'utf8');
  assert.match(schedule, /5 22,23 \* \* \*/);
  assert.match(schedule, /madridMidnightHour/);
  assert.match(schedule, /DEPLOY_PRIME_URL[\s\S]*DEPLOY_URL[\s\S]*URL/);
  assert.match(background, /attempts: 3/);
  assert.match(background, /ensureDailyVhs/);
  assert.match(background, /retrySkipped: true/);
  assert.match(api, /ensureDailyVhs/);
  assert.match(api, /startDailyVhsJob/);
  assert.match(store, /order\('madrid_day', \{ ascending: false \}\)/);
  assert.match(store, /dailyVhsRetryDue/);
  assert.match(store, /generateDailyVhsJson/);
  assert.match(generate, /export function generateDailyVhsJson/);
  assert.match(generate, /DAILY_VHS_SCHEMA/);
  assert.match(api, /action === 'archive'/);
  assert.match(api, /listArchivedDailyVhs/);
  assert.match(api, /readArchivedDailyVhs/);
  assert.match(page, /loadDailyVhs/);
  assert.match(page, /loadArchivedDailyVhs/);
  assert.match(page, /Today&apos;s tape/);
  assert.match(page, /groupVhsBank/);
  assert.match(client, /\/api\/daily-vhs/);
  assert.match(audio, /readDailyVhsTape/);
  assert.match(audio, /isDailyVhsTapeId/);
  assert.match(sql, /create table if not exists public\.daily_vhs_tapes/);
  assert.match(sql, /enable row level security/);
  assert.equal(/insert into public\.daily_vhs_tapes/i.test(sql), false);
  assert.equal(sql.toLowerCase().includes('alter table public.test_results'), false);
  assert.match(toml, /\[functions\."daily-vhs-generate-background"\]\n  timeout = 900/);
});
