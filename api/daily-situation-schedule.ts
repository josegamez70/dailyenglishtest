import { dailySituationMayWrite, dailySituationScheduleShouldRun } from '../dailySituation.ts';
import { dailyChallengeJobOk } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv, type EnvMap } from '../taskMail.ts';

function siteOrigin(value: string): string {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.origin;
  } catch {
    return '';
  }
}

/** Starts the background job. Returns when Netlify accepts it, not when Azure finishes. */
export async function startDailySituationJob(env: EnvMap, requestUrl = '', level = ''): Promise<'accepted' | 'skipped' | 'failed'> {
  const secret = readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
  const configured = siteOrigin(readEnvValue(env, 'DEPLOY_PRIME_URL') || readEnvValue(env, 'DEPLOY_URL') || readEnvValue(env, 'URL'));
  const requested = siteOrigin(requestUrl);
  const base = /netlify\.app$|dailyenglishtest/i.test(requested) ? requested : configured;
  if (!secret || !base || !dailyChallengeJobOk(secret, env) || !dailySituationMayWrite(env, requestUrl || base)) return 'skipped';
  try {
    const response = await fetch(`${base}/.netlify/functions/daily-situation-generate-background`, {
      method: 'POST',
      headers: { 'x-daily-situation-secret': secret, 'content-type': 'application/json' },
      body: JSON.stringify(level === 'B1' || level === 'B2' || level === 'C1' ? { level } : {}),
      signal: AbortSignal.timeout(8000),
    });
    return response.status === 202 || response.ok ? 'accepted' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * 22:05 UTC is 00:05 in Madrid summer time.
 * 23:05 UTC is 00:05 in Madrid winter time.
 * 04:05 UTC is 06:05 in Madrid summer time.
 * 05:05 UTC is 06:05 in Madrid winter time.
 * The other hours in this cron do nothing.
 * This schedule only starts the background job. It does not record audio.
 * Netlify scheduled functions are what this repo already uses; there is no Supabase cron.
 */
export default async () => {
  if (!dailySituationScheduleShouldRun()) return new Response(JSON.stringify({ ok: true, skipped: true }));
  const env = runtimeEnv();
  if (!dailySituationMayWrite(env)) return new Response(JSON.stringify({ ok: true, skipped: true }));
  try {
    await startDailySituationJob(env);
  } catch (error) {
    console.error('daily situation schedule failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true }));
};

export const config = {
  schedule: '5 4,5,22,23 * * *',
};
