import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SHARE_OPEN_WINDOW_MS,
  SHARE_VISITOR_KEY,
  normalizeShareTotals,
  shareChannel,
  shareFunnelLine,
  shareOpenDue,
  shareOpenQuery,
  shareReportLines,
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
  const status = new URL(withShareChannel('https://dailyenglishtest.es/s/k3mnpqr', 'h7k2mnp', 'wa_status'));
  assert.equal(status.searchParams.get('c'), 'wa_status');
  assert.equal(status.searchParams.get('s'), 'h7k2mnp');
  assert.equal(status.pathname, '/s/k3mnpqr');
  assert.equal(url.searchParams.get('utm_source'), 'tiktok');
  assert.equal(url.hash, '#kept');
  assert.equal(stamped.includes('gmail'), false);
  assert.equal(shareChannel(' Email '), 'email');
  assert.equal(shareChannel('sms'), '');
  assert.equal(shareChannel('wa_status'), 'wa_status');
  assert.deepEqual(shareOpenQuery('?s=k3mnpqr&c=wa_status'), { shareId: 'k3mnpqr', channel: 'wa_status' });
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
  const funnel = { opened: 25, started: 14, completed: 9, signups: 2, scoreAverage: null };
  assert.equal(shareFunnelLine(funnel), 'Abierto 25 · Empezado 14 · Completado 9 · Registros 2');
  assert.equal(shareFunnelLine({ ...funnel, scoreAverage: 80 }), 'Abierto 25 · Empezado 14 · Completado 9 (media 80%) · Registros 2');
  assert.deepEqual(shareReportLines({
    funnel,
    channels: {
      wa: { opened: 9, started: 6, completed: 4, signups: 1, scoreAverage: null },
      wa_status: { opened: 8, started: 5, completed: 3, signups: 1, scoreAverage: 70 },
      email: { opened: 0, started: 0, completed: 0, signups: 0, scoreAverage: null },
      link: { opened: 0, started: 0, completed: 0, signups: 0, scoreAverage: null },
      other: { opened: 0, started: 0, completed: 0, signups: 0, scoreAverage: null },
    },
  }), [
    'Abierto 25 · Empezado 14 · Completado 9 · Registros 2',
    'WhatsApp: Abierto 9 · Empezado 6 · Completado 4 · Registros 1',
    'Estado de WhatsApp: Abierto 8 · Empezado 5 · Completado 3 (media 70%) · Registros 1',
  ]);
  assert.equal(normalizeShareTotals({
    opened: 4,
    started: 2,
    completed: 1,
    signups: 1,
    scoreAverage: 80,
    channels: { wa_status: { opened: 4, started: 2, completed: 1, signups: 1, scoreAverage: 80 } },
    exercises: [{ shareRef: 'K3MNPQR', title: '  Science  ', opened: 4, started: 2, completed: 1, signups: 1, scoreAverage: 80, channels: {} }],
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
  assert.match(menu, /Estado de WhatsApp/);
  assert.match(menu, /Elige «Mi estado» en WhatsApp/);
  assert.match(menu, /stampShareUrl/);
  const funnelSql = readFileSync(new URL('../supabase/migrations/20261221_exercise_share_funnel.sql', import.meta.url), 'utf8');
  assert.match(funnelSql, /wa_status/);
  assert.match(funnelSql, /exercise_share_events/);
  assert.match(funnelSql, /kind in \('open', 'start', 'complete', 'signup'\)/);
  assert.equal(/update\s+public\.(profiles|share_codes|shared_exercises)/i.test(funnelSql), false);
  assert.match(readFileSync(new URL('../signupSourceSave.ts', import.meta.url), 'utf8'), /kind: 'signup'/);
  assert.match(readFileSync(new URL('../components/SharePage.tsx', import.meta.url), 'utf8'), /ShareFunnel/);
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
