import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeShare, type ShareCard } from '../shareChallenge.ts';
import {
  SIGNUP_SOURCE_KEY,
  normalizeSignupSource,
  readStoredTouch,
  rememberShareKind,
  storeFirstTouch,
  touchFromLocation,
  type SignupTouch,
} from '../signupSource.ts';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

function readingCard(mode: ShareCard['mode']): ShareCard {
  return {
    v: 1,
    mode,
    title: 'A short share',
    handle: '@DetestShare',
    percent: null,
    senderCorrect: null,
    senderTotal: null,
    senderSeconds: null,
    lesson: {
      title: 'A short share',
      story: 'The shop stayed open.',
      quiz: [{ question: 'Was the shop open?', options: ['Yes', 'No', 'Later', 'Never'], correctAnswer: 'Yes', explanation: 'It stayed open.', supportingSentence: 'The shop stayed open.' }],
    },
  };
}

test('the first visit is kept and a campaign becomes tiktok', () => {
  const store = memory();
  const first = touchFromLocation({
    href: 'https://dailyenglishtest.es/?utm_source=tiktok&utm_medium=social&utm_campaign=dec',
    referrer: 'https://www.tiktok.com/something',
  });
  const saved = storeFirstTouch(store, first);
  assert.equal(normalizeSignupSource(saved), 'tiktok');
  assert.deepEqual(readStoredTouch(store.getItem(SIGNUP_SOURCE_KEY))?.utmSource, 'tiktok');
  const later = storeFirstTouch(store, touchFromLocation({
    href: 'https://dailyenglishtest.es/s/k3mnpqr',
    referrer: 'https://google.com/search',
  }));
  assert.equal(later.utmSource, 'tiktok');
  assert.equal(later.shareCode, '');
  assert.equal(normalizeSignupSource(later), 'tiktok');
});

test('a share link and a daily challenge share are named, and a plain referrer is not google', () => {
  const share = touchFromLocation({
    href: 'https://dailyenglishtest.es/s/k3mnpqr?utm_source=tiktok',
    referrer: '',
  });
  assert.equal(share.shareCode, 'k3mnpqr');
  assert.equal(share.landingPath, '/s/k3mnpqr?utm_source=tiktok');
  assert.equal(normalizeSignupSource(share), 'share');
  const store = memory();
  storeFirstTouch(store, share);
  const named = rememberShareKind(store, 'k3mnpqr', 'daily_challenge');
  assert.equal(named?.shareKind, 'daily_challenge');
  assert.equal(normalizeSignupSource(named!), 'daily_challenge_share');
  rememberShareKind(store, 'othercod', 'exercise');
  assert.equal(readStoredTouch(store.getItem(SIGNUP_SOURCE_KEY))?.shareKind, 'daily_challenge');

  const hash = encodeShare(readingCard('reading'));
  const hashed = touchFromLocation({
    href: `https://dailyenglishtest.es/share#${hash}`,
    referrer: 'https://example.com/blog',
  });
  assert.equal(hashed.shareCode, 'hash');
  assert.equal(normalizeSignupSource(hashed), 'share');

  const google = touchFromLocation({
    href: 'https://dailyenglishtest.es/grammar',
    referrer: 'https://www.google.com/search?q=english',
  });
  assert.equal(google.referrerHost, 'google.com');
  assert.equal(normalizeSignupSource(google), 'google');
  const other = touchFromLocation({
    href: 'https://dailyenglishtest.es/',
    referrer: 'https://news.example.com/story',
  });
  assert.equal(normalizeSignupSource(other), 'other_referrer');
  const direct = touchFromLocation({
    href: 'https://dailyenglishtest.es/profile',
    referrer: 'https://dailyenglishtest.es/grammar',
  });
  assert.equal(direct.referrerHost, '');
  assert.equal(normalizeSignupSource(direct), 'direct');
});

test('the migration only adds columns and writes while the source is null', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261216_signup_source.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists signup_source text/);
  assert.match(sql, /signup_utm jsonb/);
  assert.match(sql, /set_signup_source/);
  assert.match(sql, /signup_source is null/);
  assert.match(sql, /keep_signup_source/);
  assert.equal(sql.toLowerCase().includes('update public.profiles set signup_source'), false);
  assert.equal(/update\s+public\.profiles\s+set/i.test(sql.replace(/update public\.profiles\s+set\s+signup_source = clean/i, '')), false);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /captureSignupSource/);
  assert.match(app, /saveSignupSource/);
  const privacy = readFileSync(new URL('../components/LegalPages.tsx', import.meta.url), 'utf8');
  assert.match(privacy, /On your first visit we also store, on this device only/);
  assert.match(privacy, /En la primera visita guardamos en este dispositivo/);
  const save = readFileSync(new URL('../signupSourceSave.ts', import.meta.url), 'utf8');
  assert.match(save, /set_signup_source/);
});
