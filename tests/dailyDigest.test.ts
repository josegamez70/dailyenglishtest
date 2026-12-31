import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAILY_DIGEST_HTML_LIMIT,
  dailyDigestEnabled,
  dailyDigestMessage,
  digestHtmlBytes,
  digestPacksReady,
  digestPhase,
  digestRecipientEligible,
  digestSendDecision,
  digestUrl,
  digestAudienceId,
  digestScoreboardAlias,
  digestUsersInAudience,
  rankDigestPracticeScoreboard,
  rankDigestScoreboard,
  sampleDailyDigest,
  signDigestToken,
  situationTitles,
  verifyDigestToken,
  vhsDigestBlurb,
  type DigestRecipient,
} from '../dailyDigest.ts';
import { buildMimeMessage } from '../taskMail.ts';

function person(overrides: Partial<DigestRecipient> = {}): DigestRecipient {
  return {
    userId: '11111111-1111-4111-8111-111111111111',
    email: 'learner@dailyenglishtest.es',
    confirmed: true,
    emailReminders: true,
    digestOptOut: false,
    alreadySent: false,
    tasksEnabled: true,
    frequency: 'daily',
    packsPerDay: 1,
    packs: [{ slot: 1, status: 'ready' }],
    blocks: { tasks: true, vhs: true, situations: true, scoreboard: true },
    ...overrides,
  };
}

test('the digest stays off unless DAILY_DIGEST_ENABLED is exactly true', () => {
  assert.equal(dailyDigestEnabled({}), false);
  assert.equal(dailyDigestEnabled({ DAILY_DIGEST_ENABLED: 'TRUE' }), false);
  assert.equal(dailyDigestEnabled({ DAILY_DIGEST_ENABLED: 'true' }), true);
  const schedule = readFileSync(new URL('../api/daily-digest-schedule.ts', import.meta.url), 'utf8');
  assert.match(schedule, /schedule: '0 \* \* \* \*'/);
  assert.match(schedule, /dailyDigestEnabled/);
  const background = readFileSync(new URL('../api/daily-digest-background.ts', import.meta.url), 'utf8');
  assert.match(background, /dailyDigestEnabled/);
  const dry = readFileSync(new URL('../api/daily-digest-dry-run.ts', import.meta.url), 'utf8');
  assert.equal(dry.includes('sendSmtpMail'), false);
  assert.equal(dry.includes('deliverDailyDigest'), false);
  const testSend = readFileSync(new URL('../api/daily-digest-test.ts', import.meta.url), 'utf8');
  assert.match(testSend, /sendDailyDigestTest/);
  assert.equal(testSend.includes('dailyDigestEnabled'), false);
});

test('08:00 Madrid sends ready packs, 09:00 retries, and 10:00 sends the rest', () => {
  assert.equal(digestPhase(new Date('2026-01-15T06:30:00Z')), 'before');
  assert.equal(digestPhase(new Date('2026-01-15T07:00:00Z')), 'ready');
  assert.equal(digestPhase(new Date('2026-01-15T08:00:00Z')), 'retry');
  assert.equal(digestPhase(new Date('2026-01-15T09:00:00Z')), 'force');
  assert.equal(digestPhase(new Date('2026-01-15T10:00:00Z')), 'after');
  assert.equal(digestPhase(new Date('2026-07-15T05:30:00Z')), 'before');
  assert.equal(digestPhase(new Date('2026-07-15T06:00:00Z')), 'ready');
  assert.equal(digestPhase(new Date('2026-07-15T07:00:00Z')), 'retry');
  assert.equal(digestPhase(new Date('2026-07-15T08:00:00Z')), 'force');
  const waiting = person({ packs: [{ slot: 1, status: 'generating' }] });
  assert.equal(digestSendDecision({ person: waiting, phase: 'ready' }), 'wait');
  assert.equal(digestSendDecision({ person: waiting, phase: 'retry' }), 'wait');
  assert.equal(digestSendDecision({ person: waiting, phase: 'force' }), 'send');
  assert.equal(digestSendDecision({ person: person(), phase: 'ready' }), 'send');
  assert.equal(digestPacksReady(person({ tasksEnabled: false, packs: [] })), true);
});

test('recipients skip Task packs email opt-outs, digest opt-outs, and people already mailed today', () => {
  assert.equal(digestRecipientEligible(person()), true);
  assert.equal(digestRecipientEligible(person({ emailReminders: false })), false);
  assert.equal(digestRecipientEligible(person({ digestOptOut: true })), false);
  assert.equal(digestRecipientEligible(person({ confirmed: false })), false);
  assert.equal(digestRecipientEligible(person({ email: 'demo@example.com' })), false);
  assert.equal(digestRecipientEligible(person({ emailReminders: null })), true);
  assert.equal(digestSendDecision({ person: person({ alreadySent: true }), phase: 'ready' }), 'skip');
  assert.equal(digestSendDecision({ person: person({ emailReminders: false }), phase: 'force' }), 'skip');
});

test('the rendered digest matches the approved blocks, UTM tags, and stays under 102 KB', () => {
  const mail = dailyDigestMessage(sampleDailyDigest());
  assert.equal(mail.subject, 'Your English for today');
  assert.match(mail.html, /Your English for today · Wed,? 30 Dec/);
  assert.match(mail.html, /white-space:nowrap/);
  assert.match(mail.html, /hero-logo-cell/);
  assert.match(mail.html, /max-width:100%/);
  assert.match(mail.html, /\.email-shell \{ max-width:600px !important; \}/);
  assert.match(mail.html, /overflow-wrap:anywhere;word-break:break-word/);
  assert.match(mail.html, /\/email\/logo\.png/);
  assert.match(mail.html, /\/email\/cassie-saludo\.png/);
  assert.match(mail.html, /Pack 1 · Reading: School \/ College · Listening: Science · Grammar: Phrasal verbs/);
  assert.match(mail.html, /Open Task packs/);
  assert.match(mail.html, /\/email\/videoclub\/last-boarding-call\.jpg/);
  assert.match(mail.html, /The Silent Exchange \(1996\)/);
  assert.match(mail.html, /Thriller · C1\. A scene in a dimly lit underground parking garage, followed by 4 quiz questions\./);
  assert.equal(mail.html.includes('Watch or listen, then answer the quiz.'), false);
  assert.match(mail.html, /Open VHS Video Club/);
  assert.match(mail.html, /\/email\/situations\/hotel\.jpg/);
  assert.match(mail.html, /At the Hotel · At the Pharmacy · At the University/);
  assert.equal(mail.html.includes('B1 · At the Hotel'), false);
  assert.match(mail.html, /Open Real Life Situations/);
  assert.match(mail.html, /@ejemplo_lucia/);
  assert.match(mail.html, /See the live scoreboard/);
  assert.match(mail.html, /Yesterday's practice scoreboard/);
  assert.match(mail.html, /most exercises, then higher percent/);
  assert.match(mail.html, /See yesterday's practice scoreboard/);
  assert.match(mail.html, /6 exercises/);
  assert.match(mail.html, /Play today's Daily Challenge/);
  assert.match(mail.html, /This is practice. It is not a certificate and it does not promise a higher exam score./);
  assert.match(mail.html, /Unsubscribe from the daily email/);
  assert.match(mail.html, /Choose what you receive/);
  assert.match(mail.html, /Manage Task packs/);
  assert.match(mail.html, /Email settings/);
  assert.match(mail.html, /color-scheme" content="light only"/);
  const hrefs = [...mail.html.matchAll(/href="([^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, '&'));
  const siteLinks = hrefs.filter((href) => href.includes('dailyenglishtest.es/') && !href.includes('/api/daily-digest-unsubscribe'));
  assert.ok(siteLinks.length >= 8);
  for (const href of siteLinks) {
    assert.match(href, /utm_source=email/);
    assert.match(href, /utm_medium=daily/);
    assert.match(href, /utm_campaign=daily_digest/);
    assert.match(href, /utm_content=/);
  }
  assert.equal(digestUrl('https://dailyenglishtest.es', '/task-packs', 'task_packs'), 'https://dailyenglishtest.es/task-packs?utm_source=email&utm_medium=daily&utm_campaign=daily_digest&utm_content=task_packs');
  assert.ok(digestHtmlBytes(mail.html) < DAILY_DIGEST_HTML_LIMIT);
  const empty = dailyDigestMessage({
    ...sampleDailyDigest(),
    genericPacks: true,
    packs: null,
    situations: [{ level: 'B2', title: 'At the Pharmacy', placeId: 'pharmacy', imageAlt: 'A pharmacy counter.' }],
    scoreboard: { B1: [], B2: [], C1: [] },
    practiceScoreboard: { B1: [], B2: [], C1: [] },
  });
  assert.match(empty.html, /Open Task packs to see today's reading, listening, and grammar/);
  assert.equal(empty.html.includes('Pack 1'), false);
  assert.match(empty.html, /At the Pharmacy/);
  assert.equal(empty.html.includes('At the Hotel'), false);
  assert.match(empty.html, /No one finished B1 yesterday/);
  assert.match(empty.html, /No one finished B2 yesterday/);
  assert.match(empty.html, /No one finished C1 yesterday/);
  assert.match(empty.html, /No one practised B1 yesterday/);
  assert.match(empty.html, /No one practised B2 yesterday/);
  assert.match(empty.html, /No one practised C1 yesterday/);
  assert.ok(digestHtmlBytes(empty.html) < DAILY_DIGEST_HTML_LIMIT);
  const omitted = dailyDigestMessage({
    ...sampleDailyDigest(),
    practiceScoreboard: null,
  });
  assert.match(omitted.html, /Yesterday's Daily Challenge scoreboard/);
  assert.equal(omitted.html.includes("Yesterday's practice scoreboard"), false);
  assert.equal(omitted.text.includes("Yesterday's practice scoreboard"), false);
  assert.ok(digestHtmlBytes(omitted.html) < DAILY_DIGEST_HTML_LIMIT);
});

test('digest scoreboards stay inside each academy or the individual audience', () => {
  const members = new Map([['member-a', 'academy-a'], ['member-b', 'academy-b']]);
  const owners = new Map([['owner-a', 'academy-a']]);
  assert.equal(digestAudienceId('member-a', members, owners), 'academy-a');
  assert.equal(digestAudienceId('owner-a', members, owners), 'academy-a');
  assert.equal(digestAudienceId('solo', members, owners), 'individual');
  const users = ['member-a', 'owner-a', 'member-b', 'solo', 'solo-2'];
  assert.deepEqual([...digestUsersInAudience('academy-a', users, members, owners)].sort(), ['member-a', 'owner-a']);
  assert.deepEqual([...digestUsersInAudience('academy-b', users, members, owners)].sort(), ['member-b']);
  assert.deepEqual([...digestUsersInAudience('individual', users, members, owners)].sort(), ['solo', 'solo-2']);
  const academyBoard = rankDigestScoreboard([
    { userId: 'member-a', alias: '@academy_a', level: 'B1', correct: 8, total: 10, seconds: 200 },
    { userId: 'owner-a', alias: '@owner_a', level: 'B1', correct: 9, total: 10, seconds: 180 },
  ]);
  const individualBoard = rankDigestScoreboard([
    { userId: 'solo', alias: '@solo', level: 'B1', correct: 10, total: 10, seconds: 150 },
  ]);
  assert.deepEqual(academyBoard.B1.map((row) => row.alias), ['@owner_a', '@academy_a']);
  assert.equal(academyBoard.B1.some((row) => row.alias === '@solo'), false);
  assert.deepEqual(individualBoard.B1.map((row) => row.alias), ['@solo']);
  const academyPractice = rankDigestPracticeScoreboard([
    { userId: 'member-a', alias: '@academy_a', attempts: [{ mode: 'reading', score: 4, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' }] },
    { userId: 'owner-a', alias: '@owner_a', attempts: [
      { mode: 'reading', score: 5, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' },
      { mode: 'grammar', score: 5, total: 5, createdAt: '2026-12-30T11:00:00Z', level: 'B1' },
    ] },
  ], '2026-12-30');
  const individualPractice = rankDigestPracticeScoreboard([
    { userId: 'solo', alias: '@solo', attempts: [{ mode: 'listening', score: 5, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' }] },
  ], '2026-12-30');
  assert.deepEqual(academyPractice.B1.map((row) => row.alias), ['@owner_a', '@academy_a']);
  assert.equal(academyPractice.B1.some((row) => row.alias === '@solo'), false);
  assert.deepEqual(individualPractice.B1.map((row) => row.alias), ['@solo']);
});

test('practice ranking uses yesterday Madrid results, top 3 per level, and volume then percent', () => {
  const day = '2026-12-30';
  const board = rankDigestPracticeScoreboard([
    {
      userId: 'more',
      alias: '@more',
      attempts: [
        { mode: 'reading', score: 4, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' },
        { mode: 'listening', score: 4, total: 5, createdAt: '2026-12-30T11:00:00Z', level: 'B1' },
        { mode: 'grammar', score: 4, total: 5, createdAt: '2026-12-30T12:00:00Z', level: 'B1' },
        { mode: 'reading', score: 5, total: 5, createdAt: '2026-12-30T13:00:00Z', level: 'B1' },
      ],
    },
    {
      userId: 'high',
      alias: '@high',
      attempts: [
        { mode: 'reading', score: 5, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' },
        { mode: 'listening', score: 5, total: 5, createdAt: '2026-12-30T11:00:00Z', level: 'B1' },
      ],
    },
    {
      userId: 'low',
      alias: '@low',
      attempts: [
        { mode: 'reading', score: 1, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' },
      ],
    },
    {
      userId: 'fourth',
      alias: '@fourth',
      attempts: [
        { mode: 'grammar', score: 2, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' },
      ],
    },
    {
      userId: 'other-day',
      alias: '@other',
      attempts: [
        { mode: 'reading', score: 5, total: 5, createdAt: '2026-12-29T10:00:00Z', level: 'B1' },
        { mode: 'listening', score: 5, total: 5, createdAt: '2026-12-29T11:00:00Z', level: 'B1' },
        { mode: 'grammar', score: 5, total: 5, createdAt: '2026-12-29T12:00:00Z', level: 'B1' },
      ],
    },
    {
      userId: 'blank',
      alias: '@blank',
      attempts: [
        { mode: 'reading', score: 5, total: 5, createdAt: '2026-12-30T10:00:00Z', level: '' },
      ],
    },
    {
      userId: 'c1',
      alias: '@c1',
      attempts: [
        { mode: 'reading', score: 4, total: 5, createdAt: '2026-12-30T22:30:00Z', level: 'C1' },
      ],
    },
  ], day);
  assert.deepEqual(board.B1.map((row) => row.alias), ['@more', '@high', '@fourth']);
  assert.equal(board.B1[0]?.done, 4);
  assert.equal(board.B1[1]?.percent, 100);
  assert.equal(board.B1[2]?.percent, 40);
  assert.equal(board.B1.some((row) => row.alias === '@low'), false);
  assert.equal(board.B1.some((row) => row.alias === '@other'), false);
  assert.equal(board.B1.some((row) => row.alias === '@blank'), false);
  assert.deepEqual(board.B2, []);
  assert.equal(board.C1[0]?.alias, '@c1');
  const nameTie = rankDigestPracticeScoreboard([
    {
      userId: 'zeta',
      alias: '@zeta',
      attempts: [{ mode: 'reading', score: 4, total: 5, createdAt: '2026-12-30T10:00:00Z', level: 'B1' }],
    },
    {
      userId: 'alfa',
      alias: '@alfa',
      attempts: [{ mode: 'reading', score: 4, total: 5, createdAt: '2026-12-30T11:00:00Z', level: 'B1' }],
    },
  ], day);
  assert.deepEqual(nameTie.B1.map((row) => row.alias), ['@alfa', '@zeta']);
  assert.equal(digestScoreboardAlias({
    handle: 'lucia',
    scoreboardAlias: 'Lucia Alias',
    displayName: 'Lucia Display',
    userId: 'abcd1234',
  }), '@lucia');
  assert.equal(digestScoreboardAlias({
    handle: '',
    scoreboardAlias: 'Chosen alias',
    displayName: 'Display',
    userId: 'abcd1234',
  }), 'Chosen alias');
  assert.equal(digestScoreboardAlias({
    handle: '',
    scoreboardAlias: '',
    displayName: 'learner@mail.test',
    userId: 'abcd1234',
  }), 'Learner ABCD');
});

test('scoreboard ranking keeps the top 3 and a signed digest token round-trips', () => {
  const board = rankDigestScoreboard([
    { userId: 'a', alias: '@slow', level: 'B1', correct: 10, total: 10, seconds: 400 },
    { userId: 'b', alias: '@fast', level: 'B1', correct: 10, total: 10, seconds: 200 },
    { userId: 'c', alias: '@mid', level: 'B1', correct: 9, total: 10, seconds: 100 },
    { userId: 'd', alias: '@low', level: 'B1', correct: 5, total: 10, seconds: 90 },
    { userId: 'e', alias: '@c1', level: 'C1', correct: 8, total: 10, seconds: 300 },
  ]);
  assert.deepEqual(board.B1.map((row) => row.alias), ['@fast', '@slow', '@mid']);
  assert.equal(board.C1[0]?.alias, '@c1');
  assert.deepEqual(board.B2, []);
  const tied = rankDigestScoreboard([
    { userId: 'user-high', alias: '@same', level: 'B1', correct: 10, total: 10, seconds: 180 },
    { userId: 'user-low', alias: '@same', level: 'B1', correct: 7, total: 10, seconds: 90 },
  ]);
  assert.equal(tied.B1[0]?.percent, 100);
  assert.equal(tied.B1[0]?.seconds, 180);
  assert.equal(tied.B1[1]?.percent, 70);
  assert.equal(tied.B1[1]?.seconds, 90);
  const namedTie = rankDigestScoreboard([
    { userId: 'user-z', alias: '@zeta', level: 'B1', correct: 10, total: 10, seconds: 200 },
    { userId: 'user-a', alias: '@alfa', level: 'B1', correct: 10, total: 10, seconds: 200 },
  ]);
  assert.deepEqual(namedTie.B1.map((row) => row.alias), ['@alfa', '@zeta']);
  assert.match(vhsDigestBlurb(sampleDailyDigest().vhs), /A scene in a dimly lit underground parking garage, followed by 4 quiz questions/);
  assert.deepEqual(situationTitles([
    { level: 'B1', title: 'At the Hotel', placeId: 'hotel', imageAlt: '' },
    { level: 'C1', title: 'At the University', placeId: 'university', imageAlt: '' },
  ]), ['At the Hotel', 'At the University']);
  const token = signDigestToken('11111111-1111-4111-8111-111111111111', 'secret-value');
  assert.equal(verifyDigestToken(token, 'secret-value'), '11111111-1111-4111-8111-111111111111');
  assert.equal(verifyDigestToken(token, 'other-secret'), null);
  const mime = buildMimeMessage({
    from: 'info@dailyenglishtest.es',
    to: 'learner@dailyenglishtest.es',
    subject: 'Your English for today',
    html: '<p>Hi</p>',
    text: 'Hi',
    headers: {
      'List-Unsubscribe': '<https://dailyenglishtest.es/api/daily-digest-unsubscribe?token=abc>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
  assert.match(mime, /List-Unsubscribe: <https:\/\/dailyenglishtest.es\/api\/daily-digest-unsubscribe\?token=abc>/);
  assert.match(mime, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
});

test('turning the digest on stops the old reminder and scoreboard emails, and unsubscribe leaves Task packs alone', () => {
  const tasks = readFileSync(new URL('../taskServer.ts', import.meta.url), 'utf8');
  assert.match(tasks, /digestReplacesOldEmails/);
  assert.match(tasks, /if \(await digestReplacesOldEmails\(runtimeEnv\(\)\)\) return;/);
  const scoreboard = readFileSync(new URL('../api/scoreboard-email-schedule.ts', import.meta.url), 'utf8');
  assert.match(scoreboard, /digestReplacesOldEmails/);
  const scoreboardJob = readFileSync(new URL('../scoreboardEmailJob.ts', import.meta.url), 'utf8');
  assert.match(scoreboardJob, /digestReplacesOldEmails/);
  const job = readFileSync(new URL('../dailyDigestJob.ts', import.meta.url), 'utf8');
  const ready = readFileSync(new URL('../dailyDigestReady.ts', import.meta.url), 'utf8');
  assert.match(job, /daily_digest_opt_out/);
  assert.match(job, /daily_digest_sends/);
  assert.match(ready, /keeping the old emails/);
  assert.match(job, /allowMissingSchema: true/);
  assert.match(job, /loadPracticePeople/);
  assert.match(job, /practice scoreboard omitted/);
  assert.match(job, /practiceScoreboard: boards.practiceScoreboard/);
  assert.match(job, /\.order\('id', \{ ascending: true \}\)/);
  assert.match(job, /result cap/);
  assert.match(job, /academy_members/);
  assert.match(job, /boardsByAudience/);
  assert.equal(job.includes("select('user_id, score, total, created_at, level')"), false);
  assert.equal(job.includes("update({ enabled: false"), false);
  assert.match(job, /daily_digest_opt_out: true/);
  const unsub = readFileSync(new URL('../api/daily-digest-unsubscribe.ts', import.meta.url), 'utf8');
  assert.match(unsub, /Task packs stay as they are/);
  assert.match(unsub, /req.method === 'GET'/);
  assert.match(unsub, /confirmPage/);
  assert.match(unsub, /List-Unsubscribe=One-Click/);
  assert.equal(unsub.includes('optOutDailyDigest(await tokenFrom(req))'), false);
  const oldTasks = readFileSync(new URL('../api/tasks-unsubscribe.ts', import.meta.url), 'utf8');
  assert.match(oldTasks, /turnOffTasks/);
  const oldBoard = readFileSync(new URL('../api/scoreboard-email-opt-out.ts', import.meta.url), 'utf8');
  assert.match(oldBoard, /optOutScoreboardEmail/);
  const sql = readFileSync(new URL('../supabase/migrations/20261230_daily_digest.sql', import.meta.url), 'utf8');
  assert.match(sql, /daily_digest_sends/);
  assert.match(sql, /daily_digest_opt_out/);
  assert.match(sql, /does not turn Task packs off/);
});
