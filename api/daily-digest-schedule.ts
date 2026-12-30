import { dailyDigestEnabled, digestPhase } from '../dailyDigest.ts';
import { readEnvValue, runtimeEnv } from '../taskMail.ts';

/**
 * Hourly check. 08:00, 09:00 and 10:00 in Europe/Madrid do the work, in winter and summer.
 * Other hours skip. DAILY_DIGEST_ENABLED must be the exact word true.
 * The send itself runs in the background function.
 */
export default async () => {
  const env = runtimeEnv();
  if (!dailyDigestEnabled(env)) {
    console.log(JSON.stringify({ dailyDigest: 'skipped', reason: 'disabled' }));
    return new Response(JSON.stringify({ ok: true, skipped: true, reason: 'disabled' }));
  }
  const phase = digestPhase();
  if (phase === 'before' || phase === 'after') {
    return new Response(JSON.stringify({ ok: true, skipped: true, reason: phase }));
  }
  const secret = readEnvValue(env, 'TASKS_JOB_SECRET');
  const base = (readEnvValue(env, 'URL') || readEnvValue(env, 'DEPLOY_URL')).replace(/\/+$/, '');
  if (!secret || !base) {
    console.log(JSON.stringify({ dailyDigest: 'schedule_skipped', reason: secret ? 'no_url' : 'no_secret' }));
    return new Response(JSON.stringify({ ok: true, skipped: true }));
  }
  try {
    await fetch(`${base}/.netlify/functions/daily-digest-background`, {
      method: 'POST',
      headers: { 'x-tasks-secret': secret },
    });
  } catch (error) {
    console.error('daily digest schedule failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true, phase }));
};

export const config = {
  schedule: '0 * * * *',
};
