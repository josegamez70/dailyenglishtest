import { sendDailyDigestTest } from '../dailyDigestJob.ts';
import { runtimeEnv, secretMatches } from '../taskMail.ts';

/**
 * Sends one real digest. Works while DAILY_DIGEST_ENABLED is off.
 * Does not turn the flag on, and does not write the daily send log.
 */
export default async (req: Request) => {
  if (!secretMatches(req.headers.get('x-tasks-secret'), runtimeEnv())) {
    return new Response(JSON.stringify({ ok: false, reason: 'unauthorized' }), { status: 401 });
  }
  let body: { userId?: unknown; email?: unknown } = {};
  try {
    body = await req.json() as typeof body;
  } catch {
    body = {};
  }
  const userId = typeof body.userId === 'string' ? body.userId : '';
  const email = typeof body.email === 'string' ? body.email : '';
  if (!userId && !email) {
    return new Response(JSON.stringify({ ok: false, reason: 'userId_or_email_required' }), { status: 400 });
  }
  const result = await sendDailyDigestTest({ userId, email });
  return new Response(JSON.stringify(result), {
    status: result.ok ? 200 : 400,
    headers: { 'content-type': 'application/json' },
  });
};

export const config = {
  path: '/api/daily-digest-test',
  method: 'POST',
};
