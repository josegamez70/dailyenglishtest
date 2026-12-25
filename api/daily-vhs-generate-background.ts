import { createClient } from '@supabase/supabase-js';
import { todayMadrid } from '../dailyChallenge.ts';
import { ensureDailyVhs } from '../dailyVhsStore.ts';
import { dailyChallengeJobOk, geminiKey } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

type HandlerEvent = {
  httpMethod?: string;
  headers?: Record<string, string | undefined> | null;
  body?: string | null;
};

function header(event: HandlerEvent, name: string): string {
  const headers = event.headers ?? {};
  return headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()] || '';
}

/** Saves today's shared Video Club tape. The learner is not on this call. */
export const handler = async (event: HandlerEvent) => {
  const env = runtimeEnv();
  if (!dailyChallengeJobOk(header(event, 'x-daily-vhs-secret'), env)) {
    return { statusCode: 401, body: 'unauthorized' };
  }
  const apiKey = geminiKey(env);
  const url = readEnvValue(env, 'SUPABASE_URL') || readEnvValue(env, 'VITE_SUPABASE_URL');
  const key = readEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return { statusCode: 200, body: JSON.stringify({ ok: false, problems: ['no database'] }) };
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const day = todayMadrid();
  const ensured = await ensureDailyVhs({
    admin,
    day,
    apiKey,
    attempts: 3,
    deadline: Date.now() + 50000,
    retrySkipped: true,
  });
  console.log(JSON.stringify({
    dailyVhs: 'background',
    day,
    source: ensured.tape?.source ?? '',
    title: ensured.tape?.tape?.title ?? '',
    missing: ensured.missing,
  }));
  return { statusCode: 202, body: '' };
};
