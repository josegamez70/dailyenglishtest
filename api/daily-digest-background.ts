import { dailyDigestEnabled } from '../dailyDigest.ts';
import { deliverDailyDigest } from '../dailyDigestJob.ts';
import { runtimeEnv, secretMatches } from '../taskMail.ts';

export default async (req: Request) => {
  if (!secretMatches(req.headers.get('x-tasks-secret'), runtimeEnv())) {
    return new Response('unauthorized', { status: 401 });
  }
  const env = runtimeEnv();
  if (!dailyDigestEnabled(env)) {
    console.log(JSON.stringify({ dailyDigest: 'background_skipped', reason: 'disabled' }));
    return new Response(JSON.stringify({ ok: true, skipped: true, reason: 'disabled' }), { status: 202 });
  }
  try {
    const result = await deliverDailyDigest(env);
    console.log(JSON.stringify({
      dailyDigest: 'ran',
      sent: result.sent,
      waited: result.waited,
      phase: result.phase,
      day: result.day,
    }));
  } catch (error) {
    console.error('daily digest background failed', error instanceof Error ? error.message : 'error');
  }
  return new Response(JSON.stringify({ ok: true }), { status: 202 });
};

export const config = {
  background: true,
};
