import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SHARE_OPEN_WINDOW_MS,
  SHARE_VISITOR_KEY,
  normalizeShareTotals,
  shareChannel,
  shareOpenDue,
  shareOpenLine,
  shareOpenQuery,
  visitorDedupeKey,
  withShareChannel,
} from '../shareOpens.ts';

test('a share link keeps its exercise and adds the share id and channel', () => {
  const stamped = withShareChannel(
    'https://dailyenglishtest.es/s/k3mnpqr?utm_source=tiktok#kept',
    'AbC23xy',
    'wa',
  );
  const url = new URL(stamped);
  assert.equal(url.pathname, '/s/k3mnpqr');
  assert.equal(url.searchParams.get('s'), 'abc23xy');
  assert.equal(url.searchParams.get('c'), 'wa');
  assert.equal(url.searchParams.get('utm_source'), 'tiktok');
  assert.equal(url.hash, '#kept');
  assert.equal(stamped.includes('gmail'), false);
  assert.equal(shareChannel(' Email '), 'email');
  assert.equal(shareChannel('sms'), '');
  assert.deepEqual(shareOpenQuery('?s=k3mnpqr&c=link'), { shareId: 'k3mnpqr', channel: 'link' });
  assert.equal(shareOpenQuery('?s=k3mnpqr&c=sms'), null);
  assert.equal(shareOpenQuery('?c=wa'), null);
  assert.equal(shareOpenQuery('?s=short&c=wa'), null);
});

test('the same browser counts once inside 24 hours and again after that', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  assert.equal(shareOpenDue(null, now), true);
  assert.equal(shareOpenDue(now - 60_000, now), false);
  assert.equal(shareOpenDue(now - SHARE_OPEN_WINDOW_MS + 1, now), false);
  assert.equal(shareOpenDue(now - SHARE_OPEN_WINDOW_MS, now), true);
  const store = new Map<string, string>();
  const first = visitorDedupeKey({
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value); },
  });
  const second = visitorDedupeKey({
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => { store.set(key, value); },
  });
  assert.equal(first, second);
  assert.match(store.get(SHARE_VISITOR_KEY) ?? '', /^[0-9a-f]{32}$/);
  assert.equal(shareOpenLine({ people: 12, channels: { wa: 9, email: 3, link: 0, other: 0 } }), 'Abierto por 12 personas · WhatsApp 9 · Email 3');
  assert.equal(shareOpenLine({ people: 1, channels: { wa: 1 } }), 'Abierto por 1 persona · WhatsApp 1');
  assert.equal(normalizeShareTotals({
    people: 4,
    channels: { wa: 3, email: 1 },
    exercises: [{ shareRef: 'K3MNPQR', title: '  Science  ', people: 4, channels: { wa: 3, email: 1 } }],
  }).exercises[0]?.title, 'Science');
});

test('opens are counted in the browser, and the sharer still has WhatsApp, email, and the phone share', () => {
  const menu = readFileSync(new URL('../components/ShareMenu.tsx', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8');
  const preview = readFileSync(new URL('../netlify/edge-functions/share-preview.ts', import.meta.url), 'utf8');
  const sql = readFileSync(new URL('../supabase/migrations/20261220_exercise_share_opens.sql', import.meta.url), 'utf8');
  assert.match(menu, /wa\.me/);
  assert.match(menu, /mailto:/);
  assert.match(menu, /navigator\.share/);
  assert.match(menu, /Copy link/);
  assert.match(menu, /stampShareUrl/);
  assert.match(page, /logExerciseShareOpen/);
  assert.equal(preview.includes('log_exercise_share_open'), false);
  assert.match(sql, /interval '24 hours'/);
  assert.match(sql, /visitor_signed_in/);
  assert.match(sql, /dedupe_key/);
  assert.match(sql, /exercise_share_sends_owner/);
  assert.match(sql, /exercise_share_opens_owner/);
  assert.match(sql, /grant execute on function public.log_exercise_share_open\(text, text, text, boolean\) to anon, authenticated/);
  assert.equal(sql.toLowerCase().includes('inet'), false);
  assert.equal(sql.toLowerCase().includes('ip_address'), false);
  assert.equal(sql.toLowerCase().includes('user_agent'), false);
  assert.equal(sql.toLowerCase().includes('grant insert'), false);
});
