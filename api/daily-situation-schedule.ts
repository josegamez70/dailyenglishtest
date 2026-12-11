import { madridMidnightHour } from './daily-challenge-schedule.ts';
import { dailyChallengeJobOk } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv, type EnvMap } from '../taskMail.ts';

/** Starts the background job. Returns when Netlify accepts it, not when Azure finishes. */
export async function startDailySituationJob(env: EnvMap): Promise<'accepted' | 'skipped' | 'failed'> {
  const secret = readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
  const base = (readEnvValue(env, 'DEPLOY_PRIME_URL') || readEnvValue(env, 'DEPLOY_URL') || readEnvValue(env, 'URL')).replace(/\/+$/, '');
  if (!secret || !base || !dailyChallengeJobOk(secret, env)) return 'skipped';
  try {
    const response = await fetch(`${base}/.netlify/functions/daily-situation-generate-background`, {
      method: 'POST',
      headers: { 'x-daily-situation-secret': secret, 'content-type': 'application/json' },
      body: '{}',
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
 * The other run is the previous evening or 01:05, and does nothing.
 * This schedule only starts the background job. It does not record audio.
 */
export default async () => {
  if (!madridMidnightHour()) return new Response(JSON.stringify({ ok: true, skipped: true }));
  const env = runtimeEnv();
  try {
    await startDailySituationJob(env);
  } catch (error) {
    console.error('daily situation schedule failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true }));
};

export const config = {
  schedule: '5 22,23 * * *',
};
