import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { fallbackDailyTape, isMadridDay } from '../dailyVhs.ts';
import { ensureDailyVhs, listArchivedDailyVhs, readArchivedDailyVhs, type StoredDailyVhs } from '../dailyVhsStore.ts';
import { geminiKey } from '../dailyChallengeStore.ts';
import { startDailyVhsJob } from './daily-vhs-schedule.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function tapeForClient(stored: StoredDailyVhs | null, day: string) {
  if (stored?.tape) return { tape: stored.tape, fallback: false };
  return { tape: fallbackDailyTape(day), fallback: true };
}

async function archiveResponse(admin: SupabaseClient, today: string, body: { action?: string; day?: unknown }) {
  if (body.action === 'archive-load') {
    const day = typeof body.day === 'string' ? body.day.slice(0, 10) : '';
    if (!isMadridDay(day)) return json(200, { ok: false, missing: false, tape: null, message: 'That tape is not available.' });
    const loaded = await readArchivedDailyVhs(admin, today, day);
    if (loaded.missing) return json(200, { ok: false, missing: true, tape: null });
    if (!loaded.tape) return json(200, { ok: false, missing: false, tape: null, message: 'That tape is not available.' });
    return json(200, { ok: true, missing: false, tape: loaded.tape, card: loaded.card });
  }
  const listed = await listArchivedDailyVhs(admin, today);
  if (listed.missing) return json(200, { ok: false, missing: true, day: today, cards: [] });
  return json(200, { ok: true, missing: false, day: today, cards: listed.cards, count: listed.cards.length });
}

export default async (req: Request) => {
  if (req.method !== 'POST' && req.method !== 'GET') return json(405, { ok: false });
  const env = runtimeEnv();
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  const today = todayMadrid();

  let body: { action?: string; day?: unknown } = {};
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    body = {
      action: params.get('action') || 'archive',
      day: params.get('day') || undefined,
    };
  } else {
    try {
      body = await req.json() as typeof body;
    } catch {
      body = {};
    }
  }

  if (!url || !key) {
    if (body.action === 'archive' || body.action === 'archive-load' || req.method === 'GET') {
      return json(200, { ok: false, missing: true, day: today, cards: [], tape: fallbackDailyTape(today), fallback: true });
    }
    return json(200, { ok: true, missing: true, day: today, tape: fallbackDailyTape(today), fallback: true });
  }

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  if (body.action === 'archive' || body.action === 'archive-load' || req.method === 'GET') {
    return archiveResponse(admin, today, body);
  }

  if (req.method !== 'POST') return json(405, { ok: false });

  const ensured = await ensureDailyVhs({
    admin,
    day: today,
    apiKey: geminiKey(env),
    attempts: 2,
    deadline: Date.now() + 18000,
  });
  if (ensured.missing) {
    return json(200, { ok: true, missing: true, day: today, ...tapeForClient(null, today) });
  }
  if ((!ensured.tape || ensured.tape.source !== 'generated' || !ensured.tape.tape) && geminiKey(env)) {
    await startDailyVhsJob(env, req.url);
  }
  const view = tapeForClient(ensured.tape, today);
  return json(200, {
    ok: true,
    missing: false,
    day: today,
    tape: view.tape,
    fallback: view.fallback,
    source: ensured.tape?.source ?? '',
  });
};
