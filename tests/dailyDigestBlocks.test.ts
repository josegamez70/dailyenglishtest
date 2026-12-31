import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  dailyDigestMessage,
  digestBlocksAllOff,
  digestBlocksFromQuery,
  digestBlocksFromRow,
  digestChooseUrl,
  digestPacksReady,
  digestRecipientEligible,
  digestSendDecision,
  sampleDailyDigest,
  type DigestRecipient,
} from '../dailyDigest.ts';
import { isAppReturnPath, returnPathAfterSignIn, signInReturnUrl, storedReturnTarget } from '../returnPath.ts';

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

test('missing block flags stay on, and a preview query can turn blocks off', () => {
  assert.deepEqual(digestBlocksFromRow(null), { tasks: true, vhs: true, situations: true, scoreboard: true });
  assert.deepEqual(digestBlocksFromRow({}), { tasks: true, vhs: true, situations: true, scoreboard: true });
  assert.deepEqual(digestBlocksFromRow({ daily_digest_vhs: false, daily_digest_scoreboard: false }), {
    tasks: true,
    vhs: false,
    situations: true,
    scoreboard: false,
  });
  assert.equal(digestBlocksAllOff({ tasks: false, vhs: false, situations: false, scoreboard: false }), true);
  assert.equal(digestBlocksAllOff({ tasks: false, vhs: true, situations: false, scoreboard: false }), false);
  assert.deepEqual(digestBlocksFromQuery(new URLSearchParams('tasks=0&vhs=1&situations=off&scoreboard=false')), {
    tasks: false,
    vhs: true,
    situations: false,
    scoreboard: false,
  });
});

test('the digest omits disabled blocks and keeps the unsubscribe and choose links', () => {
  const hidden = dailyDigestMessage({
    ...sampleDailyDigest(),
    blocks: { tasks: true, vhs: true, situations: true, scoreboard: false },
  });
  assert.equal(hidden.html.includes("Yesterday's Daily Challenge scoreboard"), false);
  assert.equal(hidden.html.includes("Yesterday's practice scoreboard"), false);
  const mail = dailyDigestMessage({
    ...sampleDailyDigest(),
    blocks: { tasks: false, vhs: true, situations: false, scoreboard: true },
  });
  assert.equal(mail.html.includes('Your Task packs'), false);
  assert.equal(mail.html.includes('Open Task packs'), false);
  assert.equal(mail.text.includes('Your Task packs'), false);
  assert.match(mail.html, /VHS Video Club/);
  assert.match(mail.html, /Open VHS Video Club/);
  assert.equal(mail.html.includes('Real Life Situations'), false);
  assert.equal(mail.html.includes('Open Real Life Situations'), false);
  assert.match(mail.html, /Yesterday's Daily Challenge scoreboard/);
  assert.match(mail.html, /Yesterday's practice scoreboard/);
  assert.match(mail.html, /See the live scoreboard/);
  assert.match(mail.html, /Unsubscribe from the daily email/);
  assert.match(mail.html, /Choose what you receive/);
  assert.match(mail.html, /\/api\/daily-digest-unsubscribe/);
  const choose = digestChooseUrl('https://dailyenglishtest.es');
  assert.match(choose, /\/profile\?/);
  assert.match(choose, /daily-email=1/);
  assert.match(choose, /#daily-email/);
  assert.match(choose, /utm_content=choose_what_you_receive/);
  assert.match(mail.html, /daily-email=1/);
  assert.match(mail.text, /Choose what you receive:/);
});

test('all four blocks off skips the recipient, and a hidden Task packs block does not wait for packs', () => {
  const allOff = person({ blocks: { tasks: false, vhs: false, situations: false, scoreboard: false } });
  assert.equal(digestSendDecision({ person: allOff, phase: 'ready' }), 'skip');
  assert.equal(digestSendDecision({ person: allOff, phase: 'force' }), 'skip');
  const noTasksBlock = person({
    packs: [{ slot: 1, status: 'generating' }],
    blocks: { tasks: false, vhs: true, situations: true, scoreboard: true },
  });
  assert.equal(digestPacksReady(noTasksBlock), true);
  assert.equal(digestSendDecision({ person: noTasksBlock, phase: 'ready' }), 'send');
  assert.equal(digestRecipientEligible(person({ emailReminders: false })), false);
  assert.equal(digestRecipientEligible(person({ digestOptOut: true })), false);
  assert.equal(digestSendDecision({ person: person({ emailReminders: false }), phase: 'force' }), 'skip');
  assert.equal(digestSendDecision({ person: person({ digestOptOut: true }), phase: 'force' }), 'skip');
});

test('the digest job falls back when block columns are missing, and Profile can save the flags', () => {
  const job = readFileSync(new URL('../dailyDigestJob.ts', import.meta.url), 'utf8');
  assert.match(job, /daily_digest_tasks/);
  assert.match(job, /select\('id, daily_digest_opt_out'\)/);
  assert.match(job, /digest-blocks-off/);
  assert.match(job, /Block columns are optional/);
  assert.equal(job.includes("update({ enabled: false"), false);
  const preview = readFileSync(new URL('../api/daily-digest-preview.ts', import.meta.url), 'utf8');
  assert.match(preview, /digestBlocksFromQuery/);
  const profile = readFileSync(new URL('../components/DailyEmailSettings.tsx', import.meta.url), 'utf8');
  assert.match(profile, /Daily email/);
  assert.match(profile, /Task packs/);
  assert.match(profile, /VHS tape of the day/);
  assert.match(profile, /Real Life Situations/);
  assert.match(profile, /Yesterday\\'s scoreboard/);
  assert.match(profile, /Receive the daily email/);
  assert.match(profile, /id="daily-email"/);
  assert.match(profile, /These choices will save after the database update/);
  assert.equal(profile.includes('Saved on this device'), false);
  assert.match(profile, /revert\(\)/);
  const page = readFileSync(new URL('../components/ProfilePage.tsx', import.meta.url), 'utf8');
  assert.match(page, /DailyEmailSettings/);
  const sql = readFileSync(new URL('../supabase/migrations/20261231_daily_digest_blocks.sql', import.meta.url), 'utf8');
  assert.match(sql, /daily_digest_tasks boolean not null default true/);
  assert.match(sql, /daily_digest_vhs boolean not null default true/);
  assert.match(sql, /daily_digest_situations boolean not null default true/);
  assert.match(sql, /daily_digest_scoreboard boolean not null default true/);
  assert.match(sql, /grant update/);
  assert.match(sql, /daily_digest_opt_out/);
  assert.match(sql, /A site deploy does not apply this/);
  const ready = readFileSync(new URL('../dailyDigestReady.ts', import.meta.url), 'utf8');
  assert.equal(ready.includes('daily_digest_tasks'), false);
});

test('a signed-out daily email link returns to the Profile section after sign-in', () => {
  assert.equal(isAppReturnPath('/profile#daily-email'), true);
  assert.equal(isAppReturnPath('/profile?daily-email=1#daily-email'), true);
  assert.equal(returnPathAfterSignIn('/profile#daily-email', '/'), '/profile#daily-email');
  assert.equal(returnPathAfterSignIn('/profile?daily-email=1#daily-email', '/profile'), '/profile?daily-email=1#daily-email');
  assert.equal(returnPathAfterSignIn('/profile', '/profile'), null);
  assert.equal(signInReturnUrl({
    origin: 'https://dailyenglishtest.es',
    pathname: '/profile',
    search: '?daily-email=1',
    hash: '#daily-email',
  }), 'https://dailyenglishtest.es/profile?daily-email=1#daily-email');
  assert.equal(storedReturnTarget({
    pathname: '/profile',
    search: '?utm_source=email',
    hash: '#daily-email',
  }), '/profile?utm_source=email#daily-email');
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /storedReturnTarget\(window\.location\)/);
  assert.match(app, /returnPathname\(next\)/);
});
