import { madridMidnightHour } from './daily-challenge-schedule.ts';
import { dailyChallengeJobOk } from '../dailyChallengeStore.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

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
    console.log(JSON.stringify({ dailySituation: 'schedule_skipped' }));
    return new Response(JSON.stringify({ ok: true, skipped: true }));
  }
  try {
    await fetch(`${base}/.netlify/functions/daily-situation-generate-background`, {
      method: 'POST',
      headers: { 'x-daily-situation-secret': secret, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    console.error('daily situation schedule failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true }));
};

export const config = {
  schedule: '5 22,23 * * *',
};
