import { dailyChallengeJobOk } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

/** Shortly after midnight in Madrid, in winter or summer. */
export function madridMidnightHour(now = new Date()): boolean {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now);
  return hour === '0' || hour === '00';
}

/**
 * 22:05 UTC is 00:05 in Madrid summer time.
 * 23:05 UTC is 00:05 in Madrid winter time.
 * The other run is the previous evening or 01:05, and does nothing.
 */
export default async () => {
  if (!madridMidnightHour()) return new Response(JSON.stringify({ ok: true, skipped: true }));
  const env = runtimeEnv();
  const secret = readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
  const base = (readEnvValue(env, 'URL') || readEnvValue(env, 'DEPLOY_URL')).replace(/\/+$/, '');
  if (!secret || !base || !dailyChallengeJobOk(secret, env)) {
    console.log(JSON.stringify({ dailyChallenge: 'schedule_skipped' }));
    return new Response(JSON.stringify({ ok: true, skipped: true }));
  }
  try {
    await fetch(`${base}/.netlify/functions/daily-challenge-generate-background`, {
      method: 'POST',
      headers: { 'x-daily-challenge-secret': secret, 'content-type': 'application/json' },
      body: JSON.stringify({ dryRun: false }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    console.error('daily challenge schedule failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true }));
};

/** Ask the background job to try again. The page does not wait for it. */
export function nudgeDailyChallenge(): void {
  const env = runtimeEnv();
  const secret = readEnvValue(env, 'EXERCISE_BANK_JOB_SECRET') || readEnvValue(env, 'TASKS_JOB_SECRET');
  const base = (readEnvValue(env, 'URL') || readEnvValue(env, 'DEPLOY_URL')).replace(/\/+$/, '');
  if (!secret || !base) return;
  void fetch(`${base}/.netlify/functions/daily-challenge-generate-background`, {
    method: 'POST',
    headers: { 'x-daily-challenge-secret': secret, 'content-type': 'application/json' },
    body: JSON.stringify({ dryRun: false }),
  }).catch(() => undefined);
}

export const config = {
  schedule: '5,35 22,23 * * *',
};
