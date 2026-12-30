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
  });
  assert.match(empty.html, /Open Task packs to see today's reading, listening, and grammar/);
  assert.equal(empty.html.includes('Pack 1'), false);
  assert.match(empty.html, /At the Pharmacy/);
  assert.equal(empty.html.includes('At the Hotel'), false);
  assert.match(empty.html, /No one finished B1 yesterday/);
  assert.match(empty.html, /No one finished B2 yesterday/);
  assert.match(empty.html, /No one finished C1 yesterday/);
  assert.ok(digestHtmlBytes(empty.html) < DAILY_DIGEST_HTML_LIMIT);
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
